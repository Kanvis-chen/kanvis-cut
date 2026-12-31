#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Cut v4.0 — Unified 37-Lens Deterministic Video Renderer (Apache-2.0).

Features:
- 37 Mother Lenses (KD-01..KD-37) & 6 Style Packs (incl. `tutorial-dark`)
- Zero-lag OpenCV frame feeding for `--avatar <talk.mp4>`, `--matte <matte.mp4|webm|png>`, and `--screen <screen.mp4>`
- True 180-degree shutter-angle Subframe Motion Blur (`--motion-blur 1|3|5` or `--auto-blur`)
- Local 127.0.0.1 HTTP stage server with `/fonts/` and `/local-assets/` zero-CORS routes
- Pure-math copyright-free procedural ambient BGM fallback (`--auto-bgm`) + optional custom `--bgm` / `--sfx-dir`
- Automatic NVENC (`h264_nvenc`) detection with cross-platform `libx264` fallback
"""
import argparse
import base64
import http.server
import json
import mimetypes
import os
import re
import socketserver
import subprocess
import sys
import threading
import urllib.parse
import wave
from pathlib import Path

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

SKILL_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL_DIR / "core"))
from compliance import FONTS_DIR, check_copyright_hygiene, resolve_brand_icon  # noqa: E402

LENSES_JSON = SKILL_DIR / "lenses.json"
STYLES_DIR = SKILL_DIR / "styles"


def get_ffmpeg(cli_override: str = "") -> str:
    if cli_override and Path(cli_override).exists():
        return cli_override
    env_ff = os.environ.get("FFMPEG_BIN", "").strip()
    if env_ff and Path(env_ff).exists():
        return env_ff
    return "ffmpeg"


def parse_srt(path: Path):
    text = path.read_text(encoding="utf-8-sig")
    blocks = re.split(r"\r?\n\r?\n+", text.strip())
    subs = []
    ts_re = re.compile(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)")
    for b in blocks:
        lines = [ln.strip() for ln in b.splitlines() if ln.strip()]
        if len(lines) < 2:
            continue
        m = ts_re.search(lines[1] if len(lines) >= 2 else lines[0])
        if not m:
            continue
        h1, m1, s1, ms1, h2, m2, s2, ms2 = [int(x) for x in m.groups()]
        start = h1 * 3600 + m1 * 60 + s1 + ms1 / 1000.0
        end = h2 * 3600 + m2 * 60 + s2 + ms2 / 1000.0
        body = " ".join(lines[2:]).strip()
        if body:
            subs.append({"start": round(start, 3), "end": round(end, 3), "text": body})
    return subs


def read_wav_f32(wav_path: Path, ff: str, sr: int = 48000) -> np.ndarray:
    p = subprocess.run(
        [ff, "-v", "error", "-i", str(wav_path), "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"],
        capture_output=True, check=False
    )
    if p.returncode != 0 or not p.stdout:
        return np.zeros((0, 2), dtype=np.float32)
    arr = np.frombuffer(p.stdout, dtype=np.float32)
    n2 = (len(arr) // 2) * 2
    return arr[:n2].reshape(-1, 2).copy()


def synthesize_ambient_bgm(duration: float, sr: int = 48000) -> np.ndarray:
    """100% pure-math copyright-free warm ambient tech pad + subtle pulse."""
    n = int(round(duration * sr))
    t = np.linspace(0.0, duration, n, endpoint=False, dtype=np.float32)
    pad = (
        0.35 * np.sin(2.0 * np.pi * 110.0 * t)
        + 0.24 * np.sin(2.0 * np.pi * 164.81 * t + 0.4)
        + 0.16 * np.sin(2.0 * np.pi * 246.94 * t + 1.1)
        + 0.12 * np.sin(2.0 * np.pi * 261.63 * t + 2.0)
    )
    pulse = 0.72 + 0.28 * np.sin(2.0 * np.pi * (110.0 / 60.0) * t)
    sig = (pad * pulse * 0.22).astype(np.float32)
    shimmer = (0.04 * np.sin(2.0 * np.pi * 329.63 * t + 0.7) * pulse).astype(np.float32)
    return np.stack([sig + shimmer, sig - shimmer], axis=1)


def extract_rms_30fps(audio_path: Path | None, duration: float, ff: str) -> list[float]:
    if not audio_path or not audio_path.exists():
        return []
    sr = 24000
    p = subprocess.run(
        [ff, "-v", "error", "-i", str(audio_path), "-t", f"{duration:.3f}", "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
        capture_output=True, check=False
    )
    if p.returncode != 0 or not p.stdout:
        return []
    mono = np.frombuffer(p.stdout, dtype=np.float32)
    hop = sr // 30
    n = int(round(duration * 30))
    vals = [float(np.sqrt(np.mean(mono[i * hop : (i + 1) * hop] ** 2))) if len(mono[i * hop : (i + 1) * hop]) else 0.0 for i in range(n)]
    if not vals or float(np.percentile(vals, 95)) < 1e-4:
        return []
    p95 = max(1e-5, float(np.percentile(vals, 95)))
    return [round(min(1.0, v / p95), 3) for v in vals]


def resolve_plan_assets(obj, asset_registry: dict[str, Path], plan_dir: Path):
    """Recursively resolves `brand:<key>` icons and local image paths to zero-CORS `/local-assets/<id>` URLs."""
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if isinstance(v, str) and (
                v.startswith("brand:")
                or (
                    k in ("image", "icon", "leftIcon", "rightIcon", "appIcon", "badgeIcon", "thumbImg")
                    and v
                    and not v.startswith(("http://", "https://", "data:", "/"))
                )
            ):
                resolved_path = None
                if v.startswith("brand:"):
                    rp = resolve_brand_icon(v)
                    resolved_path = Path(rp) if rp else None
                else:
                    cand = Path(v)
                    if not cand.is_absolute():
                        cand = (plan_dir / cand).resolve()
                    if cand.exists():
                        resolved_path = cand
                if resolved_path and resolved_path.exists():
                    aid = f"a{len(asset_registry)}_{resolved_path.name}"
                    asset_registry[aid] = resolved_path
                    out[k] = f"/local-assets/{urllib.parse.quote(aid)}"
                else:
                    out[k] = v
            else:
                out[k] = resolve_plan_assets(v, asset_registry, plan_dir)
        return out
    if isinstance(obj, list):
        return [resolve_plan_assets(x, asset_registry, plan_dir) for x in obj]
    return obj


def build_master_audio(
    out_wav: Path,
    duration: float,
    plan: dict,
    ff: str,
    voice_path: Path | None,
    bgm_path: Path | None,
    sfx_dir: Path | None,
    auto_bgm: bool,
    auto_sfx: bool,
):
    sr = 48000
    total_samples = int(round(duration * sr))
    master = np.zeros((total_samples, 2), dtype=np.float32)

    if voice_path and voice_path.exists():
        v = read_wav_f32(voice_path, ff, sr)
        if len(v) == 0:
            print(f"[WARN] Voice source '{voice_path.name}' has NO audio track! Pass --audio <voice.wav> explicitly.", flush=True)
        n = min(len(v), total_samples)
        master[:n] += v[:n]

    env_bgm = os.environ.get("KANVIS_BGM", "").strip()
    use_bgm = bgm_path if (bgm_path and bgm_path.exists()) else (Path(env_bgm) if (env_bgm and Path(env_bgm).exists()) else None)
    if use_bgm:
        b = read_wav_f32(use_bgm, ff, sr)
        if len(b) < total_samples:
            reps = (total_samples // max(1, len(b))) + 2
            b = np.tile(b, (reps, 1))
        b = b[:total_samples] * (0.14 if voice_path else 0.45)
        fade_n = min(total_samples, int(2.5 * sr))
        if fade_n > 0:
            b[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]
        master += b
    elif auto_bgm:
        b = synthesize_ambient_bgm(duration, sr)[:total_samples] * (0.16 if voice_path else 0.55)
        fade_n = min(total_samples, int(2.5 * sr))
        if fade_n > 0:
            b[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]
        master += b

    env_sfx = os.environ.get("KANVIS_SFX_DIR", "").strip()
    active_sfx = sfx_dir if (sfx_dir and sfx_dir.exists()) else (Path(env_sfx) if (env_sfx and Path(env_sfx).exists()) else (SKILL_DIR / "assets" / "sfx"))
    if auto_sfx and active_sfx.exists():
        lenses_meta = json.loads(LENSES_JSON.read_text(encoding="utf-8"))
        default_map = {s["id"]: s.get("default_sfx", "whoosh-short") for s in lenses_meta.get("shots", [])}
        sfx_cache: dict[str, np.ndarray] = {}

        cues: list[tuple[float, str, float]] = []
        for sh in plan.get("shots", []):
            st = float(sh.get("start", 0.0))
            dur = float(sh.get("end", st + 3.0)) - st
            sid = sh.get("shot", "KD-01")
            d = sh.get("data", {})
            sfx_name = sh.get("sfx") or default_map.get(sid, "whoosh-short")
            if sfx_name != "none":
                cues.append((max(0.02, st), f"{sfx_name}.wav" if not sfx_name.endswith(".wav") else sfx_name, 0.34))
            if sid == "KD-20":
                panels = d.get("panels", [1, 2, 3])
                for p_i in range(1, len(panels)):
                    cues.append((st + dur * (p_i / max(1, len(panels) - 1)) * 0.85, "whoosh-short.wav", 0.30))
            elif sid == "KD-21":
                cues.append((st + dur * 0.34, "click.wav", 0.36))
                cues.append((st + dur * 0.76, "tap.wav", 0.32))
                cues.append((st + dur * 0.86, "confirm.wav", 0.38))
            elif sid == "KD-33":
                cues.append((st + dur * 0.50, "whoosh-short.wav", 0.28))
                cues.append((st + dur * 0.66, "click.wav", 0.38))
            elif sid == "KD-35":
                for cl in d.get("clicks", []):
                    cues.append((st + float(cl.get("at", 0)), "click.wav", 0.38))
                for ci in d.get("circles", []):
                    cues.append((st + float(ci.get("at", 0)), "whoosh-short.wav", 0.24))
                if d.get("dragFile"):
                    cues.append((st + float(d["dragFile"].get("landAt", dur * 0.8)), "pop.wav", 0.34))
            elif sid == "KD-36":
                cues.append((st + 0.15, "typing.wav", 0.28))
                if d.get("mode", "typewriter-to-split") != "typewriter-only":
                    cues.append((st + float(d.get("splitAt", dur * 0.44)), "whoosh-short.wav", 0.32))
                    cues.append((st + float(d.get("applyAt", dur * 0.88)), "confirm.wav", 0.38))
            elif sid == "KD-37":
                cues.append((st + float(d.get("clickAt", dur * 0.62)), "confirm.wav", 0.40))

        for t_sec, fname, gain in cues:
            fp = active_sfx / fname
            if not fp.exists():
                continue
            if fname not in sfx_cache:
                sfx_cache[fname] = read_wav_f32(fp, ff, sr)
            s_arr = sfx_cache[fname]
            idx0 = int(round(t_sec * sr))
            if 0 <= idx0 < total_samples:
                n = min(len(s_arr), total_samples - idx0)
                master[idx0 : idx0 + n] += s_arr[:n] * gain

    master = np.clip(master, -0.98, 0.98)
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = (master * 32767.0).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())


class VideoFrameFeeder:
    """Zero-lag deterministic OpenCV frame extractor (avatar, matte, or screen recording)."""

    def __init__(self, video_path: Path | None, w: int, h: int):
        self.w, self.h = w, h
        self.cap = cv2.VideoCapture(str(video_path)) if (video_path and video_path.exists()) else None
        self.fps = (self.cap.get(cv2.CAP_PROP_FPS) or 30.0) if self.cap else 30.0
        self.total = int(self.cap.get(cv2.CAP_PROP_FRAME_COUNT)) if self.cap else 0
        self._last_idx = -1
        self._last_bgr = None

    @property
    def active(self) -> bool:
        return self.cap is not None and self.total > 0

    def read_bgr(self, t: float):
        if not self.active:
            return None
        f_idx = max(0, int(round(t * self.fps))) % self.total
        if f_idx == self._last_idx and self._last_bgr is not None:
            return self._last_bgr
        if f_idx != self._last_idx + 1:
            self.cap.set(cv2.CAP_PROP_POS_FRAMES, f_idx)
        ok, bgr = self.cap.read()
        if not ok:
            return None
        if (bgr.shape[1], bgr.shape[0]) != (self.w, self.h):
            bgr = cv2.resize(bgr, (self.w, self.h))
        self._last_idx = f_idx
        self._last_bgr = bgr
        return bgr

    def get_jpg_data_url(self, t: float) -> str:
        bgr = self.read_bgr(t)
        if bgr is None:
            return ""
        _, jpg = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
        return "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode("ascii")

    def close(self):
        if self.cap:
            self.cap.release()


class PersonFrameFeeder:
    """Deterministic talking-head + dynamic alpha matte feeder."""

    def __init__(self, avatar_path: Path | None, matte_path: Path | None, w: int, h: int):
        self.w, self.h = w, h
        self.avatar = VideoFrameFeeder(avatar_path, w, h)
        self.static_mask = None
        self.matte = None
        if matte_path and matte_path.exists():
            if matte_path.suffix.lower() in (".png", ".jpg", ".jpeg"):
                raw = np.fromfile(str(matte_path), dtype=np.uint8)
                im = cv2.imdecode(raw, cv2.IMREAD_UNCHANGED)
                if im is not None:
                    alpha = im[:, :, 3] if (im.ndim == 3 and im.shape[2] == 4) else cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
                    self.static_mask = cv2.resize(alpha, (w, h))
            else:
                self.matte = VideoFrameFeeder(matte_path, w, h)

    @property
    def active(self) -> bool:
        return self.avatar.active

    def get_data_urls(self, t: float, need_fg: bool) -> tuple[str, str]:
        bgr = self.avatar.read_bgr(t)
        if bgr is None:
            return "", ""
        _, jpg = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
        bg_url = "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode("ascii")
        if not need_fg:
            return bg_url, ""
        alpha = self.static_mask
        if self.matte and self.matte.active:
            m_fr = self.matte.read_bgr(t)
            if m_fr is not None:
                alpha = cv2.cvtColor(m_fr, cv2.COLOR_BGR2GRAY)
        if alpha is None:
            return bg_url, ""
        bgra = np.dstack([bgr, alpha])
        _, png = cv2.imencode(".png", bgra)
        fg_url = "data:image/png;base64," + base64.b64encode(png.tobytes()).decode("ascii")
        return bg_url, fg_url

    def close(self):
        self.avatar.close()
        if self.matte:
            self.matte.close()


def has_nvenc(ff: str) -> bool:
    try:
        p = subprocess.run([ff, "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=5)
        return "h264_nvenc" in p.stdout
    except Exception:
        return False


def make_http_handler(asset_registry: dict[str, Path]):
    class StageHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(SKILL_DIR), **kwargs)

        def log_message(self, format, *args):
            pass

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path.startswith("/fonts/"):
                fname = urllib.parse.unquote(parsed.path[len("/fonts/"):])
                fpath = FONTS_DIR / fname
                if fpath.exists():
                    self._serve_file(fpath)
                    return
            if parsed.path.startswith("/local-assets/"):
                aid = urllib.parse.unquote(parsed.path[len("/local-assets/"):])
                fpath = asset_registry.get(aid)
                if fpath and fpath.exists():
                    self._serve_file(fpath)
                    return
            super().do_GET()

        def _serve_file(self, fpath: Path):
            ctype, _ = mimetypes.guess_type(str(fpath))
            data = fpath.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)

    return StageHandler


def main():
    ap = argparse.ArgumentParser(description="Kanvis Cut v4.0 deterministic MP4 / stills renderer")
    ap.add_argument("--plan", required=True, help="Path to plan.json")
    ap.add_argument("--out", required=True, help="Output MP4 path (or directory when --stills is set)")
    ap.add_argument("--avatar", default="", help="Optional talking-head MP4 for full/behind/pip/morph person states")
    ap.add_argument("--matte", default="", help="Optional dynamic alpha matte (.mp4/.webm) or mask (.png)")
    ap.add_argument("--screen", default="", help="Optional real software screen-recording MP4 fed into KD-35/KD-27")
    ap.add_argument("--srt", default="", help="Optional SRT subtitle file")
    ap.add_argument("--audio", default="", help="Optional voiceover WAV/MP3 (defaults to --avatar audio)")
    ap.add_argument("--bgm", default="", help="Optional BGM path")
    ap.add_argument("--sfx-dir", default="", help="Optional directory containing transition/UI WAV SFX")
    ap.add_argument("--ffmpeg", default="", help="Optional FFmpeg binary path (defaults to FFMPEG_BIN or PATH)")
    ap.add_argument("--auto-bgm", action="store_true", help="Mix copyright-free ambient BGM (or KANVIS_BGM)")
    ap.add_argument("--auto-sfx", action="store_true", help="Automatically bind transition & UI SFX cues from --sfx-dir / KANVIS_SFX_DIR")
    ap.add_argument("--skin", default="", choices=["", "tutorial-dark", "dark-studio", "warm-titanium", "cyber-violet", "obsidian", "editorial", "swiss"])
    ap.add_argument("--style", default="", help="Style pack name from styles/*.json")
    ap.add_argument("--aspect", default="", choices=["", "16:9", "9:16"])
    ap.add_argument("--fps", type=int, default=30, help="Output FPS (30 or 60)")
    ap.add_argument("--motion-blur", type=int, default=1, help="Subframes per frame for 180-deg shutter motion blur (1=off, 3=smooth, 5=cinema)")
    ap.add_argument("--auto-blur", action="store_true", help="Use stylePack.motion.motionBlurSubframes automatically")
    ap.add_argument("--stills", default="", help="Comma-separated timestamps in seconds for instant PNG stills")
    ap.add_argument("--skip-hygiene", action="store_true", help="Skip copyright token check")
    args = ap.parse_args()

    ff = get_ffmpeg(args.ffmpeg)
    plan_path = Path(args.plan).resolve()
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    if not args.skip_hygiene:
        check_copyright_hygiene(plan)

    style_id = args.style or args.skin or plan.get("style") or plan.get("skin") or "tutorial-dark"
    style_file = STYLES_DIR / f"{style_id}.json"
    if style_file.exists():
        plan["stylePack"] = json.loads(style_file.read_text(encoding="utf-8"))
    plan["skin"] = style_id
    if args.aspect:
        plan["aspect"] = args.aspect
    if args.srt:
        plan["subtitles"] = parse_srt(Path(args.srt))

    asset_registry: dict[str, Path] = {}
    plan = resolve_plan_assets(plan, asset_registry, plan_path.parent)

    aspect = plan.get("aspect", "16:9")
    w, h = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    duration = float(plan.get("duration") or max((s["end"] for s in plan.get("shots", [])), default=12.0))
    plan["duration"] = duration

    subframes = max(1, int(args.motion_blur))
    if args.auto_blur and plan.get("stylePack"):
        subframes = max(1, int(plan["stylePack"].get("motion", {}).get("motionBlurSubframes", 1)))

    avatar_p = Path(args.avatar).resolve() if args.avatar else None
    matte_p = Path(args.matte).resolve() if args.matte else None
    screen_p = Path(args.screen).resolve() if args.screen else None
    voice_p = Path(args.audio).resolve() if args.audio else avatar_p
    plan["rms"] = extract_rms_30fps(voice_p, duration, ff)

    feeder = PersonFrameFeeder(avatar_p, matte_p, w, h)
    screen_feeder = VideoFrameFeeder(screen_p, w, h)
    out_path = Path(args.out).resolve()

    def active_shot_needs_fg(tc: float) -> bool:
        for s in plan.get("shots", []):
            if s["start"] <= tc <= s["end"]:
                return s.get("person") == "behind"
        return False

    class QuietServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
        daemon_threads = True

    httpd = QuietServer(("127.0.0.1", 0), make_http_handler(asset_registry))
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    stage_url = f"http://127.0.0.1:{port}/engine/director_stage.html"

    with sync_playwright() as p:
        browser = p.chromium.launch(
            args=[
                "--use-gl=angle",
                "--use-angle=d3d11",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--enable-unsafe-swiftshader",
            ]
        )
        context = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        page.goto(stage_url, wait_until="load")
        page.evaluate("(plan) => window.setPlan(plan)", plan)

        def capture_single(tc: float, fmt: str = "png") -> bytes:
            if feeder.active:
                bg_u, fg_u = feeder.get_data_urls(tc, active_shot_needs_fg(tc))
                page.evaluate("([b, f]) => window.setPersonFrame(b, f)", [bg_u, fg_u])
            if screen_feeder.active:
                sc_u = screen_feeder.get_jpg_data_url(tc)
                page.evaluate("(s) => window.setScreenFrame(s)", sc_u)
            page.evaluate("([t, ha]) => window.renderAt(t, ha)", [tc, feeder.active])
            params = {"format": "jpeg", "quality": 97, "fromSurface": True} if fmt == "jpeg" else {"format": "png", "fromSurface": True}
            raw_b64 = cdp.send("Page.captureScreenshot", params)["data"]
            return base64.b64decode(raw_b64)

        def capture_frame(t_center: float, fmt: str = "png") -> bytes:
            if subframes <= 1:
                return capture_single(t_center, fmt)
            shutter = 0.5 / float(args.fps)
            acc = None
            for k in range(subframes):
                frac = (k / float(subframes - 1)) - 0.5
                ts = max(0.0, min(duration, t_center + frac * shutter))
                raw_bytes = capture_single(ts, "jpeg" if fmt == "jpeg" else "png")
                arr = cv2.imdecode(np.frombuffer(raw_bytes, np.uint8), cv2.IMREAD_COLOR).astype(np.float32)
                acc = arr if acc is None else (acc + arr)
            blended = np.clip(acc / float(subframes), 0, 255).astype(np.uint8)
            if fmt == "jpeg":
                _, out_buf = cv2.imencode(".jpg", blended, [int(cv2.IMWRITE_JPEG_QUALITY), 97])
            else:
                _, out_buf = cv2.imencode(".png", blended)
            return out_buf.tobytes()

        if args.stills:
            out_dir = out_path
            out_dir.mkdir(parents=True, exist_ok=True)
            for t in [float(x.strip()) for x in args.stills.split(",") if x.strip()]:
                png_bytes = capture_frame(t, "png")
                dest = out_dir / f"still_{style_id}_{t:05.2f}s.png"
                dest.write_bytes(png_bytes)
                print(f"STILL: {dest} ({dest.stat().st_size/1024:.1f} KB)")
            feeder.close()
            screen_feeder.close()
            browser.close()
            return

        out_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_audio = None
        if voice_p or args.bgm or args.auto_bgm or args.auto_sfx:
            tmp_audio = out_path.parent / f".{out_path.stem}_mix.wav"
            build_master_audio(
                tmp_audio, duration, plan, ff,
                voice_p, Path(args.bgm).resolve() if args.bgm else None,
                Path(args.sfx_dir).resolve() if args.sfx_dir else None,
                args.auto_bgm, args.auto_sfx,
            )

        cmd = [ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(args.fps), "-i", "-"]
        if tmp_audio and tmp_audio.exists():
            cmd += ["-i", str(tmp_audio), "-af", "loudnorm=I=-14.0:TP=-1.5:LRA=9:linear=false", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-shortest"]
        else:
            cmd += ["-an"]

        if has_nvenc(ff):
            cmd += ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "18"]
        else:
            cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", "17"]
        cmd += ["-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv", "-pix_fmt", "yuv420p", "-g", str(args.fps), "-movflags", "+faststart", str(out_path)]

        total_frames = int(round(duration * args.fps))
        print(f"RENDERING Kanvis Cut v4.0 {w}x{h} @ {args.fps}fps | {total_frames}f ({duration:.2f}s) | style={style_id} | blur={subframes}x | avatar={feeder.active} | screen={screen_feeder.active}", flush=True)
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        try:
            for i in range(total_frames):
                t = i / float(args.fps)
                proc.stdin.write(capture_frame(t, "jpeg"))
                if (i + 1) % max(1, args.fps * 2) == 0 or i == total_frames - 1:
                    print(f"  progress: {i+1}/{total_frames} ({(i+1)*100/total_frames:.0f}%)", flush=True)
            proc.stdin.close()
            rc = proc.wait()
            if rc != 0:
                raise SystemExit(f"ffmpeg exited with code {rc}")
        finally:
            feeder.close()
            screen_feeder.close()
            browser.close()
            if tmp_audio and tmp_audio.exists():
                tmp_audio.unlink(missing_ok=True)

        print(f"DONE MP4: {out_path} ({out_path.stat().st_size/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
