"""Turns one or two favourite colours into a full scheme that can still be read and told apart."""

from __future__ import annotations

import math
import re

from .paths import UserError
from .sports import FAMILIES, HUES

BG, ACCENT = "#0a1520", "#6aa9f0"
SPARE = [*HUES, "#e8e3d3", "#8b6fe0", "#35b8c4", "#e05270"]  # to fill gaps with whatever is furthest from the rest


def check(v, where: str) -> str:
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", str(v)):
        raise UserError(f'config.toml: {where} should be a colour like "#1a2b3c", not {v!r}')
    return str(v).lower()


def linear(c: str) -> list[float]:
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))]


def to_hex(rgb: list[float]) -> str:
    out = [min(1.0, max(0.0, x)) for x in rgb]
    return "#" + "".join(f"{round(255 * (12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055)):02x}" for x in out)


def oklab(rgb: list[float]) -> tuple[float, float, float]:
    r, g, b = rgb
    x, y, z = (max(0.0, v) ** (1 / 3) for v in (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
                                               0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b))
    return (0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z, 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z, 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z)


def from_oklab(L: float, a: float, b: float) -> str:
    x, y, z = ((L + p * a + q * b) ** 3 for p, q in ((0.3963377774, 0.2158037573), (-0.1055613458, -0.0638541728), (-0.0894841775, -1.291485548)))
    return to_hex([4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z])


def contrast(a: str, b: str) -> float:
    la, lb = sorted((sum(w * v for w, v in zip((0.2126, 0.7152, 0.0722), linear(c))) for c in (a, b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def lighten(c: str, bg: str, target: float) -> str:
    """The nearest lighter version that stands out enough from the background."""
    L, a, b = oklab(linear(c))
    out = c
    while contrast(out, bg) < target and L < 1:
        L += 0.01
        out = from_oklab(L, a, b)
    return out


def apart(a: str, b: str) -> float:
    """How different two colours look, to whoever finds it harder: typical or red-green colour-blind eyes."""
    def deutan(c: str) -> list[float]:
        r, g, b_ = linear(c)
        return [0.367322 * r + 0.860646 * g - 0.227968 * b_, 0.280085 * r + 0.672501 * g + 0.047413 * b_, -0.01182 * r + 0.04294 * g + 0.968881 * b_]
    return min(math.dist(oklab(linear(a)), oklab(linear(b))), 1.6 * math.dist(oklab(deutan(a)), oklab(deutan(b))))


def scheme(want: dict, cats: list[dict]) -> tuple[dict | None, list[str]]:
    """Recolours `cats` in place. Returns the scheme for the video (None for the usual one) and anything to tell the person."""
    if not want:
        return None, []
    says: list[str] = []
    main = want.get("main", ACCENT)
    if want.get("background"):
        bg = want["background"]
    else:  # the usual near-black, tinted towards the main colour
        _, a, b = oklab(linear(main))
        L, ba, bb = oklab(linear(BG))
        k = math.hypot(ba, bb) / max(math.hypot(a, b), 0.05)
        bg = from_oklab(L, a * k, b * k)
    accent = lighten(main, bg, 4.5)
    if accent != main and "main" in want:
        says.append(f"main colour {main} lightened to {accent} for headlines, so it can be read on {bg}")

    given = {f: want["sports"][f] for f in want.get("sports", {})}
    favourites = [want[k] for k in ("main", "second") if k in want]
    used: list[str] = []
    for c in cats:
        if c["id"] in given:
            c["color"] = lighten(given[c["id"]], bg, 3)
            used.append(c["color"])
    for c in cats:
        if c["id"] in given:
            continue
        if favourites and "sports" not in want:
            pick = lighten(favourites.pop(0), bg, 3)
        else:
            pick = c["color"] if all(apart(c["color"], u) > 0.17 for u in used) else max((lighten(s, bg, 3) for s in SPARE), key=lambda s: min([apart(s, u) for u in used], default=1))
        c["color"] = pick
        used.append(pick)
    for i, c in enumerate(cats):
        for e in cats[:i]:
            if apart(c["color"], e["color"]) < 0.08:
                says.append(f"{e['label']} ({e['color']}) and {c['label']} ({c['color']}) are hard to tell apart")
    hues = [c["color"] for c in cats]
    while len(hues) < 5:
        hues.append(max((lighten(s, bg, 3) for s in SPARE), key=lambda s: min(apart(s, u) for u in hues)))
    return {"bg": bg, "accent": accent, "hues": hues[:5]}, says


def read(c: dict) -> dict:
    """[colours] from config.toml, checked."""
    if set(c) - {"main", "second", "background", "sports"}:
        raise UserError("config.toml: [colours] can set main, second, background and sports")
    out = {k: check(v, f"[colours] {k}") for k, v in c.items() if k != "sports"}
    if "sports" in c:
        if set(c["sports"]) - set(FAMILIES):
            raise UserError(f"config.toml: [colours] sports can be {', '.join(FAMILIES)}")
        out["sports"] = {k: check(v, f"[colours] sports.{k}") for k, v in c["sports"].items()}
    if "background" in out and oklab(linear(out["background"]))[0] > 0.36:
        raise UserError(f"config.toml: the background needs to be dark, and {out['background']} is too light. Use it as main or second instead")
    return out
