# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/mark.py
# Responsibility:   Implements mark.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Renders Nexus Mail marks from direction definitions.

A direction is a JSON file in `directions/` that describes one mark in an 84 x 84 box: the tile,
the glyph elements, the palette and the app icon background. Every generator (logos, platform
assets, direction boards) renders through this module, so choosing a mark means pointing the
generators at another direction file and nothing else.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIRECTIONS = ROOT / "directions"
SOURCE = (ROOT / "source" / "danaco-nexus-logo.svg").read_text(encoding="utf-8")

SQUIRCLE = re.search(r'<path fill="url\(#ka\)" d="([^"]+)"', SOURCE).group(1)
DANACO_NEXUS_1_WORD = re.search(r'<path fill="#1D1B22" d="([^"]+)"', SOURCE).group(1)
MAIL_WORD = (ROOT / "source" / "mail-word-figtree-500.path").read_text(encoding="utf-8").strip()
# The master places "nexus" after "danaco"; the shift puts it right after the mark.
DANACO_NEXUS_1_TRANSFORM = "translate(-140.89 -12) scale(0.07200)"
MAIL_TRANSFORM = "translate(302.0 -19.2)"

WORD_COLORS = {
    "light": {"word": "#1D1B22", "product": "#787B87"},
    "dark": {"word": "#F9FAFE", "product": "#9A9EA9"},
}
SURFACE = {"light": "#F9FAFE", "dark": "#0D0F17"}
TILE = 84


REFERENCE = ROOT / "reference"


def load(direction_id: str) -> dict:
    """Loads a candidate direction, or a family reference mark from `reference/`."""
    path = DIRECTIONS / f"{direction_id}.json"
    if not path.exists():
        path = REFERENCE / f"{direction_id}.json"
    return json.loads(path.read_text(encoding="utf-8"))


# Only a direction the owner approved may be built into the applications. Everything else (a missing status, a
# rejected or a candidate direction) may only be tried with an explicit `--direction` and `--out`.
USABLE_STATUSES = ("zatwierdzony",)


def active_direction() -> str:
    """Id of the approved direction the generators use without `--direction` (`directions/active.txt`)."""
    return (DIRECTIONS / "active.txt").read_text(encoding="utf-8").strip()


def approval_status(direction: dict) -> str:
    """Status field of a direction; a direction without one is treated as not approved."""
    return str(direction.get("status", "niezatwierdzony (brak statusu)"))


def is_usable(direction: dict) -> bool:
    return approval_status(direction) in USABLE_STATUSES


def list_directions() -> list[str]:
    return sorted(path.stem for path in DIRECTIONS.glob("*.json"))


def scallop_path(x0: float, y0: float, side: float, notches: int, notch_radius: float, corner: float) -> str:
    """Square with semicircular perforations along every edge (a postage stamp outline)."""
    step = side / notches
    x1, y1 = x0 + side, y0 + side
    f = lambda v: f"{v:.2f}"
    parts = [f"M{f(x0 + corner)} {f(y0)}"]
    for i in range(notches):
        cx = x0 + (i + 0.5) * step
        parts.append(f"L{f(cx - notch_radius)} {f(y0)}A{notch_radius} {notch_radius} 0 0 0 {f(cx + notch_radius)} {f(y0)}")
    parts.append(f"L{f(x1 - corner)} {f(y0)}A{corner} {corner} 0 0 1 {f(x1)} {f(y0 + corner)}")
    for i in range(notches):
        cy = y0 + (i + 0.5) * step
        parts.append(f"L{f(x1)} {f(cy - notch_radius)}A{notch_radius} {notch_radius} 0 0 0 {f(x1)} {f(cy + notch_radius)}")
    parts.append(f"L{f(x1)} {f(y1 - corner)}A{corner} {corner} 0 0 1 {f(x1 - corner)} {f(y1)}")
    for i in range(notches):
        cx = x1 - (i + 0.5) * step
        parts.append(f"L{f(cx + notch_radius)} {f(y1)}A{notch_radius} {notch_radius} 0 0 0 {f(cx - notch_radius)} {f(y1)}")
    parts.append(f"L{f(x0 + corner)} {f(y1)}A{corner} {corner} 0 0 1 {f(x0)} {f(y1 - corner)}")
    for i in range(notches):
        cy = y1 - (i + 0.5) * step
        parts.append(f"L{f(x0)} {f(cy + notch_radius)}A{notch_radius} {notch_radius} 0 0 0 {f(x0)} {f(cy - notch_radius)}")
    parts.append(f"L{f(x0)} {f(y0 + corner)}A{corner} {corner} 0 0 1 {f(x0 + corner)} {f(y0)}Z")
    return "".join(parts)


