#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Cut v4.0 — Transparent Environment & Optional API Preflight Check (Apache-2.0)."""
import importlib.util
import os
import shutil
import sys
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent


def load_dotenv_preview(env_path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not env_path.exists():
        return out
    for raw in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def main():
    print("=== Kanvis Cut v4.0 Environment Check ===")
    ok_all = True

    for pkg in ("playwright", "cv2", "numpy", "PIL"):
        found = importlib.util.find_spec(pkg) is not None
        print(f"  [{'OK' if found else 'MISSING'}] python module: {pkg}")
        if not found:
            ok_all = False

    rembg_ok = importlib.util.find_spec("rembg") is not None
    print(f"  [{'OK' if rembg_ok else 'OPTIONAL'}] python module: rembg (only needed for person_matte.py behind-person shots)")

    ff_env = os.environ.get("FFMPEG_BIN", "").strip()
    ff_bin = ff_env if (ff_env and Path(ff_env).exists()) else shutil.which("ffmpeg")
    print(f"  [{'OK' if ff_bin else 'MISSING'}] ffmpeg: {ff_bin or 'not found in PATH or FFMPEG_BIN'}")
    if not ff_bin:
        ok_all = False

    # Optional LLM API check (purely informational; offline rendering never requires an API key)
    dotenv = load_dotenv_preview(SKILL_DIR / ".env")
    api_key = os.environ.get("OPENAI_API_KEY") or dotenv.get("OPENAI_API_KEY", "")
    has_real_key = bool(api_key and not api_key.startswith("sk-your-"))
    if has_real_key:
        base_url = os.environ.get("OPENAI_BASE_URL") or dotenv.get("OPENAI_BASE_URL", "default")
        print(f"  [OK] LLM API key detected (base_url={base_url})")
    else:
        print("  [INFO] No OPENAI_API_KEY configured yet (local rendering works 100% offline).")
        print("         If you want an AI agent to auto-plan storyboards from scripts/SRT:")
        print("         - Option 1: Use your official OpenAI / Anthropic / Gemini / DeepSeek API key")
        print("         - Option 2 (China-accessible pay-as-you-go compatible relay, optional):")
        print("           Register: https://maxapi.vip/register?aff=JnG8")
        print("           Copy .env.example -> .env and set OPENAI_BASE_URL=https://maxapi.vip/v1")

    print("\nStatus:", "READY" if ok_all else "MISSING REQUIRED DEPENDENCIES (run: pip install -r requirements.txt && playwright install chromium)")
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main())
