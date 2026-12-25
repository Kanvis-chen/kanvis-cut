#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kanvis Director v3.5 — Copyright Hygiene Guard & Optional Brand Icon Resolver (MIT)."""
import json
import os
import shutil
from pathlib import Path

DEFAULT_FORBIDDEN_TOKENS = ["TODO_BRAND", "PLACEHOLDER_CREATOR"]


def _get_icons_dir() -> Path | None:
    env_dir = os.environ.get("KANVIS_ICONS_DIR", "").strip()
    if env_dir and Path(env_dir).exists():
        return Path(env_dir)
    local_dir = Path(__file__).resolve().parent.parent / "assets" / "icons"
    return local_dir if local_dir.exists() else None


def check_copyright_hygiene(plan: dict, allow_tokens: list[str] | None = None, extra_forbidden: list[str] | None = None):
    """Block accidental placeholder or configured third-party brand tokens before rendering."""
    blob = json.dumps(plan, ensure_ascii=False)
    allow = set(allow_tokens or [])
    env_toks = [x.strip() for x in os.environ.get("KANVIS_FORBIDDEN_TOKENS", "").split(",") if x.strip()]
    forbidden = list(dict.fromkeys(DEFAULT_FORBIDDEN_TOKENS + env_toks + list(extra_forbidden or [])))
    hits = [tok for tok in forbidden if tok not in allow and tok in blob]
    if hits:
        raise ValueError(
            f"[COPYRIGHT HYGIENE BLOCK] plan contains blocked token(s): {hits}. "
            "Replace with your own original brand/title before rendering."
        )


def resolve_brand_icon(val: str, assets_dir: Path | None = None) -> str:
    """Resolve `brand:<key>` from KANVIS_ICONS_DIR or local assets/icons/."""
    if not val or not val.startswith("brand:"):
        return val or ""
    key = val.split(":", 1)[1].strip().lower()
    icons_dir = _get_icons_dir()
    if icons_dir:
        for ext in (".svg", ".png", ".webp"):
            src = icons_dir / f"{key}{ext}"
            if src.exists():
                if assets_dir:
                    assets_dir.mkdir(parents=True, exist_ok=True)
                    dst = assets_dir / src.name
                    shutil.copy2(src, dst)
                    return f"./assets/{dst.name}"
                return str(src)
    raise FileNotFoundError(
        f"Brand icon '{key}' not found. Set KANVIS_ICONS_DIR or place '{key}.svg/.png' in assets/icons/."
    )
