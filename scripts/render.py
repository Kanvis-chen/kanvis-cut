#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Director v3.5 — Deterministic Talking-Head + PBR 3D + 2.5D + Auto-BGM Renderer (MIT).

Features:
- Local 127.0.0.1 HTTP stage server (zero file:// WebGL CORS texture taint)
- Pixel-accurate OpenCV frame feeding for `--avatar <talk.mp4>` and `--matte <matte.mp4|webm|mask.png>`
- Automatic 30fps voice RMS extraction to drive live audio waveforms (`KD-22`)
- Pure-math copyright-free procedural ambient BGM fallback (`--auto-bgm`) or custom `--bgm` / `--sfx-dir`
- Hardware NVENC (`h264_nvenc`) auto-detection with cross-platform `libx264` fallback
"""
import argparse
import base64
import functools
import http.server
import json
import os
import re
import socketserver
import subprocess
import sys
import threading
import wave
from pathlib import Path

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

SKILL_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL_DIR / "core"))
from compliance import check_copyright_hygiene  # noqa: E402

STAGE_HTML = SKILL_DIR / "engine" / "director_stage.html"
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
    """100% pure-math copyright-free warm ambient tech pad + soft pulse."""
    n = int(round(duration * sr))
    t = np.linspace(0.0, duration, n, endpoint=False, dtype=np.float32)
    # Warm minor-9th chord pad (A2=110, E3=164.81, B3=246.94, C4=261.63)
    pad = (
        0.35 * np.sin(2.0 * np.pi * 110.0 * t)
        + 0.24 * np.sin(2.0 * np.pi * 164.81 * t + 0.4)
        + 0.16 * np.sin(2.0 * np.pi * 246.94 * t + 1.1)
        + 0.12 * np.sin(2.0 * np.pi * 261.63 * t + 2.0)
    )
    # Gentle 110 BPM sidechain breath
    pulse = 0.72 + 0.28 * np.sin(2.0 * np.pi * (110.0 / 60.0) * t)
    sig = (pad * pulse * 0.22).astype(np.float32)
    # Subtle stereo shimmer
    left = sig * (0.95 + 0.05 * np.sin(2.0 * np.pi * 0.25 * t))
    right = sig * (0.95 - 0.05 * np.sin(2.0 * np.pi * 0.25 * t))
    return np.stack([left, right], axis=-1)


def extract_rms_30fps(audio_path: Path | None, ff: str, duration: float) -> list[float]:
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
    vals = []
    for i in range(n):
        seg = mono[i * hop : (i + 1) * hop]
        vals.append(float(np.sqrt(np.mean(seg * seg))) if len(seg) else 0.0)
    if not vals or float(np.percentile(vals, 95)) < 1e-4:
        return []
    p95 = max(1e-5, float(np.percentile(vals, 95)))
    return [round(min(1.0, v / p95), 3) for v in vals]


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
        n = min(len(v), total_samples)
        master[:n] += v[:n]

    env_bgm = os.environ.get("KANVIS_BGM", "").strip()
    use_bgm = bgm_path if (bgm_path and bgm_path.exists()) else (Path(env_bgm) if (auto_bgm and env_bgm and Path(env_bgm).exists()) else None)
    if use_bgm:
        b = read_wav_f32(use_bgm, ff, sr)
        if len(b) < total_samples:
            reps = (total_samples // max(1, len(b))) + 2
            b = np.tile(b, (reps, 1))
        b = b[:total_samples] * (0.14 if voice_path else 0.42)
    elif auto_bgm:
        b = synthesize_ambient_bgm(duration, sr) * (0.28 if voice_path else 0.85)
    else:
        b = None

    if b is not None:
        fade_in = min(total_samples, int(0.4 * sr))
        fade_out = min(total_samples, int(2.2 * sr))
        if fade_in > 0:
            b[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)[:, None]
        if fade_out > 0:
            b[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)[:, None]
        master += b[:total_samples]

    env_sfx = os.environ.get("KANVIS_SFX_DIR", "").strip()
    resolved_sfx = sfx_dir if (sfx_dir and sfx_dir.exists()) else (Path(env_sfx) if (env_sfx and Path(env_sfx).exists()) else None)
    if auto_sfx and resolved_sfx and resolved_sfx.exists():
        lenses_meta = json.loads(LENSES_JSON.read_text(encoding="utf-8"))
        default_map = {s["id"]: s.get("default_sfx", "whoosh-short") for s in lenses_meta.get("shots", [])}
        sfx_cache: dict[str, np.ndarray] = {}

        cues: list[tuple[float, str, float]] = []
        for sh in plan.get("shots", []):
            st = float(sh.get("start", 0.0))
            sid = sh.get("shot", "KD-01")
            sfx_name = sh.get("sfx") or default_map.get(sid, "whoosh-short")
            if sfx_name != "none":
                cues.append((max(0.02, st), f"{sfx_name}.wav" if not sfx_name.endswith(".wav") else sfx_name, 0.34))
            dur = float(sh.get("end", st + 3.0)) - st
            if sid == "KD-20":
                panels = sh.get("data", {}).get("panels", [1, 2, 3])
                for p_i in range(1, len(panels)):
                    cues.append((st + dur * (p_i / max(1, len(panels) - 1)) * 0.85, "whoosh-short.wav", 0.30))
            elif sid == "KD-21":
                cues.append((st + dur * 0.34, "click.wav", 0.36))
                cues.append((st + dur * 0.76, "tap.wav", 0.32))
                cues.append((st + dur * 0.86, "confirm.wav", 0.38))

        for t_sec, fname, gain in cues:
            fp = resolved_sfx / fname
            if not fp.exists():
                continue
            if fname not in sfx_cache:
                sfx_cache[fname] = read_wav_f32(fp, ff, sr)
            s_arr = sfx_cache[fname]
            idx0 = int(round(t_sec * sr))
            if idx0 < total_samples:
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


class PersonFrameFeeder:
    """Zero-lag deterministic frame extractor for talking-head + dynamic alpha matte."""

    def __init__(self, avatar_path: Path | None, matte_path: Path | None, w: int, h: int):
        self.w, self.h = w, h
        self.cap_av = cv2.VideoCapture(str(avatar_path)) if (avatar_path and avatar_path.exists()) else None
        self.av_fps = (self.cap_av.get(cv2.CAP_PROP_FPS) or 30.0) if self.cap_av else 30.0
        self.av_total = int(self.cap_av.get(cv2.CAP_PROP_FRAME_COUNT)) if self.cap_av else 0

        self.static_mask = None
        self.cap_mt = None
        if matte_path and matte_path.exists():
            if matte_path.suffix.lower() in (".png", ".jpg", ".jpeg"):
                im = cv2.imread(str(matte_path), cv2.IMREAD_UNCHANGED)
                if im is not None:
                    alpha = im[:, :, 3] if (im.ndim == 3 and im.shape[2] == 4) else cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
                    self.static_mask = cv2.resize(alpha, (w, h))
            else:
                self.cap_mt = cv2.VideoCapture(str(matte_path))
                self.mt_fps = self.cap_mt.get(cv2.CAP_PROP_FPS) or self.av_fps
                self.mt_total = int(self.cap_mt.get(cv2.CAP_PROP_FRAME_COUNT))

    @property
    def active(self) -> bool:
        return self.cap_av is not None and self.av_total > 0

    def get_data_urls(self, t: float, need_fg: bool) -> tuple[str, str]:
        if not self.active:
            return "", ""
        f_idx = max(0, int(round(t * self.av_fps))) % self.av_total
        self.cap_av.set(cv2.CAP_PROP_POS_FRAMES, f_idx)
        ok, bgr = self.cap_av.read()
        if not ok:
            return "", ""
        if (bgr.shape[1], bgr.shape[0]) != (self.w, self.h):
            bgr = cv2.resize(bgr, (self.w, self.h))
        _, jpg = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
        bg_url = "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode("ascii")

        if not need_fg:
            return bg_url, ""

        alpha = self.static_mask
        if self.cap_mt and self.mt_total > 0:
            m_idx = max(0, int(round(t * self.mt_fps))) % self.mt_total
            self.cap_mt.set(cv2.CAP_PROP_POS_FRAMES, m_idx)
            ok_m, m_fr = self.cap_mt.read()
            if ok_m:
                a = m_fr[:, :, 3] if (m_fr.ndim == 3 and m_fr.shape[2] == 4) else cv2.cvtColor(m_fr, cv2.COLOR_BGR2GRAY)
                alpha = cv2.resize(a, (self.w, self.h))
        if alpha is None:
            return bg_url, ""
        bgra = np.dstack([bgr, alpha])
        _, png = cv2.imencode(".png", bgra)
        fg_url = "data:image/png;base64," + base64.b64encode(png.tobytes()).decode("ascii")
        return bg_url, fg_url

    def close(self):
        if self.cap_av:
            self.cap_av.release()
        if self.cap_mt:
            self.cap_mt.release()


def has_nvenc(ff: str) -> bool:
    try:
        p = subprocess.run([ff, "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=5)
        return "h264_nvenc" in p.stdout
    except Exception:
        return False


def main():
    ap = argparse.ArgumentParser(description="Kanvis Director v3.5 deterministic MP4 / stills renderer")
    ap.add_argument("--plan", required=True, help="Path to plan.json")
    ap.add_argument("--out", required=True, help="Output MP4 path (or directory when --stills is set)")
    ap.add_argument("--avatar", default="", help="Optional talking-head MP4 for full/behind/pip/split person states")
    ap.add_argument("--matte", default="", help="Optional dynamic alpha matte (.mp4/.webm) or mask (.png)")
    ap.add_argument("--srt", default="", help="Optional SRT subtitle file")
    ap.add_argument("--audio", default="", help="Optional voiceover WAV/MP3 (defaults to --avatar audio)")
    ap.add_argument("--bgm", default="", help="Optional BGM audio file path")
    ap.add_argument("--sfx-dir", default="", help="Optional folder containing WAV SFX cues (whoosh-short.wav, click.wav, etc.)")
    ap.add_argument("--auto-bgm", action="store_true", help="Mix custom KANVIS_BGM or built-in pure-math ambient pad")
    ap.add_argument("--auto-sfx", action="store_true", help="Automatically bind transition & UI SFX cues from --sfx-dir")
    ap.add_argument("--skin", default="", choices=["", "dark-studio", "warm-titanium", "cyber-violet", "obsidian", "editorial", "swiss"])
    ap.add_argument("--style", default="", help="Style pack name from styles/*.json")
    ap.add_argument("--aspect", default="", choices=["", "16:9", "9:16"])
    ap.add_argument("--fps", type=int, default=30, help="Output FPS (30 or 60)")
    ap.add_argument("--stills", default="", help="Comma-separated timestamps in seconds for instant PNG stills")
    ap.add_argument("--ffmpeg", default="", help="Optional path to ffmpeg binary")
    ap.add_argument("--skip-hygiene", action="store_true", help="Skip placeholder/brand token check")
    args = ap.parse_args()

    ff = get_ffmpeg(args.ffmpeg)
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    if not args.skip_hygiene:
        check_copyright_hygiene(plan)
    style_id = args.style or args.skin or plan.get("style") or plan.get("skin") or "dark-studio"
    style_file = STYLES_DIR / f"{style_id}.json"
    if style_file.exists():
        plan["stylePack"] = json.loads(style_file.read_text(encoding="utf-8"))
    if args.skin or args.style:
        plan["skin"] = style_id
    if args.aspect:
        plan["aspect"] = args.aspect
    if args.srt:
        plan["subtitles"] = parse_srt(Path(args.srt))

    aspect = plan.get("aspect", "16:9")
    w, h = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    duration = float(plan.get("duration") or max((s["end"] for s in plan.get("shots", [])), default=12.0))
    plan["duration"] = duration

    avatar_p = Path(args.avatar).resolve() if args.avatar else None
    matte_p = Path(args.matte).resolve() if args.matte else None
    voice_p = Path(args.audio).resolve() if args.audio else avatar_p
    plan["rms"] = extract_rms_30fps(voice_p, ff, duration)

    feeder = PersonFrameFeeder(avatar_p, matte_p, w, h)
    out_path = Path(args.out).resolve()

    def active_shot_needs_fg(tc: float) -> bool:
        for s in plan.get("shots", []):
            if s["start"] <= tc <= s["end"]:
                return s.get("person") == "behind"
        return False

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, fmt, *a):
            pass

    handler = functools.partial(QuietHandler, directory=str(SKILL_DIR))

    class QuietServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
        daemon_threads = True

    httpd = QuietServer(("127.0.0.1", 0), handler)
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

        if args.stills:
            out_dir = out_path
            out_dir.mkdir(parents=True, exist_ok=True)
            for t in [float(x.strip()) for x in args.stills.split(",") if x.strip()]:
                if feeder.active:
                    bg_u, fg_u = feeder.get_data_urls(t, active_shot_needs_fg(t))
                    page.evaluate("([b, f]) => window.setPersonFrame(b, f)", [bg_u, fg_u])
                page.evaluate("([t, ha]) => window.renderAt(t, ha)", [t, feeder.active])
                raw = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"]
                dest = out_dir / f"still_{plan.get('skin','dark-studio')}_{t:05.2f}s.png"
                dest.write_bytes(base64.b64decode(raw))
                print(f"STILL: {dest} ({dest.stat().st_size/1024:.1f} KB)")
            feeder.close()
            browser.close()
            return

        out_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_audio = None
        if voice_p or args.bgm or args.auto_bgm or args.auto_sfx:
            tmp_audio = out_path.parent / f".{out_path.stem}_mix.wav"
            build_master_audio(
                tmp_audio, duration, plan, ff,
                voice_p,
                Path(args.bgm).resolve() if args.bgm else None,
                Path(args.sfx_dir).resolve() if args.sfx_dir else None,
                args.auto_bgm, args.auto_sfx,
            )

        cmd = [ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-vcodec", "png", "-framerate", str(args.fps), "-i", "-"]
        if tmp_audio and tmp_audio.exists():
            cmd += ["-i", str(tmp_audio), "-af", "loudnorm=I=-14.0:TP=-1.5:LRA=9:linear=false", "-c:a", "aac", "-b:a", "192k", "-shortest"]
        else:
            cmd += ["-an"]

        if has_nvenc(ff):
            cmd += ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "18"]
        else:
            cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", "17"]
        cmd += ["-pix_fmt", "yuv420p", "-g", str(args.fps), "-movflags", "+faststart", str(out_path)]

        total_frames = int(round(duration * args.fps))
        print(f"RENDERING v3.5 {w}x{h} @ {args.fps}fps | {total_frames}f ({duration:.2f}s) | style={style_id} | avatar={feeder.active}", flush=True)
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        try:
            for i in range(total_frames):
                t = i / float(args.fps)
                if feeder.active:
                    bg_u, fg_u = feeder.get_data_urls(t, active_shot_needs_fg(t))
                    page.evaluate("([b, f]) => window.setPersonFrame(b, f)", [bg_u, fg_u])
                page.evaluate("([t, ha]) => window.renderAt(t, ha)", [t, feeder.active])
                raw = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"]
                proc.stdin.write(base64.b64decode(raw))
                if (i + 1) % max(1, args.fps * 2) == 0 or i == total_frames - 1:
                    print(f"  progress: {i+1}/{total_frames} ({(i+1)*100/total_frames:.0f}%)", flush=True)
            proc.stdin.close()
            rc = proc.wait()
            if rc != 0:
                raise SystemExit(f"ffmpeg exited with code {rc}")
        finally:
            feeder.close()
            browser.close()
            if tmp_audio and tmp_audio.exists():
                tmp_audio.unlink(missing_ok=True)

        print(f"DONE MP4: {out_path} ({out_path.stat().st_size/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
