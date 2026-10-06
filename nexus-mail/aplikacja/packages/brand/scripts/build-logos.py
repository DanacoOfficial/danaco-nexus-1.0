#!/usr/bin/env python3
"""Builds Nexus Mail logo SVGs from the Danaco Nexus master logo.

The squircle outline, the four-stop brand gradient, the highlight and the "nexus" wordmark are
copied from `source/danaco-nexus-logo.svg` so the product mark stays geometrically identical to
the parent brand; only the glyph inside the squircle and the product word differ.
"""
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = (ROOT / "source" / "danaco-nexus-logo.svg").read_text(encoding="utf-8")
OUT = ROOT / "svg"

SQUIRCLE = re.search(r'<path fill="url\(#ka\)" d="([^"]+)"', SOURCE).group(1)
NEXUS_WORD = re.search(r'<path fill="#1D1B22" d="([^"]+)"', SOURCE).group(1)
# The master places "nexus" after "danaco"; shifting it by the width of "danaco" and the word gap
# puts it where "danaco" starts, directly after the signet.
WORD_TRANSFORM = "translate(-140.89 -12) scale(0.07200)"
# "mail" set in Figtree 500 at 72 px and outlined with Inkscape; x-height and ascender match
# "danaco" in the master logo, so the product word reads as the same secondary voice.
MAIL_WORD = (ROOT / "source" / "mail-word-figtree-500.path").read_text(encoding="utf-8").strip()
MAIL_TRANSFORM = "translate(302.0 -19.2)"

GRADIENT = (
    '<linearGradient id="nm-g" x1="0" y1="0" x2="1" y2="1">'
    '<stop offset="0" stop-color="#FF8A5B"/><stop offset="0.38" stop-color="#F2528F"/>'
    '<stop offset="0.72" stop-color="#7B5CFF"/><stop offset="1" stop-color="#3BA7FF"/>'
    "</linearGradient>"
)
HIGHLIGHT = (
    '<radialGradient id="nm-h" cx="0.25" cy="0.12" r="0.75">'
    '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.3"/>'
    '<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
)
ARCH = "M17 63V41A25 25 0 0 1 67 41V63A6 6 0 0 1 55 63V41A13 13 0 0 0 29 41V63A6 6 0 0 1 17 63Z"


def chevron(cx: float, top: float, depth: float, half_width: float, weight: float) -> str:
    """Filled outline of a round-capped chevron (an envelope flap) so it survives mono knockouts."""
    h = weight / 2
    p0, p1, p2 = (cx - half_width, top), (cx, top + depth), (cx + half_width, top)
    length = math.hypot(half_width, depth)
    nx, ny = depth / length * h, half_width / length * h
    miter = h * length / half_width
    f = lambda v: f"{v:.2f}"
    return (
        f"M{f(p0[0] - nx)} {f(p0[1] + ny)}L{f(p1[0])} {f(p1[1] + miter)}"
        f"L{f(p2[0] + nx)} {f(p2[1] + ny)}A{h} {h} 0 0 0 {f(p2[0] - nx)} {f(p2[1] - ny)}"
        f"L{f(p1[0])} {f(p1[1] - miter)}L{f(p0[0] + nx)} {f(p0[1] - ny)}"
        f"A{h} {h} 0 0 0 {f(p0[0] - nx)} {f(p0[1] + ny)}Z"
    )


def ring(cx: float, cy: float, outer: float, inner: float) -> str:
    return (
        f"M{cx - outer} {cy}A{outer} {outer} 0 1 0 {cx + outer} {cy}A{outer} {outer} 0 1 0 {cx - outer} {cy}Z"
        f"M{cx - inner} {cy}A{inner} {inner} 0 1 1 {cx + inner} {cy}A{inner} {inner} 0 1 1 {cx - inner} {cy}Z"
    )


