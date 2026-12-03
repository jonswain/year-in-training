"""Fetch a year from intervals.icu into people/<name>/intervals/, and read it back.

Credentials come from the environment, people/<name>/.env or the .env in the repo:

    INTERVALS_API_KEY=...
    INTERVALS_ATHLETE_ID=i123456
"""

from __future__ import annotations

import base64
import gzip
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import pandas as pd

from ..paths import ROOT, UserError
from ..sports import caption_words, is_virtual
from .strava import thin

API_ROOT = "https://intervals.icu/api/v1"
NAMES = ("INTERVALS_API_KEY", "INTERVALS_ATHLETE_ID")


class ApiError(Exception):
    pass


def credentials(person: Path) -> tuple[str, str]:
    values: dict[str, str] = {}
    for f in (ROOT / ".env", person / ".env"):
        if f.is_file():
            for line in f.read_text(encoding="utf-8").splitlines():
                if "=" in line and not line.strip().startswith("#"):
                    k, v = line.split("=", 1)
                    values[k.strip()] = v.strip().strip("'\"")
    key, athlete = (os.environ.get(n) or values.get(n) for n in NAMES)
    if not key or not athlete:
        raise UserError(f"Put {' and '.join(NAMES)} in {person / '.env'} (see .env.example). Both are on https://intervals.icu/settings under Developer Settings.")
    return key, athlete


def get_json(path: str, key: str, params: dict[str, str] | None = None) -> Any:
    url = f"{API_ROOT}{path}" + (f"?{urllib.parse.urlencode(params)}" if params else "")
    token = base64.b64encode(f"API_KEY:{key}".encode()).decode()
    req = urllib.request.Request(url, headers={"Authorization": f"Basic {token}", "User-Agent": "year-in-training"})
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            return json.loads(gzip.decompress(body) if body[:2] == b"\x1f\x8b" else body)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 4:
                time.sleep(2**attempt)
                continue
            if e.code in (401, 403):
                raise UserError("intervals.icu refused the API key or athlete ID. Check both in your .env file.") from None
            raise ApiError(f"HTTP {e.code} for {path}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            raise ApiError(f"Request failed for {path}: {e}") from e
    raise ApiError(f"Gave up on {path}")


def has_track(a: dict) -> bool:
    return "latlng" in (a.get("stream_types") or []) and not is_virtual(a.get("type") or "")


def fetch(person: Path, year: int) -> None:
    key, athlete = credentials(person)
    out = person / "intervals"
    (out / "tracks").mkdir(parents=True, exist_ok=True)
    acts = get_json(f"/athlete/{athlete}/activities", key, {"oldest": f"{year}-01-01T00:00:00", "newest": f"{year}-12-31T23:59:59"})
    (out / "activities.json").write_text(json.dumps(acts), encoding="utf-8")
    print(f"{len(acts)} activities")
    todo = [a for a in acts if has_track(a) and not (out / "tracks" / f"{a['id']}.json").exists()]
    failed = 0
    for i, a in enumerate(todo, 1):
        try:
            streams = get_json(f"/activity/{a['id']}/streams.json", key, {"types": "latlng"})
        except ApiError as e:
            failed += 1
            print(f"  no track for {a['id']}: {e}")
            continue
        s = next((s for s in streams if s.get("type") == "latlng"), {})
        track = [(x, y) for x, y in zip(s.get("data") or [], s.get("data2") or []) if x is not None and y is not None]
        (out / "tracks" / f"{a['id']}.json").write_text(json.dumps(thin(track)))
        if i % 25 == 0:
            print(f"  {i} of {len(todo)} tracks")
    print(f"{len(todo) - failed} new tracks" + (f", {failed} failed" if failed else ""))


def stubs(person: Path) -> int:
    """Activities intervals.icu got from Strava. Its API isn't allowed to pass them on, so they arrive empty."""
    f = person / "intervals" / "activities.json"
    return sum(not a.get("type") for a in json.loads(f.read_text(encoding="utf-8"))) if f.is_file() else 0


def load(person: Path) -> pd.DataFrame:
    f = person / "intervals" / "activities.json"
    if not f.is_file():
        raise UserError(f"Nothing fetched yet. Run: uv run year-video fetch {person.name}")
    rows = []
    for a in json.loads(f.read_text(encoding="utf-8")):
        if not a.get("type"):
            continue
        t = person / "intervals" / "tracks" / f"{a['id']}.json"
        track = [tuple(p) for p in json.loads(t.read_text())] if t.is_file() else []
        utc = pd.Timestamp(a["start_date"]).tz_localize(None)
        rows.append({
            "id": str(a["id"]), "name": (a.get("name") or "").strip(), "type": a["type"], "utc": utc,
            "clock": (pd.Timestamp(a["start_date_local"]) - utc).total_seconds() / 3600,
            "h": (a.get("moving_time") or a.get("elapsed_time") or 0) / 3600, "elapsed_h": (a.get("elapsed_time") or 0) / 3600,
            "km": (a.get("distance") or 0) / 1000, "up": a.get("total_elevation_gain") or 0,
            "max_altitude": a["max_altitude"] if a.get("max_altitude") is not None else float("nan"),
            "race": bool(a.get("race")), "track": track, "words": caption_words(a.get("description")),
            "lat": track[0][0] if track else float("nan"), "lon": track[0][1] if track else float("nan"),
            "outdoors": has_track(a) and not a.get("trainer"),
        })
    if not rows:
        raise UserError("intervals.icu returned no readable activities. If yours come from Strava, use the Strava export instead.")
    return pd.DataFrame(rows)
