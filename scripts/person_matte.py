#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Director v3.5 — Temporal-Smoothed Dynamic Person Alpha Matte Generator (MIT).

Eliminates static-mask hand clipping in sandwich typography & 3D orbit shots by running
per-frame human segmentation (`u2net_human_seg`) with temporal EMA smoothing and encoding
a VP9 transparent WebM (`yuva420p`) or grayscale alpha MP4.
"""
import argparse
import os
import subprocess
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove


def get_ffmpeg(cli_override: str = "") -> str:
    if cli_override and Path(cli_override).exists():
        return cli_override
    env_ff = os.environ.get("FFMPEG_BIN", "").strip()
    if env_ff and Path(env_ff).exists():
        return env_ff
    return "ffmpeg"


def main():
    ap = argparse.ArgumentParser(description="Generate temporal-smoothed dynamic person alpha matte (.mp4 or .webm)")
    ap.add_argument("--video", required=True, help="Input talking-head MP4")
    ap.add_argument("--out", required=True, help="Output grayscale alpha .mp4 or VP9 transparent .webm")
    ap.add_argument("--start", type=float, default=0.0, help="Optional clip start seconds")
    ap.add_argument("--duration", type=float, default=0.0, help="Optional clip duration seconds (0 = full)")
    ap.add_argument("--ema", type=float, default=0.72, help="Temporal smoothing weight for current frame (0.5-0.9)")
    ap.add_argument("--stride", type=int, default=2, help="Segmentation stride (1=every frame, 2=2x faster)")
    ap.add_argument("--ffmpeg", default="", help="Optional path to ffmpeg binary (default: FFMPEG_BIN or PATH)")
    args = ap.parse_args()

    t0 = time.time()
    src = Path(args.video).resolve()
    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_bin = get_ffmpeg(args.ffmpeg)

    cap = cv2.VideoCapture(str(src))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    start_f = int(round(args.start * fps))
    end_f = min(total, start_f + int(round(args.duration * fps))) if args.duration > 0 else total
    n_frames = max(1, end_f - start_f)
    cap.set(cv2.CAP_PROP_POS_FRAMES, start_f)

    sess = new_session("u2net_human_seg")
    is_webm = out.suffix.lower() == ".webm"
    if is_webm:
        cmd = [
            ffmpeg_bin, "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{w}x{h}", "-r", f"{fps:.3f}", "-i", "-",
            "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "4M", "-auto-alt-ref", "0",
            str(out),
        ]
    else:
        cmd = [
            ffmpeg_bin, "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{w}x{h}", "-r", f"{fps:.3f}", "-i", "-",
            "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
            str(out),
        ]

    print(f"[PersonMatte] Processing {n_frames} frames ({w}x{h} @ {fps:.1f}fps, stride={args.stride}) -> {out.name}", flush=True)
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    prev_alpha = None
    last_raw_alpha = None
    work_w = min(640, w)
    work_h = int(round(h * work_w / max(1, w)))

    try:
        for i in range(n_frames):
            ok, frame = cap.read()
            if not ok:
                break
            if i % max(1, args.stride) == 0 or last_raw_alpha is None:
                small_rgb = cv2.cvtColor(cv2.resize(frame, (work_w, work_h)), cv2.COLOR_BGR2RGB)
                rgba_small = np.array(remove(Image.fromarray(small_rgb), session=sess))
                raw_a = cv2.resize(rgba_small[:, :, 3], (w, h), interpolation=cv2.INTER_LINEAR).astype(np.float32)
                raw_a = cv2.GaussianBlur(raw_a, (5, 5), 0)
                last_raw_alpha = raw_a
            else:
                raw_a = last_raw_alpha

            alpha_f = raw_a if prev_alpha is None else (args.ema * raw_a + (1.0 - args.ema) * prev_alpha)
            prev_alpha = alpha_f
            alpha_u8 = np.clip((alpha_f - 18.0) * 1.12, 0, 255).astype(np.uint8)

            if is_webm:
                proc.stdin.write(np.dstack([frame, alpha_u8]).tobytes())
            else:
                proc.stdin.write(alpha_u8.tobytes())

            if (i + 1) % 60 == 0 or i == n_frames - 1:
                print(f"  matte progress: {i+1}/{n_frames} ({(i+1)*100/n_frames:.0f}%)", flush=True)
        proc.stdin.close()
        rc = proc.wait()
        if rc != 0:
            raise SystemExit(f"FFmpeg matte encode failed with exit {rc}")
    finally:
        cap.release()

    print(f"[PersonMatte] DONE in {time.time()-t0:.1f}s -> {out} ({out.stat().st_size/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