GLYPHS = {
    # A: the Nexus arch keeps its silhouette; the dot becomes an envelope flap.
    "a-arch-flap": ARCH + chevron(42, 38, 6.5, 7, 5),
    # B: a literal envelope, the category's default signifier.
    "b-envelope": (
        "M18 28H66A5 5 0 0 1 71 33V57A5 5 0 0 1 66 62H18A5 5 0 0 1 13 57V33A5 5 0 0 1 18 28Z"
        "M19.5 34V56H64.5V34L42 50.5Z"
    ),
    # C: two Nexus arches joined into an "m" for mail.
    "c-double-arch": (
        "M13 63V40A14.5 14.5 0 0 1 42 40A14.5 14.5 0 0 1 71 40V63A5 5 0 0 1 61 63V40"
        "A4.5 4.5 0 0 0 52 40V63A5 5 0 0 1 42 63A5 5 0 0 1 32 63V40A4.5 4.5 0 0 0 23 40V63"
        "A5 5 0 0 1 13 63Z"
    ),
    # D: the Nexus arch around an open ring — the dot grows into an "@".
    "d-arch-at": ARCH + ring(42, 41, 8.5, 4),
}
CHOSEN = "c-double-arch"

PALETTE = {
    "light": {"word": "#1D1B22", "product": "#787B87"},
    "dark": {"word": "#F9FAFE", "product": "#9A9EA9"},
}


def signet(glyph: str, *, highlight: bool = True) -> str:
    layers = f'<path fill="url(#nm-g)" d="{SQUIRCLE}"/>'
    if highlight:
        layers += f'<path fill="url(#nm-h)" d="{SQUIRCLE}"/>'
    return layers + f'<path fill="#FFFFFF" d="{glyph}"/>'


def document(width: float, height: float, body: str, defs: str, label: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="0 0 {width} {height}" role="img" aria-label="{label}"><title>{label}</title>'
        f"<defs>{defs}</defs>{body}</svg>\n"
    )


def horizontal(glyph: str, theme: str) -> str:
    colors = PALETTE[theme]
    body = (
        signet(glyph)
        + f'<g transform="{WORD_TRANSFORM}"><path fill="{colors["word"]}" d="{NEXUS_WORD}"/></g>'
        + f'<g transform="{MAIL_TRANSFORM}"><path fill="{colors["product"]}" d="{MAIL_WORD}"/></g>'
    )
    return document(432, 84, body, GRADIENT + HIGHLIGHT, "Nexus Mail")


def mono(glyph: str, ink: str) -> str:
    """Single-colour mark: the glyph is knocked out of the squircle with even-odd filling."""
    body = (
        f'<path fill="{ink}" fill-rule="evenodd" d="{SQUIRCLE}{glyph}"/>'
        f'<g transform="{WORD_TRANSFORM}"><path fill="{ink}" d="{NEXUS_WORD}"/></g>'
        f'<g transform="{MAIL_TRANSFORM}"><path fill="{ink}" d="{MAIL_WORD}"/></g>'
    )
    return document(432, 84, body, "", "Nexus Mail")


def write(name: str, content: str) -> None:
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def main() -> None:
    for key, glyph in GLYPHS.items():
        write(f"directions/{key}-signet.svg", document(84, 84, signet(glyph), GRADIENT + HIGHLIGHT, "Nexus Mail"))
        for theme in PALETTE:
            write(f"directions/{key}-{theme}.svg", horizontal(glyph, theme))
        write(f"directions/{key}-mono.svg", mono(glyph, "#000000"))
    glyph = GLYPHS[CHOSEN]
    write("signet.svg", document(84, 84, signet(glyph), GRADIENT + HIGHLIGHT, "Nexus Mail"))
    write("signet-flat.svg", document(84, 84, signet(glyph, highlight=False), GRADIENT, "Nexus Mail"))
    write("signet-mono.svg", document(84, 84, f'<path fill="#000000" fill-rule="evenodd" d="{SQUIRCLE}{glyph}"/>', "", "Nexus Mail"))
    # BIMI requires SVG Tiny Portable/Secure: square, solid background, no scripts or external refs.
    write("bimi.svg", (
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" viewBox="0 0 84 84">'
        f'<title>Nexus Mail</title><defs>{GRADIENT}</defs><rect width="84" height="84" fill="#FFFFFF"/>'
        f'<g transform="translate(8.4 8.4) scale(0.8)">{signet(glyph, highlight=False)}</g></svg>\n'
    ))
    write("glyph.svg", document(84, 84, f'<path fill="#FFFFFF" d="{glyph}"/>', "", "Nexus Mail"))
    write("logo-horizontal-light.svg", horizontal(glyph, "light"))
    write("logo-horizontal-dark.svg", horizontal(glyph, "dark"))
    write("logo-horizontal-mono-black.svg", mono(glyph, "#000000"))
    write("logo-horizontal-mono-white.svg", mono(glyph, "#FFFFFF"))


if __name__ == "__main__":
    main()