def tile_path(direction: dict) -> str | None:
    tile = direction["tile"]
    shape = tile["shape"]
    if shape == "none":
        return None
    if shape == "squircle":
        return SQUIRCLE
    if shape == "scallop":
        return scallop_path(tile["x"], tile["y"], tile["side"], tile["notches"], tile["notchRadius"], tile["corner"])
    raise ValueError(f"unknown tile shape {shape}")


def paint_defs(fill: dict, uid: str, name: str) -> tuple[str, str]:
    """Returns (defs, paint) for a fill specification."""
    if fill["type"] == "flat":
        return "", fill["color"]
    stops = "".join(f'<stop offset="{offset}" stop-color="{color}"/>' for offset, color in fill["stops"])
    return f'<linearGradient id="{uid}-{name}" x1="0" y1="0" x2="1" y2="1">{stops}</linearGradient>', f"url(#{uid}-{name})"


def glow_defs(uid: str) -> str:
    return (
        f'<radialGradient id="{uid}-h" cx="0.25" cy="0.12" r="0.75">'
        '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.3"/>'
        '<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
    )


def fill_template(template: str, ink: str, accent: str, uid: str) -> str:
    return template.replace("{ink}", ink).replace("{accent}", accent).replace("{uid}", uid).replace("{squircle}", SQUIRCLE)


def glyph_markup(direction: dict, ink: str, accent: str, uid: str, small: bool = False, mono: bool = False) -> str:
    """Glyph elements with the palette filled in; `monoGlyph` replaces `glyph` when a single colour needs separating gaps."""
    if mono and direction.get("monoGlyph"):
        elements = direction["monoGlyph"]
    elif small and direction.get("glyphSmall"):
        elements = direction["glyphSmall"]
    else:
        elements = direction["glyph"]
    return fill_template("".join(elements), ink, accent, uid)


def palette(direction: dict, theme: str) -> tuple[str, str]:
    colors = direction["palette"]
    return colors["ink"][theme], colors["accent"][theme]


def mark_parts(direction: dict, variant: str, uid: str, small: bool = False) -> tuple[str, str]:
    """Returns (defs, body) for the 84 x 84 mark.

    Variants: `light` and `dark` (colour, for light or dark surfaces), `mono-black`, `mono-white`.
    A tile mark is a filled tile with the glyph on it; in the mono variants the glyph is knocked out
    of the tile. A mark without a tile is the glyph alone.
    """
    tile = tile_path(direction)
    if variant.startswith("mono"):
        ink = "#000000" if variant == "mono-black" else "#FFFFFF"
        accent = ink
        if tile is None:
            return "", glyph_markup(direction, ink, accent, uid, small, mono=True)
        knock_source = direction.get("monoKnock")
        if knock_source:
            knock = fill_template("".join(knock_source), "#000000", "#000000", uid + "k")
        else:
            knock = glyph_markup(direction, "#000000", "#000000", uid + "k", small)
        overlay = fill_template("".join(direction.get("monoOverlay", [])), ink, ink, uid)
        defs = f'<mask id="{uid}-k" maskUnits="userSpaceOnUse" x="0" y="0" width="{TILE}" height="{TILE}"><rect width="{TILE}" height="{TILE}" fill="#FFFFFF"/>{knock}</mask>'
        return defs, f'<path fill="{ink}" mask="url(#{uid}-k)" d="{tile}"/>{overlay}'
    theme = "dark" if variant == "dark" else "light"
    if tile is None:
        ink, accent = palette(direction, theme)
        return "", glyph_markup(direction, ink, accent, uid, small)
    fill_defs, paint = paint_defs(direction["tile"]["fill"], uid, "g")
    defs = fill_defs
    body = f'<path fill="{paint}" d="{tile}"/>'
    if direction["tile"].get("glow", False):
        defs += glow_defs(uid)
        body += f'<path fill="url(#{uid}-h)" d="{tile}"/>'
    ink, accent = palette(direction, theme)
    return defs, body + glyph_markup(direction, ink, accent, uid, small)


def document(width: float, height: float, defs: str, body: str, label: str, extra: str = "") -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}"{extra} '
        f'role="img" aria-label="{label}"><title>{label}</title><defs>{defs}</defs>{body}</svg>\n'
    )


def mark_svg(direction: dict, variant: str, uid: str = "nm", small: bool = False, label: str = "Nexus Mail") -> str:
    defs, body = mark_parts(direction, variant, uid, small)
    return document(TILE, TILE, defs, body, label)


