#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Cut v4.0 — Portable Copyright Hygiene Guard & Brand Asset Resolver (Apache-2.0)."""
import json
import os
import shutil
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
ICONS_DIR = Path(os.environ.get("KANVIS_ICONS_DIR", str(SKILL_DIR / "assets" / "icons")))
FONTS_DIR = Path(os.environ.get("KANVIS_FONTS_DIR", str(SKILL_DIR / "assets" / "fonts")))


def _forbidden_tokens() -> list[str]:
    raw = os.environ.get("KANVIS_FORBIDDEN_TOKENS", "").strip()
    if not raw:
        return []
    return [t.strip() for t in raw.split(",") if t.strip()]


def check_copyright_hygiene(plan: dict, allow_tokens: list[str] | None = None):
    """Block accidentally leaked placeholder or third-party creator tokens before rendering."""
    tokens = _forbidden_tokens()
    if not tokens:
        return
    blob = json.dumps(plan, ensure_ascii=False)
    allow = set(allow_tokens or [])
    hits = [tok for tok in tokens if tok not in allow and tok in blob]
    if hits:
        raise ValueError(
            f"[COPYRIGHT HYGIENE BLOCK] plan contains forbidden token(s): {hits}. "
            "Replace with your own brand/title before rendering."
        )


def resolve_brand_icon(val: str, assets_dir: Path | None = None) -> str:
    if not val:
        return ""
    if val.startswith("brand:"):
        key = val.split(":", 1)[1].strip().lower()
        for ext in (".svg", ".png", ".webp"):
            cand = ICONS_DIR / f"{key}{ext}"
            if cand.exists():
                if assets_dir:
                    assets_dir.mkdir(parents=True, exist_ok=True)
                    dst = assets_dir / cand.name
                    shutil.copy2(cand, dst)
                    return f"./assets/{dst.name}"
                return str(cand)
        return ""
    return val
