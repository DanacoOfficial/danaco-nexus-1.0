#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/build-directions.py
# Responsibility:   Implements build-directions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Builds the direction boards for the Nexus Mail mark: one board per direction, an overview and a family sheet.

Every board shows the mark on light and dark surfaces and in one colour, the horizontal lockup, a legibility test
at 16, 32 and 64 px (real pixels next to a nearest-neighbour enlargement), and three mock-ups: the app icon on a
phone home screen, the webmail header and the e-mail signature. Rendering needs `rsvg-convert`.

Usage: build-directions.py OUTPUT_DIR [--only ID ...] [--directions DIR] [--title TEXT] [--tag TEXT]
`--directions` reads the candidates from another folder (a round of proposals) instead of `directions/`; a direction
may carry a `gradient` entry (name and description), which the board shows with the stops and the WCAG contrast of white.
"""
import argparse
import base64
import itertools
import json
import subprocess
import sys
import textwrap
from pathlib import Path
from xml.sax.saxutils import escape

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mark  # noqa: E402

FONT = 'font-family="Figtree, Inter, Helvetica, Arial, sans-serif"'
PAGE = "#F9FAFE"
INK = "#1D1B22"
MUTED = "#6B6E7A"
LINE = "#DCDEE6"
DARK = "#0D0F17"
WIDTH, HEIGHT = 2000, 1500
MARGIN = 64
ORDER = ("address", "received", "pigeon", "stamp", "two-tiles", "rodzic-i-dziecko", "jedna-linia", "zawias", "przegrodka", "wstega", "pioro", "ciecie", "matryca", "koperta", "pierscien", "luk-i-os", "wysylka")
_ids = itertools.count(1)
# Title and subtitle of the boards; round 3 (the letter m) replaces them through --title and --subtitle.
SET = {"title": "Nexus Mail · pięć kierunków znaku obok siebie", "tag": "kierunek znaku", "current": None}


def luminance(color: str) -> float:
    channels = [int(color.lstrip("#")[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def white_contrast(color: str) -> float:
    """WCAG contrast of a white glyph on a tile colour (graphical objects need 3:1)."""
    return 1.05 / (luminance(color) + 0.05)


def with_palette(direction: dict, palette: dict) -> dict:
    """A copy of the direction painted with another gradient (`gradientB`: name, description, stops)."""
    import copy

    other = copy.deepcopy(direction)
    other["tile"]["fill"]["stops"] = palette["stops"]
    other["appIcon"]["background"]["stops"] = palette["stops"]
    return other


def gradient_strip(stops: list, x: float, y: float, width: float) -> str:
    """A gradient as a bar with the stops, their hex values and the contrast of the white glyph on each."""
    identifier = uid()
    steps = "".join(f'<stop offset="{offset}" stop-color="{color}"/>' for offset, color in stops)
    out = [f'<defs><linearGradient id="{identifier}" x1="0" y1="0" x2="1" y2="0">{steps}</linearGradient></defs>']
    out.append(f'<rect x="{x}" y="{y}" width="{width}" height="44" rx="10" fill="url(#{identifier})"/>')
    for offset, color in stops:
        cx = x + 12 + offset * (width - 24)
        out.append(text(cx, y + 70, color, 15, 600, INK, "middle"))
        out.append(text(cx, y + 90, f"biel {white_contrast(color):.1f}:1", 14, 400, MUTED, "middle"))
    return "".join(out)


def uid() -> str:
    return f"u{next(_ids)}"


def text(x: float, y: float, content: str, size: int = 22, weight: int = 400, fill: str = INK, anchor: str = "start") -> str:
    return f'<text x="{x}" y="{y}" {FONT} font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{escape(content)}</text>'


def paragraph(x: float, y: float, content: str, chars: int, size: int = 22, weight: int = 400, fill: str = INK, leading: float = 1.4) -> tuple[str, float]:
    lines = textwrap.wrap(content, chars)
    out = "".join(text(x, y + i * size * leading, line, size, weight, fill) for i, line in enumerate(lines))
    return out, y + len(lines) * size * leading


def placed(direction: dict, variant: str, x: float, y: float, size: float, small: bool = False) -> str:
    identifier = uid()
    defs, body = mark.mark_parts(direction, variant, identifier, small)
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 84 84" overflow="visible"><defs>{defs}</defs>{body}</svg>'


def placed_logo(direction: dict, variant: str, x: float, y: float, height: float) -> str:
    identifier = uid()
    defs, body = mark.logo_parts(direction, variant, identifier)
    return f'<svg x="{x}" y="{y}" width="{height * 432 / 84}" height="{height}" viewBox="0 0 432 84" overflow="visible"><defs>{defs}</defs>{body}</svg>'


def app_icon(direction: dict, x: float, y: float, size: float) -> str:
    identifier = uid()
    radius = size * 0.225
    return (
        f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
        f'<defs><clipPath id="{identifier}-c"><rect width="{size}" height="{size}" rx="{radius}"/></clipPath></defs>'
        f'<g clip-path="url(#{identifier}-c)">{mark.app_icon_inner(direction, size, identifier)}</g></svg>'
    )


def card(x: float, y: float, w: float, h: float, fill: str, stroke: str = LINE, radius: int = 18) -> str:
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}"/>'


def rasterize(svg: str, directory: Path, name: str, size: int) -> str:
    source = directory / f"{name}.svg"
    target = directory / f"{name}-{size}.png"
    source.write_text(svg, encoding="utf-8")
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(target), str(source)], check=True)
    return base64.b64encode(target.read_bytes()).decode("ascii")


def legibility(direction: dict, directory: Path, x: float, y: float) -> str:
    """Real-pixel renders at 16, 32 and 64 px on light, dark and in one colour, each enlarged without smoothing."""
    out = [text(x, y, "Test czytelności: piksele rzeczywiste i powiększenie bez wygładzania", 22, 700)]
    cell, gap = 176, 14
    group_width = 3 * cell + 2 * gap
    top = y + 24
    for index, size in enumerate((16, 32, 64)):
        gx = x + index * (group_width + 40)
        zoom = 128 // size
        out.append(text(gx, top + 20, f"{size} px: powiększenie ×{zoom} i piksele rzeczywiste 1:1", 20, 600, MUTED))
        for column, (variant, surface) in enumerate((("light", "#FFFFFF"), ("dark", DARK), ("mono-black", "#FFFFFF"))):
            cx = gx + column * (cell + gap)
            out.append(card(cx, top + 34, cell, cell, surface, radius=12))
            png = rasterize(mark.mark_svg(direction, variant, uid(), small=size <= 24), directory, f"t-{direction['id']}-{variant}", size)
            out.append(
                f'<image x="{cx + (cell - size * zoom) / 2}" y="{top + 34 + (cell - size * zoom) / 2}" width="{size * zoom}" height="{size * zoom}" '
                f'style="image-rendering:optimizeSpeed" href="data:image/png;base64,{png}"/>'
            )
            out.append(card(cx, top + 34 + cell + 10, cell, 80, surface, radius=12))
            out.append(f'<image x="{cx + (cell - size) / 2}" y="{top + 34 + cell + 10 + (80 - size) / 2}" width="{size}" height="{size}" href="data:image/png;base64,{png}"/>')
    return "".join(out)


def phone_mockup(direction: dict, x: float, y: float) -> str:
    out = [card(x, y, 300, 360, "#241F3A", "#241F3A", 36)]
    out.append(text(x + 150, y + 36, "9:41", 18, 600, "#FFFFFF", "middle"))
    tints = ["#3A3556", "#2F4A5C", "#4A3A52", "#35495A", "#4C4A3A", "#3A5248", "#523A3A", "#3D3D5C", "#44505C", "#5A4A3A", "#3A4C5A", "#4A3A5C"]
    names = ["", "", "", "", "", "", "", "", "", "", "", ""]
    for row, col in itertools.product(range(3), range(4)):
        ix, iy = x + 22 + col * 66, y + 64 + row * 86
        slot = row * 4 + col
        if (row, col) == (1, 1):
            out.append(app_icon(direction, ix, iy, 52))
            out.append(text(ix + 26, iy + 70, "Mail", 13, 500, "#FFFFFF", "middle"))
        else:
            out.append(f'<rect x="{ix}" y="{iy}" width="52" height="52" rx="12" fill="{tints[slot]}"/>')
            out.append(f'<rect x="{ix + 14}" y="{iy + 66}" width="24" height="5" rx="2.5" fill="#FFFFFF" fill-opacity="0.35"/>{names[slot]}')
    return "".join(out)


def webmail_header(direction: dict, x: float, y: float, theme: str) -> str:
    surface = "#FFFFFF" if theme == "light" else "#12141D"
    border = LINE if theme == "light" else "#2A2D3B"
    field = "#EEF0F6" if theme == "light" else "#1D2030"
    glyph = MUTED if theme == "light" else "#A7ABB6"
    out = [card(x, y, 700, 74, surface, border, 14)]
    out.append(placed_logo(direction, theme, x + 22, y + 17, 40))
    out.append(f'<rect x="{x + 290}" y="{y + 19}" width="260" height="36" rx="18" fill="{field}"/>')
    out.append(text(x + 312, y + 43, "Szukaj w poczcie", 16, 400, glyph))
    out.append(f'<circle cx="{x + 590}" cy="{y + 37}" r="14" fill="none" stroke="{glyph}" stroke-width="2"/>')
    out.append(f'<circle cx="{x + 640}" cy="{y + 37}" r="18" fill="#8E7BFF"/>')
    out.append(text(x + 640, y + 43, "AK", 15, 700, "#FFFFFF", "middle"))
    return "".join(out)


def email_footer(direction: dict, x: float, y: float) -> str:
    out = [card(x, y, 700, 214, "#FFFFFF", LINE, 14)]
    for i, width in enumerate((520, 560, 340)):
        out.append(f'<rect x="{x + 28}" y="{y + 30 + i * 22}" width="{width}" height="9" rx="4.5" fill="#E3E5EC"/>')
    out.append(f'<line x1="{x + 28}" y1="{y + 112}" x2="{x + 672}" y2="{y + 112}" stroke="{LINE}"/>')
    out.append(placed(direction, "light", x + 28, y + 128, 52))
    out.append(text(x + 98, y + 150, "Anna Kowalska", 20, 700))
    out.append(text(x + 98, y + 174, "Dział projektów · Przykładowa Spółka", 16, 400, MUTED))
    out.append(text(x + 98, y + 196, "Wysłano z Nexus Mail", 14, 400, MUTED))
    return "".join(out)


def rating_rows(direction: dict, x: float, y: float) -> str:
    out = []
    for i, (label, value) in enumerate(direction.get("ocena", {}).items()):
        out.append(text(x, y + i * 30, label, 18, 400, MUTED))
        out.append(text(x + 330, y + i * 30, value, 18, 600))
    return "".join(out)


def board(direction: dict, number: int, total: int, directory: Path) -> str:
    out = [f'<rect width="{WIDTH}" height="{HEIGHT}" fill="{PAGE}"/>']
    out.append(text(MARGIN, 70, f"Nexus Mail · {SET['tag']} {number} z {total} · propozycja do wyboru przez właściciela", 20, 500, MUTED))
    out.append(text(MARGIN, 150, direction["name"], 72, 800))
    tag = direction.get("rodzina", "")
    out.append(f'<rect x="{MARGIN}" y="170" width="{min(940, 12 + len(tag) * 11.5)}" height="34" rx="17" fill="#E9E4FF"/>')
    out.append(text(MARGIN + 16, 193, tag, 17, 600, "#3B2BB5"))
    idea, bottom = paragraph(MARGIN, 250, direction["idea"], 62, 28, 600)
    out.append(idea)
    reason, bottom = paragraph(MARGIN, bottom + 10, direction.get("uzasadnienie", ""), 96, 20, 400, MUTED)
    out.append(reason)
    gradient = direction.get("gradient")
    if gradient:
        text_block, bottom = paragraph(MARGIN, bottom + 34, f"Gradient tła „{gradient['name']}”: {gradient['opis']}", 96, 20, 600)
        out.append(text_block)
        out.append(placed(direction, "light", MARGIN + 950, bottom - 4, 88))
        out.append(gradient_strip(direction["tile"]["fill"]["stops"], MARGIN, bottom + 8, 900))
        bottom += 125
        alternative = direction.get("gradientB")
        if alternative:
            text_block, bottom = paragraph(MARGIN, bottom + 14, f"Druga paleta „{alternative['name']}”: {alternative['opis']}", 96, 20, 600)
            out.append(text_block)
            out.append(placed(with_palette(direction, alternative), "light", MARGIN + 950, bottom - 4, 88))
            out.append(gradient_strip(alternative["stops"], MARGIN, bottom + 8, 900))
            bottom += 125
    px = 1060
    column_bottoms = []
    for offset, title, key, sign in ((0, "Zalety", "zalety", "+"), (480, "Ryzyka", "ryzyka", "–")):
        out.append(text(px + offset, 110, title, 20, 700))
        cursor = 138.0
        for item in direction.get(key, []):
            line, cursor = paragraph(px + offset, cursor, f"{sign} {item}", 40, 18, 400)
            out.append(line)
            cursor += 8
        column_bottoms.append(cursor)
    out.append(text(px, max(column_bottoms) + 26, "Ocena wg kryteriów zlecenia (faza marki)", 20, 700))
    out.append(rating_rows(direction, px, max(column_bottoms) + 58))

    top = max(640, bottom + 70)
    legibility_top = top + 290
    out.append(text(MARGIN, top - 14, "Znak: jasna powierzchnia, ciemna, jeden kolor czarny i biały", 22, 700))
    for i, (variant, surface) in enumerate((("light", "#FFFFFF"), ("dark", DARK), ("mono-black", "#FFFFFF"), ("mono-white", "#15171F"))):
        cx = MARGIN + i * 262
        out.append(card(cx, top, 238, 238, surface, radius=16))
        out.append(placed(direction, variant, cx + 39, top + 39, 160))
    lx = MARGIN + 4 * 262 + 20
    out.append(card(lx, top, 640, 110, "#FFFFFF", radius=16))
    out.append(placed_logo(direction, "light", lx + 32, top + 21, 68))
    out.append(card(lx, top + 128, 640, 110, DARK, DARK, 16))
    out.append(placed_logo(direction, "dark", lx + 32, top + 149, 68))

    out.append(legibility(direction, directory, MARGIN, legibility_top))
    mock_label = legibility_top + 376
    mock = mock_label + 24
    out.append(text(MARGIN, mock_label, "Zastosowania: ikona aplikacji, nagłówek webmaila, stopka wiadomości", 22, 700))
    out.append(phone_mockup(direction, MARGIN, mock))
    out.append(webmail_header(direction, 420, mock, "light"))
    out.append(webmail_header(direction, 420, mock + 90, "dark"))
    out.append(email_footer(direction, 1160, mock))
    out.append(text(1160, mock + 244, "Stopka: znak 52 px przy podpisie; w wiadomościach HTML jako PNG 1x i 2x.", 17, 400, MUTED))
    height = mock + 400
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" viewBox="0 0 {WIDTH} {height}">'
        f'<rect width="{WIDTH}" height="{height}" fill="{PAGE}"/>{"".join(part for part in out[1:] if part)}</svg>\n'
    )


def overview(directions: list[dict]) -> str:
    cell = 360
    height = 1210 if not any(d.get("gradientB") for d in directions) else 1330
    out = [f'<rect width="{WIDTH}" height="{height}" fill="{PAGE}"/>']
    out.append(text(MARGIN, 80, SET["title"], 40, 800))
    out.append(text(MARGIN, 118, "Plansza pierwszej rundy wyboru; kierunki odrzucone, wybrany jest „Wysyłka” w palecie „Głębia”. Poprzedni znak pokazano w ostatniej kolumnie dla porównania.", 20, 400, MUTED))
    shown = directions + [SET["current"] or mark.load("current")]
    for i, direction in enumerate(shown):
        x = MARGIN + i * 315
        out.append(text(x, 190, f"{i + 1}. {direction['name']}" if i < len(directions) else "Poprzedni znak", 22, 700))
        for j, (variant, surface) in enumerate((("light", "#FFFFFF"), ("dark", DARK), ("mono-black", "#FFFFFF"))):
            y = 214 + j * 190
            out.append(card(x, y, 290, 170, surface, radius=14))
            out.append(placed(direction, variant, x + 75, y + 15, 140))
        out.append(text(x, 800, "16 / 24 / 32 px", 16, 600, MUTED))
        for j, size in enumerate((16, 24, 32)):
            out.append(card(x + j * 96, 812, 88, 60, "#FFFFFF", radius=10))
            out.append(placed(direction, "light", x + j * 96 + (88 - size) / 2, 812 + (60 - size) / 2, size, small=size <= 24))
        out.append(app_icon(direction, x, 900, 120))
        out.append(placed_logo(direction, "light", x, 1050, 44))
        gradient = direction.get("gradient")
        label = f"gradient „{gradient['name']}”" if gradient else ("gradient Aurora (jak Danaco Nexus)" if direction.get("id") == "current" else "")
        if label:
            out.append(text(x, 1135, label, 16, 600, MUTED))
        alternative = direction.get("gradientB")
        if alternative:
            painted = with_palette(direction, alternative)
            out.append(app_icon(painted, x, 1160, 96))
            out.append(placed_logo(painted, "light", x + 108, 1193, 30))
            out.append(text(x, 1285, f"druga paleta „{alternative['name']}”", 16, 600, MUTED))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" viewBox="0 0 {WIDTH} {height}">{"".join(out)}</svg>\n'


def family(directions: list[dict]) -> str:
    """Two-sided test: parent, sibling and candidate in one row at 64, 32 and 16 px, in colour and in grey."""
    parent, sibling = mark.load("danaco-nexus"), mark.load("nexus-one")
    shift = 360 if SET.get("together") else 0
    height = 360 + 280 * len(directions) + shift
    out = [f'<rect width="{WIDTH}" height="{height}" fill="{PAGE}"/>']
    out.append(text(MARGIN, 80, "Test rodziny: Danaco Nexus, Nexus One i kandydat Nexus Mail", 40, 800))
    out.append(text(MARGIN, 118, "Pytania: czy kandydat należy do rodziny (kafel, linia, punkt, światło)? Czy da się go pomylić z rodzicem lub z Nexus One (kolor w szarości)?", 20, 400, MUTED))
    if shift:
        out.append(card(MARGIN, 150, WIDTH - 2 * MARGIN, 330, "#FFFFFF", radius=16))
        out.append(text(MARGIN + 24, 190, "Wszystkie razem: Danaco Nexus, Nexus One i kandydaci (ta sama linia, grubość, zakończenia, kafel)", 22, 700))
        for i, item in enumerate([parent, sibling] + directions):
            out.append(placed(item, "light", MARGIN + 40 + i * 305, 215, 220))
            out.append(text(MARGIN + 40 + i * 305, 458, ("Danaco Nexus", "Nexus One")[i] if i < 2 else directions[i - 2]["name"], 18, 600, MUTED))
    for i, candidate in enumerate(directions):
        y = 170 + shift + i * 280
        out.append(card(MARGIN, y, WIDTH - 2 * MARGIN, 250, "#FFFFFF", radius=16))
        out.append(text(MARGIN + 24, y + 38, f"{i + 1}. {candidate['name']}", 24, 700))
        x = MARGIN + 24
        for label, item in (("Danaco Nexus", parent), ("Nexus One", sibling), ("Nexus Mail", candidate)):
            out.append(text(x, y + 74, label, 16, 600, MUTED))
            out.append(placed(item, "light", x, y + 88, 110))
            out.append(placed(item, "light", x + 126, y + 118, 64))
            out.append(placed(item, "light", x + 206, y + 134, 32))
            out.append(placed(item, "light", x + 252, y + 142, 16, small=True))
            x += 330
        out.append(text(x + 10, y + 74, "W szarości (rodzic, One, kandydat)", 16, 600, MUTED))
        gx = x + 10
        for item in (parent, sibling, candidate):
            out.append(f'<g filter="url(#grey)">{placed(item, "light", gx, y + 100, 96)}</g>')
            gx += 112
    grey = '<defs><filter id="grey"><feColorMatrix type="saturate" values="0"/></filter></defs>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" viewBox="0 0 {WIDTH} {height}">{grey}{"".join(out)}</svg>\n'


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", type=Path)
    parser.add_argument("--only", nargs="*", default=None)
    parser.add_argument("--directions", type=Path, default=None, help="folder z definicjami kierunków zamiast directions/ (kandydaci rundy)")
    parser.add_argument("--title", default=None, help="tytuł przeglądu")
    parser.add_argument("--razem", action="store_true", help="dodaje do planszy rodziny wspólny rząd wzorców i kandydatów")
    parser.add_argument("--tag", default=None, help="nazwa rzeczy na planszach (domyślnie: kierunek znaku)")
    args = parser.parse_args()
    out_dir: Path = args.output
    SET["current"] = mark.load("current")
    if args.directions:
        mark.DIRECTIONS = args.directions.resolve()
    SET["together"] = args.razem
    if args.title:
        SET["title"] = args.title
    if args.tag:
        SET["tag"] = args.tag
    work = out_dir / ".robocze"
    work.mkdir(parents=True, exist_ok=True)
    ids = sorted((i for i in mark.list_directions() if i != "current"), key=lambda i: (ORDER.index(i) if i in ORDER else len(ORDER), i))
    if args.only:
        ids = [i for i in ids if i in args.only]
    directions = [mark.load(i) for i in ids]
    sheets = {}
    for number, direction in enumerate(directions, 1):
        folder = out_dir / f"{number}-{direction['id']}"
        folder.mkdir(exist_ok=True)
        sheets[folder / "plansza"] = board(direction, number, len(directions), work)
        files = {
            "znak-jasny": mark.mark_svg(direction, "light"),
            "znak-ciemny": mark.mark_svg(direction, "dark"),
            "znak-mono-czarny": mark.mark_svg(direction, "mono-black"),
            "znak-mono-bialy": mark.mark_svg(direction, "mono-white"),
            "logo-poziome-jasne": mark.logo_svg(direction, "light"),
            "logo-poziome-ciemne": mark.logo_svg(direction, "dark"),
            "logo-poziome-mono-czarne": mark.logo_svg(direction, "mono-black"),
            "logo-pionowe-jasne": mark.stacked_logo_svg(direction, "light"),
        }
        for name, svg in files.items():
            (folder / f"{name}.svg").write_text(svg, encoding="utf-8")
        (folder / "logo-mark.json").write_text(json.dumps(mark.logo_mark(direction), ensure_ascii=False) + "\n", encoding="utf-8")
    sheets[out_dir / "przeglad"] = overview(directions)
    sheets[out_dir / "rodzina"] = family(directions)
    for target, svg in sheets.items():
        source = work / f"{target.parent.name}-{target.name}.svg"
        source.write_text(svg, encoding="utf-8")
        subprocess.run(["rsvg-convert", "-o", str(target.with_suffix(".png")), str(source)], check=True)
        print(target.relative_to(out_dir))


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
