#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Director v2.0 — Automated Quality Assurance Gate (Apache-2.0)."""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path


def probe(mp4: Path):
    cmd = [
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(mp4)
    ]
    out = subprocess.check_output(cmd, text=True, encoding="utf-8")
    return json.loads(out)


def check_freeze_black(mp4: Path):
    cmd = [
        "ffmpeg", "-i", str(mp4),
        "-vf", "blackdetect=d=0.5:pix_th=0.05,freezedetect=n=0.001:d=3.0",
        "-f", "null", "-"
    ]
    p = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore")
    blacks = re.findall(r"black_duration:([0-9.]+)", p.stderr)
    freezes = re.findall(r"freeze_duration:\s*([0-9.]+)", p.stderr)
    return [float(x) for x in blacks], [float(x) for x in freezes]


def main():
    ap = argparse.ArgumentParser(description="QA Gate for rendered Kanvis Director MP4")
    ap.add_argument("mp4", help="Rendered MP4 path")
    ap.add_argument("--expect-duration", type=float, default=0.0, help="Expected duration in seconds")
    args = ap.parse_args()

    mp4 = Path(args.mp4).resolve()
    if not mp4.exists():
        raise SystemExit(f"FILE NOT FOUND: {mp4}")

    info = probe(mp4)
    vstream = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
    astream = next((s for s in info.get("streams", []) if s.get("codec_type") == "audio"), None)
    if not vstream:
        raise SystemExit("QA FAIL: no video stream")

    w, h = int(vstream["width"]), int(vstream["height"])
    fps_num, fps_den = [int(x) for x in vstream.get("r_frame_rate", "30/1").split("/")]
    fps = round(fps_num / max(1, fps_den), 2)
    dur = float(info.get("format", {}).get("duration", 0))
    blacks, freezes = check_freeze_black(mp4)

    issues = []
    if args.expect_duration > 0 and abs(dur - args.expect_duration) > 0.35:
        issues.append(f"duration drift: got {dur:.2f}s vs expect {args.expect_duration:.2f}s")
    if blacks:
        issues.append(f"black frames detected: {blacks}")
    if freezes:
        issues.append(f"frozen >3s detected: {freezes}")

    audio_sr = int(astream.get("sample_rate") or 0) if astream else 0
    if astream and audio_sr > 48000:
        issues.append(f"incompatible audio sample_rate={audio_sr}Hz (must be <=48000Hz for Windows/browser/mobile AAC playback)")
    if vstream.get("pix_fmt") == "yuvj420p":
        issues.append("non-standard pix_fmt=yuvj420p (normalize to yuv420p)")

    report = {
        "ok": len(issues) == 0,
        "file": str(mp4),
        "resolution": f"{w}x{h}",
        "fps": fps,
        "codec": vstream.get("codec_name"),
        "pix_fmt": vstream.get("pix_fmt"),
        "duration_s": round(dur, 2),
        "has_audio": bool(astream),
        "audio_codec": astream.get("codec_name") if astream else None,
        "audio_sample_rate": audio_sr,
        "black_segments": blacks,
        "freeze_segments_gt3s": freezes,
        "issues": issues,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["ok"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
