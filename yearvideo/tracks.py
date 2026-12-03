"""GPS tracks to one SVG path."""

from __future__ import annotations

import math

import numpy as np

from .geo import km_between

BOX = 260  # longest side of the drawing


def rdp(pts: np.ndarray, tol: float) -> np.ndarray:
    """Ramer-Douglas-Peucker: drop points that barely change the shape."""
    if len(pts) < 3:
        return pts
    keep = np.zeros(len(pts), bool)
    keep[[0, -1]] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        seg = pts[b] - pts[a]
        n = np.hypot(*seg)
        v = pts[a + 1 : b] - pts[a]
        d = np.abs(seg[0] * v[:, 1] - seg[1] * v[:, 0]) / n if n > 1e-9 else np.hypot(v[:, 0], v[:, 1])
        i = int(np.argmax(d))
        if d[i] > tol:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return pts[keep]


def trim(track: list, km: float) -> list:
    """Remove everything within `km` of where the track starts or ends."""
    if not track or not km:
        return track
    return [p for p in track if km_between(p, track[0]) > km and km_between(p, track[-1]) > km]


def svg(tracks: list[list]) -> dict | None:
    tracks = [t for t in tracks if len(t) > 1]
    if not tracks:
        return None
    k = math.cos(math.radians(np.median([t[0][0] for t in tracks])))
    xy = [np.array([[lon * k, -lat] for lat, lon in t]) for t in tracks]
    lo, hi = np.percentile(np.vstack(xy), [0.5, 99.5], axis=0)
    scale = BOX / (max(hi - lo) or 1e-9)
    w, h = (hi - lo) * scale
    d = "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in rdp((t - lo) * scale, 0.35)) for t in xy)
    return {"w": round(float(w), 1), "h": round(float(h), 1), "d": d}