def logo_parts(direction: dict, variant: str, uid: str = "nm") -> tuple[str, str]:
    """Horizontal lockup (432 x 84): mark, `nexus`, `mail`."""
    defs, body = mark_parts(direction, variant, uid)
    if variant.startswith("mono"):
        ink = "#000000" if variant == "mono-black" else "#FFFFFF"
        word, product = ink, ink
    else:
        theme = "dark" if variant == "dark" else "light"
        word, product = WORD_COLORS[theme]["word"], WORD_COLORS[theme]["product"]
    body += (
        f'<g transform="{DANACO_NEXUS_1_TRANSFORM}"><path fill="{word}" d="{DANACO_NEXUS_1_WORD}"/></g>'
        f'<g transform="{MAIL_TRANSFORM}"><path fill="{product}" d="{MAIL_WORD}"/></g>'
    )
    return defs, body


def logo_svg(direction: dict, variant: str, uid: str = "nm") -> str:
    defs, body = logo_parts(direction, variant, uid)
    return document(432, 84, defs, body, "Nexus Mail")


def logo_mark(direction: dict) -> dict:
    """Markup of the signet and the horizontal logo for the `Logo` component.

    `{uid}` stays in the ids so the component can make them unique per instance: a gradient defined in a hidden
    duplicate would otherwise fail to resolve.
    """
    result: dict = {"name": "Nexus Mail", "signet": {"viewBox": f"0 0 {TILE} {TILE}"}, "horizontal": {"viewBox": f"0 0 432 {TILE}"}}
    for theme in ("light", "dark"):
        for key, parts in (("signet", mark_parts(direction, theme, "{uid}")), ("horizontal", logo_parts(direction, theme, "{uid}"))):
            result[key][theme] = f"<defs>{parts[0]}</defs>{parts[1]}"
    return result


def stacked_logo_svg(direction: dict, variant: str, uid: str = "nm") -> str:
    """Vertical lockup: mark above the wordmark, centred."""
    defs, body = mark_parts(direction, variant, uid)
    if variant.startswith("mono"):
        ink = "#000000" if variant == "mono-black" else "#FFFFFF"
        word, product = ink, ink
    else:
        theme = "dark" if variant == "dark" else "light"
        word, product = WORD_COLORS[theme]["word"], WORD_COLORS[theme]["product"]
    width = 360
    mark = f'<g transform="translate({(width - TILE) / 2} 0)">{body}</g>'
    # In the horizontal lockup the words span x = 106..432; shift them under the mark and centre them.
    words = (
        f'<g transform="translate(-89 80)"><g transform="{DANACO_NEXUS_1_TRANSFORM}"><path fill="{word}" d="{DANACO_NEXUS_1_WORD}"/></g>'
        f'<g transform="{MAIL_TRANSFORM}"><path fill="{product}" d="{MAIL_WORD}"/></g></g>'
    )
    return document(width, 184, defs, mark + words, "Nexus Mail")


def app_icon_scale(direction: dict) -> float:
    return direction["appIcon"].get("scale", 1.0)


def app_foreground(direction: dict, uid: str = "nm", small: bool = False, monochrome: bool = False) -> tuple[str, str]:
    """Foreground of the app icon in the 84 x 84 box as (defs, body).

    Mode `glyph` draws the glyph alone on the icon background (tile marks); mode `mark` draws the whole
    mark, so marks without a tile or with a stamp-shaped tile keep their silhouette on the background.
    """
    icon = direction["appIcon"]
    if icon.get("mode", "glyph") == "mark":
        return mark_parts(direction, "mono-white" if monochrome else "light", uid, small)
    ink = "#FFFFFF" if monochrome else icon["ink"]
    accent = "#FFFFFF" if monochrome else icon["accent"]
    return "", glyph_markup(direction, ink, accent, uid, small)


def app_background_markup(direction: dict, size: float, uid: str = "nm") -> str:
    icon = direction["appIcon"]
    defs, paint = paint_defs(icon["background"], uid, "b")
    glow = ""
    if icon.get("glow", False):
        defs += glow_defs(uid)
        glow = f'<rect width="{size}" height="{size}" fill="url(#{uid}-h)"/>'
    return f'{defs}<rect width="{size}" height="{size}" fill="{paint}"/>{glow}'


def app_icon_inner(direction: dict, size: float, uid: str = "nm", scale: float | None = None, small: bool = False) -> str:
    """Full-bleed icon content for a square `size` canvas; the foreground is centred and scaled by `scale`."""
    scale = app_icon_scale(direction) if scale is None else scale
    defs, body = app_foreground(direction, uid + "f", small)
    unit = size / TILE
    offset = size * (1 - scale) / 2
    return (
        app_background_markup(direction, size, uid)
        + f"<defs>{defs}</defs>"
        + f'<g transform="translate({offset:.3f} {offset:.3f}) scale({unit * scale:.5f})">{body}</g>'
    )


def app_icon_svg(direction: dict, size: int = 1024, scale: float | None = None, uid: str = "nm", small: bool = False) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}" '
        f'role="img" aria-label="Nexus Mail">{app_icon_inner(direction, size, uid, scale, small)}</svg>\n'
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
