"""The shared session table: one row per session, in local time, with a sport and any corrections applied.

Columns: id, name, type, sport, virtual, start, date, zone, h, elapsed_h, km, up, max_altitude, lat, lon, race, track, words
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd

from . import geo
from .paths import UserError
from .sources import intervals, strava
from .sports import family_of, is_virtual


def localise(m: pd.DataFrame, cfg: dict) -> tuple[list[str | None], list[pd.Timestamp]]:
    """Time zone and local start of each session, best evidence first: where the GPS started, a trip in the settings,
    the device's own clock, then home. The zone also gives the country, so it is None when only the clock is known."""
    home = cfg["home"]["timezone"]
    gps = [geo.zone_at(r.lat, r.lon) if pd.notna(r.lat) else None for r in m.itertuples()]
    after: list[str | None] = [None] * len(gps)  # the next place with GPS
    for i in range(len(gps) - 2, -1, -1):
        after[i] = gps[i + 1] or after[i + 1]
    visited = list(dict.fromkeys(z for z in gps if z))

    out_zone, out_start, last = [], [], None
    for r, here, nxt in zip(m.itertuples(), gps, after):
        trip = next((t["timezone"] for t in cfg["trips"] if t["from"] <= geo.to_local(r.utc, t["timezone"]).date().isoformat() <= t["to"]), None)
        zone = here or trip
        if not zone and pd.notna(r.clock):
            start = r.utc + pd.Timedelta(hours=r.clock)
            zone = next((z for z in [last, nxt, home, *visited] if z and geo.to_local(r.utc, z) == start), None)
        else:
            zone = zone or home
            start = geo.to_local(r.utc, zone)
        out_zone.append(zone)
        out_start.append(start)
        last = zone or last
    return out_zone, out_start


def apply_fixes(m: pd.DataFrame, fixes: list[dict], strict: bool = True) -> pd.DataFrame:
    drop = pd.Series(False, index=m.index)
    for f in fixes:
        hit = pd.Series(True, index=m.index)
        for key in ("id", "type", "name"):
            if key in f:
                hit &= m[key].astype(str) == str(f[key])
        if "date" in f:
            hit &= m["date"] == pd.Timestamp(f["date"])
        if not hit.any() and strict:
            raise UserError(f"config.toml: no session matches the fix {({k: v for k, v in f.items() if k in ('id', 'date', 'type', 'name')})}")
        if f.get("drop"):
            drop |= hit
        if "sport" in f:
            m.loc[hit, "sport"] = f["sport"]
        if "km" in f:
            m.loc[hit, "km"] = float(f["km"])
    return m[~drop]


def strava_folder(person: Path, cfg: dict) -> Path:
    return Path(cfg["strava_folder"]).expanduser() if cfg.get("strava_folder") else person / "strava"


def earlier(person: Path, cfg: dict) -> pd.DataFrame | None:
    """Sessions from the years before, in the home time zone, with any [[fix]] that applies. Only a Strava export has them,
    so with source = "intervals" they come from `strava_folder` if it is set.

    Columns: id, name, type, sport, start, date, h, km, up"""
    if not cfg["history"] or (cfg["source"] != "strava" and not cfg.get("strava_folder")):
        return None
    m = strava.earlier(strava_folder(person, cfg), cfg["year"])
    m["sport"] = [family_of(t, o) for t, o in zip(m["type"], m["outdoors"])]
    m["start"] = m["utc"].dt.tz_localize("UTC").dt.tz_convert(cfg["home"]["timezone"]).dt.tz_localize(None)
    m["date"] = m["start"].dt.normalize()
    m = apply_fixes(m, cfg["fix"], strict=False)
    m = m[(m["start"].dt.year < cfg["year"]) & (m["h"] > 0)]
    return m[["id", "name", "type", "sport", "start", "date", "h", "km", "up"]].reset_index(drop=True)


def load(person: Path, cfg: dict) -> pd.DataFrame:
    year = cfg["year"]
    if cfg["source"] == "intervals":
        m = intervals.load(person)
    else:
        m = strava.load(strava_folder(person, cfg), year, person / "cache" / "tracks.json")
    if m.empty:
        raise UserError(f"No activities in {year}.")
    m["virtual"] = m["type"].map(is_virtual)
    m["sport"] = [family_of(t, o) for t, o in zip(m["type"], m["outdoors"])]
    m.loc[m["virtual"], ["lat", "lon", "max_altitude"]] = float("nan")
    m["track"] = [[] if v else t for v, t in zip(m["virtual"], m["track"])]

    m = m.sort_values("utc", kind="stable").reset_index(drop=True)
    m["zone"], m["start"] = localise(m, cfg)
    m["date"] = m["start"].dt.normalize()
    m = apply_fixes(m, cfg["fix"])

    extra = [{
        "id": f"added-{i}", "name": a.get("name", ""), "type": "Added", "sport": a["sport"], "virtual": False, "start": pd.Timestamp(a["start"]),
        "date": pd.Timestamp(a["start"]).normalize(), "zone": cfg["home"]["timezone"], "h": float(a["hours"]), "elapsed_h": float(a["hours"]),
        "km": float(a.get("km", 0)), "up": float(a.get("up", 0)), "max_altitude": float("nan"), "lat": float("nan"), "lon": float("nan"),
        "race": False, "track": [], "words": 0,
    } for i, a in enumerate(cfg["add"], 1)]
    if extra:
        m = pd.concat([m, pd.DataFrame(extra)], ignore_index=True)
    m = m[(m["start"].dt.year == year) & (m["h"] > 0)].sort_values("start", kind="stable").reset_index(drop=True)
    if cfg.get("end"):
        m = m[m["date"] <= cfg["end"]].reset_index(drop=True)
    if m.empty:
        raise UserError(f"No activities in {year}.")
    return m.drop(columns=["utc", "clock", "outdoors"])
