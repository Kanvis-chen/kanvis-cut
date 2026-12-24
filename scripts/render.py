#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Director v2.0 — Deterministic CDP-to-FFmpeg 60fps Renderer (MIT)."""
import argparse
import base64
import json
import math
import re
import struct
import subprocess
import sys
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright

SKILL_DIR = Path(__file__).resolve().parent.parent
STAGE_HTML = SKILL_DIR / "engine" / "director_stage.html"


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


def synth_clean_bgm(out_wav: Path, duration: float, sr: int = 44100):
    """Generate a subtle, 100% copyright-free ambient pulse WAV using pure Python math."""
    n = int(duration * sr)
    bpm = 112.0
    beat = 60.0 / bpm
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for i in range(n):
            t = i / sr
            # Soft warm pad chord (C2 + G2 + D3) + gentle pulse
            env = min(1.0, t / 0.4) * min(1.0, max(0.0, (duration - t) / 0.6))
            b_pos = (t % beat) / beat
            pulse = math.exp(-b_pos * 9.0) * 0.16
            pad = (
                0.08 * math.sin(2 * math.pi * 130.81 * t)
                + 0.06 * math.sin(2 * math.pi * 196.00 * t)
                + 0.05 * math.sin(2 * math.pi * 293.66 * t)
            )
            kick = pulse * math.sin(2 * math.pi * (68.0 - 28.0 * b_pos) * (t % beat))
            val = max(-0.85, min(0.85, (pad + kick) * env * 0.55))
            s16 = int(val * 32767)
            frames += struct.pack("<hh", s16, s16)
        wf.writeframes(bytes(frames))


def main():
    ap = argparse.ArgumentParser(description="Kanvis Director v2.0 deterministic MP4 / stills renderer")
    ap.add_argument("--plan", required=True, help="Path to plan.json")
    ap.add_argument("--out", required=True, help="Output MP4 path (or directory when --stills is set)")
    ap.add_argument("--srt", default="", help="Optional SRT subtitle file")
    ap.add_argument("--audio", default="", help="Optional voiceover/audio WAV or MP3")
    ap.add_argument("--auto-bgm", action="store_true", help="Synthesize copyright-free ambient beat if no --audio")
    ap.add_argument("--skin", default="", choices=["", "obsidian", "editorial", "swiss"], help="Override skin")
    ap.add_argument("--aspect", default="", choices=["", "16:9", "9:16"], help="Override aspect ratio")
    ap.add_argument("--fps", type=int, default=60, help="Output FPS (default 60)")
    ap.add_argument("--stills", default="", help="Comma-separated timestamps in seconds for instant PNG stills")
    args = ap.parse_args()

    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    if args.skin:
        plan["skin"] = args.skin
    if args.aspect:
        plan["aspect"] = args.aspect
    if args.srt:
        plan["subtitles"] = parse_srt(Path(args.srt))

    aspect = plan.get("aspect", "16:9")
    w, h = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    duration = float(plan.get("duration") or max((s["end"] for s in plan.get("shots", [])), default=12.0))
    plan["duration"] = duration

    out_path = Path(args.out).resolve()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        page.goto(STAGE_HTML.as_uri(), wait_until="load")
        page.evaluate("(plan) => window.setPlan(plan)", plan)

        # Mode A: Instant Preview Stills
        if args.stills:
            out_dir = out_path
            out_dir.mkdir(parents=True, exist_ok=True)
            times = [float(x.strip()) for x in args.stills.split(",") if x.strip()]
            for t in times:
                page.evaluate("(t) => window.renderAt(t)", t)
                raw = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"]
                dest = out_dir / f"still_{plan.get('skin','obsidian')}_{t:05.2f}s.png"
                dest.write_bytes(base64.b64decode(raw))
                print(f"STILL: {dest} ({dest.stat().st_size/1024:.1f} KB)")
            browser.close()
            return

        # Mode B: Full Deterministic CDP-to-FFmpeg MP4 Pipe
        out_path.parent.mkdir(parents=True, exist_ok=True)
        audio_in = Path(args.audio).resolve() if args.audio else None
        tmp_bgm = None
        if not audio_in and args.auto_bgm:
            tmp_bgm = out_path.parent / f".{out_path.stem}_bgm.wav"
            synth_clean_bgm(tmp_bgm, duration)
            audio_in = tmp_bgm

        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "image2pipe", "-vcodec", "png", "-framerate", str(args.fps), "-i", "-",
        ]
        if audio_in and audio_in.exists():
            cmd += ["-i", str(audio_in), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-shortest"]
        else:
            cmd += ["-an"]
        cmd += [
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_path),
        ]

        total_frames = int(round(duration * args.fps))
        print(f"RENDERING {w}x{h} @ {args.fps}fps | {total_frames} frames ({duration:.2f}s) | skin={plan.get('skin')}")
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        try:
            for i in range(total_frames):
                t = i / float(args.fps)
                page.evaluate("(t) => window.renderAt(t)", t)
                raw = cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"]
                proc.stdin.write(base64.b64decode(raw))
                if (i + 1) % max(1, args.fps * 2) == 0 or i == total_frames - 1:
                    pct = (i + 1) / total_frames * 100
                    print(f"  progress: {i+1}/{total_frames} ({pct:.0f}%)", flush=True)
            proc.stdin.close()
            rc = proc.wait()
            if rc != 0:
                raise SystemExit(f"ffmpeg exited with code {rc}")
        finally:
            browser.close()
            if tmp_bgm and tmp_bgm.exists():
                tmp_bgm.unlink(missing_ok=True)

        print(f"DONE MP4: {out_path} ({out_path.stat().st_size/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
