"""Where things live. Everything personal is inside people/<name>/, which git ignores."""

from __future__ import annotations

import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PEOPLE = Path(os.environ.get("YEAR_VIDEO_PEOPLE") or ROOT / "people")


class UserError(SystemExit):
    """Something the person running the command can fix. Printed without a traceback."""


def person_dir(name: str, must_exist: bool = True) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9_-]+", name):
        raise UserError(f"Use only letters, numbers, - and _ in the name, not {name!r}.")
    d = PEOPLE / name
    if must_exist and not (d / "config.toml").is_file():
        raise UserError(f"No settings for {name!r} ({d / 'config.toml'}). Start with: uv run year-video new {name}")
    return d
