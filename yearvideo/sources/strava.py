"""Read a Strava "Download your account" export.

Only activities.csv and the files it lists under activities/ are ever opened. The export also holds messages, contacts and
logins, which are not needed. activities.csv works alone; the activity files add maps, countries and exact local times.
"""

from __future__ import annotations

import gzip
import io
import json
import warnings
import xml.etree.ElementTree as ET
from pathlib import Path

import fitdecode
import pandas as pd

from ..paths import UserError
from ..sports import caption_words

SEMI = 180 / 2**31  # FIT positions are in semicircles
TRACK_POINTS = 400
NEEDED = ["Activity ID", "Activity Date", "Activity Name", "Activity Type", "Elapsed Time", "Distance"]


def thin(track: list[tuple[float, float]]) -> list[tuple[float, float]]:
    step = max(1, len(track) // TRACK_POINTS)
    return [(round(a, 5), round(b, 5)) for a, b in track[::step]]


def read_fit(blob: bytes) -> tuple[float | None, list]:
    """The watch's UTC offset in hours, and the track."""
    clock, track = None, []
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        with fitdecode.FitReader(io.BytesIO(blob)) as fit:
            for f in fit:
                if f.frame_type != fitdecode.FIT_FRAME_DATA:
                    continue
                if f.name == "activity":
                    local, utc = f.get_value("local_timestamp", fallback=None), f.get_value("timestamp", fallback=None)
                    if hasattr(local, "replace") and hasattr(utc, "replace"):
                        hours = round((local.replace(tzinfo=None) - utc.replace(tzinfo=None)).total_seconds() / 900) / 4
                        clock = hours if abs(hours) <= 14 else None
                elif f.name == "record":
                    lat, lon = f.get_value("position_lat", fallback=None), f.get_value("position_long", fallback=None)
                    if lat is not None and lon is not None:
                        track.append((lat * SEMI, lon * SEMI))
    return clock, track


def read_xml(blob: bytes) -> tuple[None, list]:
    """GPX and TCX. Neither stores a local clock."""
    track = []
    for el in ET.fromstring(blob.strip()).iter():
        tag = el.tag.rsplit("}", 1)[-1]
        if tag == "trkpt":
            track.append((float(el.attrib["lat"]), float(el.attrib["lon"])))
        elif tag == "Position":
            at = {c.tag.rsplit("}", 1)[-1]: c.text for c in el}
            if at.get("LatitudeDegrees") and at.get("LongitudeDegrees"):
                track.append((float(at["LatitudeDegrees"]), float(at["LongitudeDegrees"])))
    return None, track


def read_file(path: Path) -> tuple[float | None, list]:
    blob = path.read_bytes()
    if path.suffix == ".gz":
        blob = gzip.decompress(blob)
    kind = path.name.removesuffix(".gz").rsplit(".", 1)[-1].lower()
    clock, track = read_fit(blob) if kind == "fit" else read_xml(blob) if kind in ("gpx", "tcx") else (None, [])
    return clock, thin([p for p in track if p != (0, 0)])


def load(folder: Path, year: int, cache: Path) -> pd.DataFrame:
    table = folder / "activities.csv"
    if not table.is_file():
        raise UserError(f"No activities.csv in {folder}. Copy it there from the Strava export, with the activities folder if you have it.")
    a = pd.read_csv(table, low_memory=False)
    missing = [c for c in NEEDED if c not in a.columns]
    if missing:
        raise UserError(f"activities.csv has no column called {', '.join(missing)}. Strava may have changed the file or written it in another language; found: {', '.join(map(str, a.columns[:12]))}")
    a["utc"] = pd.to_datetime(a["Activity Date"], format="mixed", errors="coerce")
    if a["utc"].isna().any():
        raise UserError(f"Can't read {a['utc'].isna().sum()} dates in activities.csv, such as {a.loc[a['utc'].isna(), 'Activity Date'].iloc[0]!r}.")
    # a day either side, because the local date can differ from the UTC date
    a = a[(a["utc"] >= f"{year - 1}-12-31") & (a["utc"] < f"{year + 1}-01-02")].sort_values("utc", kind="stable")

    def num(*names: str) -> pd.Series:
        """First of the named columns that has a value."""
        out = pd.Series(float("nan"), index=a.index)
        for n in names:
            if n in a.columns:
                out = out.fillna(pd.to_numeric(a[n], errors="coerce"))
        return out

    # Strava lists some columns twice; the second Distance is always metres, the first depends on the sport and units
    if "Distance.1" not in a.columns:
        raise UserError("activities.csv has only one Distance column, so its units are unclear. Please report this with the list of column names.")
    km = num("Distance.1").fillna(0) / 1000
    elapsed = num("Elapsed Time.1", "Elapsed Time")

    seen = json.loads(cache.read_text()) if cache.is_file() else {}
    clocks, tracks, unread = [], [], []
    for name in a.get("Filename", pd.Series(index=a.index, dtype=object)):
        path = folder / name if isinstance(name, str) else None
        if path is None or not path.is_file():
            clocks.append(None), tracks.append([])
            continue
        key = f"{name}:{path.stat().st_size}"
        if key not in seen:
            try:
                seen[key] = read_file(path)
            except Exception as e:  # noqa: BLE001  one damaged file should not stop the rest
                unread.append(f"{name} ({type(e).__name__})")
                seen[key] = (None, [])
        clocks.append(seen[key][0]), tracks.append([tuple(p) for p in seen[key][1]])
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(seen))
    if unread:
        print(f"Couldn't read {len(unread)} activity files, so they have no map: {', '.join(unread[:5])}")

    has_files = any(tracks)
    high = num("Elevation High")
    m = pd.DataFrame({
        "id": a["Activity ID"].astype(str), "name": a["Activity Name"].fillna("").astype(str).str.strip(), "type": a["Activity Type"],
        "utc": a["utc"], "clock": pd.Series(clocks, index=a.index, dtype=float),
        "h": num("Moving Time").where(lambda s: s > 0).fillna(elapsed).fillna(0) / 3600, "elapsed_h": elapsed.fillna(0) / 3600, "km": km,
        "up": num("Elevation Gain").fillna(0), "max_altitude": high,
        "race": num("Competition").fillna(0) > 0,
    })
    m["words"] = a["Activity Description"].map(caption_words) if "Activity Description" in a.columns else 0
    m["track"] = tracks
    m["lat"] = [t[0][0] if t else float("nan") for t in tracks]
    m["lon"] = [t[0][1] if t else float("nan") for t in tracks]
    # without the files, a session with both distance and altitude was almost certainly outdoors
    m["outdoors"] = m["track"].map(len) > 1 if has_files else (km > 0) & high.notna()
    return m.reset_index(drop=True)
