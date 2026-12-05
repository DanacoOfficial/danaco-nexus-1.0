#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/build-book.py
# Responsibility:   Implements build-book.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Builds the pages of the Nexus Mail brand book (PNG and one PDF) from the active, approved direction.

Usage: build-book.py OUTPUT_DIR [--direction ID]

Pages: cover, idea and family, construction grid, clear space and minimum sizes, colour versions, lockups,
misuse, interface colour and type. The text of the book itself is `dokumentacja/design-system/brand-book.md`;
the pages are its drawings. Needs `rsvg-convert` and `pdfunite`.
"""
import argparse
import base64
import copy
import importlib.util
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("directions_board", HERE / "build-directions.py")
board = importlib.util.module_from_spec(spec)
spec.loader.exec_module(board)
mark = board.mark

W, H = 2000, 1414
M = 96
TEAL = "#0B7378"
text, paragraph, card, placed, placed_logo = board.text, board.paragraph, board.card, board.placed, board.placed_logo
INK, MUTED, LINE, DARK, PAGE = board.INK, board.MUTED, board.LINE, board.DARK, board.PAGE
RED = "#C62828"


def frame(title: str, subtitle: str, number: int, body: str, dark: bool = False) -> str:
    fg, sub = ("#FFFFFF", "#9A9EA9") if dark else (INK, MUTED)
    background = DARK if dark else PAGE
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
        f'<rect width="{W}" height="{H}" fill="{background}"/>'
        + text(M, 78, "Nexus Mail · księga znaku", 20, 600, sub)
        + text(W - M, 78, f"{number}", 20, 600, sub, "end")
        + text(M, 160, title, 64, 800, fg)
        + (text(M, 204, subtitle, 24, 400, sub) if subtitle else "")
        + body
        + "</svg>\n"
    )


def data_svg(svg: str, x: float, y: float, width: float, height: float) -> str:
    encoded = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f'<image x="{x}" y="{y}" width="{width}" height="{height}" href="data:image/svg+xml;base64,{encoded}"/>'


def table(x: float, y: float, rows: list[tuple[str, str]], widths: tuple[int, int], size: int = 21, dark: bool = False) -> str:
    out = []
    fg, line = ("#FFFFFF", "#2A2C36") if dark else (INK, LINE)
    cursor = y
    for left, right in rows:
        lines = max(1, -(-len(right) // max(1, int(widths[1] / (size * 0.5)))))
        height = max(44, 14 + lines * size * 1.3)
        out.append(f'<line x1="{x}" y1="{cursor}" x2="{x + widths[0] + widths[1]}" y2="{cursor}" stroke="{line}"/>')
        out.append(text(x + 4, cursor + 30, left, size, 700, fg))
        out.append(paragraph(x + widths[0], cursor + 30, right, int(widths[1] / (size * 0.5)), size, 400, fg, 1.3)[0])
        cursor += height
    out.append(f'<line x1="{x}" y1="{cursor}" x2="{x + widths[0] + widths[1]}" y2="{cursor}" stroke="{line}"/>')
    return "".join(out)


# ---------------------------------------------------------------- pages
def cover(d: dict) -> str:
    body = placed(d, "dark", 160, 330, 640)
    body += text(900, 470, "Księga znaku", 112, 800, "#FFFFFF")
    body += text(900, 560, "Nexus Mail", 72, 400, "#9A9EA9")
    body += board.paragraph(900, 650, "Zasady użycia znaku Wysyłka w palecie Głębia: idea, rodzina Nexus, konstrukcja, pole ochronne, rozmiary, wersje barwne, zakazy i barwy interfejsu.", 58, 26, 400, "#C8CAD2")[0]
    body += text(900, 840, "Znak zatwierdził właściciel 12.10.2026.", 22, 600, "#9A9EA9")
    body += text(900, 876, "Danaco Holding Group Sp. z o.o.", 22, 400, "#9A9EA9")
    body += placed_logo(d, "dark", 900, 1000, 84)
    return frame("", "", 1, body, dark=True)


def family(d: dict) -> str:
    parent, sibling = mark.load("danaco-nexus"), mark.load("nexus-one")
    body = ""
    for i, (item, name, note) in enumerate(((parent, "Danaco Nexus", "n z jednego łuku; punkt w środku łuku"), (sibling, "Nexus One", "pierścień z przerwą; punkt w przerwie"), (d, "Nexus Mail", "m z dwóch łuków; punkt w miejscu stopy"))):
        x = M + i * 620
        body += card(x, 250, 560, 420, "#FFFFFF", radius=24)
        body += placed(item, "light", x + 150, 290, 260)
        body += text(x + 280, 610, name, 30, 700, INK, "middle")
        body += text(x + 280, 646, note, 20, 400, MUTED, "middle")
    body += text(M, 750, "Co jest wspólne (niezmienne)", 32, 700)
    common = [
        ("Kafel", "superelipsa n = 4,6, całe pole 84 × 84 j."),
        ("Linia", "jedna, o stałej grubości 12 j., zakończenia półkoliste r 6"),
        ("Łuk", "półokrąg; w Nexusie i Nexus One o osi R 19, w Nexus Mail o osi R 10"),
        ("Punkt", "koło r 6,5; jeden na znak; w Nexus Mail stoi na osi prawej nogi"),
        ("Gradient", "liniowy 135°, przystanki 0, 38, 72, 100%, blask 30% od lewego górnego rogu"),
        ("Pole ochronne", "1/4 boku kafla z każdej strony"),
    ]
    body += table(M, 770, common, (240, 700), 22)
    body += text(1160, 750, "Co się różni", 32, 700)
    body += table(1160, 770, [
        ("Gradient", "Aurora (Danaco Nexus), Laguna (Nexus One), Głębia (Nexus Mail): każdy znak ma własne barwy"),
        ("Forma", "n, o z satelitą, m z kropką: litera lub symbol, zawsze z jednej linii"),
        ("Idea", "Nexus Mail: wiadomość wychodzi z litery i jest w drodze"),
    ], (200, 540), 22)
    return frame("Idea i rodzina Nexus", "Małe m z dwóch łuków; prawa noga kończy się wcześniej, a na miejscu stopy stoi punkt: list wyszedł z litery.", 2, body)


def construction(d: dict) -> str:
    k, x0, y0 = 10.0, M, 250.0
    sq = mark.SQUIRCLE

    def px(x, y):
        return x0 + x * k, y0 + y * k

    out = [f'<path d="{sq}" transform="translate({x0} {y0}) scale({k})" fill="#FFFFFF" stroke="{LINE}" stroke-width="1"/>']
    for i in range(0, 85, 6):
        out.append(f'<line x1="{x0 + i * k}" y1="{y0}" x2="{x0 + i * k}" y2="{y0 + 84 * k}" stroke="#E3E5EC" stroke-width="1"/>')
        out.append(f'<line x1="{x0}" y1="{y0 + i * k}" x2="{x0 + 84 * k}" y2="{y0 + i * k}" stroke="#E3E5EC" stroke-width="1"/>')
    shift = -4
    stroke = f'M22 {64 + shift}V{38 + shift}A10 10 0 0 1 42 {38 + shift}V{64 + shift}M42 {38 + shift}A10 10 0 0 1 62 {38 + shift}V{48 + shift}'
    out.append(f'<g transform="translate({x0} {y0}) scale({k})"><path d="{stroke}" fill="none" stroke="{TEAL}" stroke-opacity="0.22" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>'
               f'<circle cx="62" cy="{60}" r="6.5" fill="{TEAL}" fill-opacity="0.22"/>'
               f'<path d="{stroke}" fill="none" stroke="{TEAL}" stroke-width="0.35" stroke-dasharray="1.2 0.8"/></g>')

    def label(x, y, content, anchor="middle"):
        return text(x, y, content, 22, 700, RED, anchor)

    def dim_h(xa, xb, y, content, offset=-14):
        ax, ay = px(xa, y)
        bx, _ = px(xb, y)
        return (f'<line x1="{ax}" y1="{ay}" x2="{bx}" y2="{ay}" stroke="{RED}" stroke-width="2"/>'
                f'<line x1="{ax}" y1="{ay - 8}" x2="{ax}" y2="{ay + 8}" stroke="{RED}" stroke-width="2"/><line x1="{bx}" y1="{ay - 8}" x2="{bx}" y2="{ay + 8}" stroke="{RED}" stroke-width="2"/>'
                + label((ax + bx) / 2, ay + offset, content))

    def dim_v(x, ya, yb, content):
        ax, ay = px(x, ya)
        _, by = px(x, yb)
        return (f'<line x1="{ax}" y1="{ay}" x2="{ax}" y2="{by}" stroke="{RED}" stroke-width="2"/>'
                f'<line x1="{ax - 8}" y1="{ay}" x2="{ax + 8}" y2="{ay}" stroke="{RED}" stroke-width="2"/><line x1="{ax - 8}" y1="{by}" x2="{ax + 8}" y2="{by}" stroke="{RED}" stroke-width="2"/>'
                + label(ax + 12, (ay + by) / 2 + 8, content, "start"))

    out.append(dim_h(16, 68, 14, "52"))
    out.append(dim_h(16, 28, 50, "12", -12))
    out.append(dim_h(28, 36, 44, "8", -14))
    out.append(dim_h(22, 42, 70, "20", 30))
    out.append(dim_h(42, 62, 70, "20", 30))
    out.append(dim_v(73, 22 + shift - 6 + 4, 70 + shift + 0.5, "48,5"))
    out.append(dim_v(66.5, 44 + shift + 6, 60 + shift - 6.5 + 4, "3,5"))
    # R 10 and r 6 and r 6,5
    cx, cy = px(32, 34)
    out.append(f'<line x1="{cx}" y1="{cy}" x2="{cx - 10 * k * 0.7071}" y2="{cy - 10 * k * 0.7071}" stroke="{RED}" stroke-width="2"/>' + label(cx - 70, cy - 90, "R 10", "end"))
    capx, capy = px(22, 60)
    out.append(f'<circle cx="{capx}" cy="{capy}" r="{6 * k}" fill="none" stroke="{RED}" stroke-width="2" stroke-dasharray="6 5"/>' + label(capx - 6 * k - 12, capy + 8, "r 6", "end"))
    dx, dy = px(62, 60)
    out.append(f'<circle cx="{dx}" cy="{dy}" r="{6.5 * k}" fill="none" stroke="{RED}" stroke-width="2" stroke-dasharray="6 5"/>' + label(dx + 6.5 * k + 14, dy + 8, "r 6,5", "start"))
    out.append(text(x0, y0 + 84 * k + 44, "Pole 84 × 84 j. (jednostki siatki, 1 j. = 1 px przy znaku 84 px). Czerwone wymiary w jednostkach.", 20, 400, MUTED))
    tx = 1000
    rows = [
        ("Siatka", "84 × 84 j., kafel na całe pole; linie pomocnicze co 6 j."),
        ("Linia", "stała grubość 12 j.; zakończenia półkoliste r 6; bez cieni i obrysów"),
        ("Osie nóg", "x = 22, 42 i 62 (odstęp 20 j.); lewa i środkowa noga od y = 60 do łuku"),
        ("Łuki", "dwa półokręgi o osi R 10 (promień zewnętrzny 16, wewnętrzny 4) o środkach (32; 34) i (52; 34)"),
        ("Światła", "między nogami po 8 j. (od 28 do 36 i od 48 do 56)"),
        ("Prawa noga", "skrócona: kończy się na y = 44 (środek zakończenia), a jej stopą jest punkt"),
        ("Punkt", "koło r 6,5 o środku (62; 60), na osi prawej nogi; 3,5 j. od zakończenia nogi (jak w Nexus One)"),
        ("Rozmiar znaku", "52 × 48,5 j. (62% szerokości kafla), wyśrodkowany w kaflu"),
        ("Rysunek 16 px", "ten sam rysunek, skalowany; osobnego rysunku dla małych rozmiarów nie ma"),
    ]
    out.append(table(tx, 250, rows, (210, 690), 22))
    return frame("Konstrukcja i siatka", "Jedna linia o grubości 12 j., dwa łuki, trzy nogi i punkt. Wszystkie wymiary wynikają z siatki 84 × 84 j.", 3, "".join(out))


def clear_space(d: dict) -> str:
    s = 3.0
    lw, lh = 432 * s, 84 * s
    x, y = M + 63, 300
    field = lh / 4
    out = [f'<rect x="{x - field}" y="{y - field}" width="{lw + 2 * field}" height="{lh + 2 * field}" fill="none" stroke="{TEAL}" stroke-dasharray="10 8" stroke-width="2"/>']
    out.append(f'<rect x="{x - field}" y="{y - field}" width="{field}" height="{field}" fill="{TEAL}" fill-opacity="0.16"/>')
    out.append(f'<rect x="{x + lw}" y="{y + lh}" width="{field}" height="{field}" fill="{TEAL}" fill-opacity="0.16"/>')
    out.append(text(x - field / 2, y - field / 2 + 8, "x", 24, 700, TEAL, "middle"))
    out.append(text(x + lw + field / 2, y + lh + field / 2 + 8, "x", 24, 700, TEAL, "middle"))
    out.append(placed_logo(d, "light", x, y, lh))
    out.append(text(M, y + lh + field + 56, "x = 1/4 boku kafla (21 j. przy kaflu 84 j.). W polu ochronnym nie ma tekstu, krawędzi ekranu ani innych znaków.", 22, 400, MUTED))
    top = 780
    out.append(text(M, top, "Rozmiary minimalne i rzeczywiste", 32, 700))
    xs = M
    for size in (128, 64, 48, 32, 24, 16):
        out.append(card(xs, top + 30, size + 40, size + 40, "#FFFFFF", radius=12))
        out.append(placed(d, "light", xs + 20, top + 50, size, small=size <= 24))
        out.append(text(xs + (size + 40) / 2, top + size + 100, f"{size} px", 18, 600, MUTED, "middle"))
        xs += size + 60
    out.append(text(M, top + 330, "Logo poziome 20 px wysokości:", 18, 400, MUTED))
    out.append(placed_logo(d, "light", M + 260, top + 312, 20))
    rows = [
        ("Znak, ekran", "najmniej 24 px; 16 px tylko jako favicon (znak czytelny z ubytkami)"),
        ("Logo poziome, ekran", "najmniej 20 px wysokości (około 103 px szerokości); niżej sam znak"),
        ("Logo pionowe, ekran", "najmniej 64 px wysokości"),
        ("Znak, druk", "najmniej 6 mm"),
        ("Logo poziome, druk", "najmniej 25 mm szerokości"),
        ("Logo pionowe, druk", "najmniej 18 mm szerokości"),
    ]
    out.append(table(1060, top, rows, (290, 560), 21))
    return frame("Pole ochronne i rozmiary minimalne", "Wolne pole wokół znaku i logo równa się jednej czwartej boku kafla.", 4, "".join(out))


def versions(d: dict) -> str:
    out = []
    surfaces = (("Jasny", "light", "#FFFFFF"), ("Ciemny", "dark", DARK), ("Jednobarwny czarny", "mono-black", "#FFFFFF"), ("Jednobarwny biały", "mono-white", "#15171F"))
    for i, (name, variant, surface) in enumerate(surfaces):
        x = M + i * 450
        out.append(card(x, 250, 410, 410, surface, radius=22))
        out.append(placed(d, variant, x + 85, 335, 240))
        out.append(text(x + 205, 700, name, 26, 700, INK, "middle"))
    out.append(text(M, 800, "Gradient Głębia", 32, 700))
    out.append(board.gradient_strip(d["gradient"]["stops"], M, 830, 1000))
    out.append(paragraph(M, 960, "Jedna barwa przechodząca z turkusu w ciemną morską zieleń; 135°, przystanki 0, 38, 72 i 100%. Biel znaku ma na każdym przystanku co najmniej 4,0:1 (WCAG 1.4.11 wymaga 3:1).", 95, 21, 400, MUTED)[0])
    out.append(text(1300, 800, "Znak na innych tłach", 32, 700))
    surfaces2 = ("#FFFFFF", "#F2F3F8", "#0D0F17", "#0B7378", "#E86A1C", "#F2528F")
    for i, surface in enumerate(surfaces2):
        cx = 1300 + (i % 3) * 200
        cy = 830 + (i // 3) * 190
        out.append(card(cx, cy, 176, 176, surface, radius=16))
        out.append(placed(d, "dark" if surface in ("#0D0F17", "#0B7378") else "light", cx + 36, cy + 36, 104))
    out.append(paragraph(1300, 1230, "Znak kolorowy nie leży na tle w barwie własnego gradientu: wtedy stosuje się wersję jednobarwną.", 52, 19, 400, MUTED)[0])
    rows = [("Wersja kolorowa", "kafel w gradiencie Głębia, znak biały; jasna i ciemna różnią się tylko napisem"), ("Wersja jednobarwna", "kafel pełny (czarny albo biały), znak wycięty z kafla; punkt oddzielony od nogi przerwą")]
    out.append(table(M, 1060, rows, (260, 740), 21))
    return frame("Wersje barwne", "Cztery wersje: kolorowa jasna i ciemna oraz jednobarwna czarna i biała.", 5, "".join(out))


def lockups(d: dict) -> str:
    out = []
    out.append(card(M, 250, 1060, 190, "#FFFFFF", radius=20))
    out.append(placed_logo(d, "light", M + 60, 295, 100))
    out.append(card(M, 470, 1060, 190, DARK, DARK, 20))
    out.append(placed_logo(d, "dark", M + 60, 515, 100))
    out.append(card(M, 690, 1060, 190, "#FFFFFF", radius=20))
    out.append(placed_logo(d, "mono-black", M + 60, 735, 100))
    out.append(text(M, 930, "Logo poziome: jasne, ciemne i jednobarwne (czarne albo białe).", 21, 400, MUTED))
    vertical = mark.stacked_logo_svg(d, "light", "kv")
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', vertical).group(1).split()]
    height = 270
    width = height * vb[2] / vb[3]
    out.append(card(1240, 250, 660, 520, "#FFFFFF", radius=20))
    out.append(data_svg(vertical, 1240 + (660 - width) / 2, 380, width, height))
    out.append(text(1240, 800, "Logo pionowe: znak nad napisem.", 21, 400, MUTED))
    rows = [
        ("Napis", "„nexus mail”: małe litery, jedna spacja; krzywe, nie tekst"),
        ("Krój", "Figtree; nexus Bold 700, mail Medium 500"),
        ("Barwy napisu", "jasne tło: nexus #1D1B22, mail #787B87; ciemne tło: nexus #F9FAFE, mail #9A9EA9"),
        ("Odstęp od kafla", "22 j. (przy kaflu 84 j.); wysokość x napisu 36 j."),
        ("Kolejność", "znak, napis; nie zamienia się wag ani barw części napisu"),
    ]
    out.append(table(M, 980, rows, (260, 1500), 21))
    return frame("Logo i napis", "Znak i napis „nexus mail” w układzie poziomym i pionowym.", 6, "".join(out))


def misuse(d: dict) -> str:
    aurora = mark.load("danaco-nexus")["tile"]["fill"]["stops"]
    wrong = copy.deepcopy(d)
    wrong["tile"]["fill"]["stops"] = aurora
    nodot = copy.deepcopy(d)
    nodot["glyph"] = [d["glyph"][0]]
    cells = []

    def mk(draw, caption):
        cells.append((draw, caption))

    mk(lambda x, y: f'<g transform="translate({x + 20} {y + 90}) scale(1.35 0.7)">{placed(d, "light", 0, 0, 160)}</g>', "Nie rozciągać i nie ściskać")
    mk(lambda x, y: f'<g transform="rotate(18 {x + 100} {y + 100})">{placed(d, "light", x + 20, y + 20, 160)}</g>', "Nie obracać")
    mk(lambda x, y: placed(wrong, "light", x + 20, y + 20, 160), "Nie zmieniać gradientu")
    mk(lambda x, y: placed(nodot, "light", x + 20, y + 20, 160), "Nie usuwać punktu")
    mk(lambda x, y: '<defs><filter id="cien" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="8" dy="10" stdDeviation="5" flood-color="#000" flood-opacity="0.55"/></filter></defs>' + f'<g filter="url(#cien)">{placed(d, "light", x + 20, y + 20, 150)}</g>', "Nie dodawać cieni, obrysów i poświat")
    mk(lambda x, y: f'<rect x="{x}" y="{y}" width="200" height="200" fill="#0B7378"/>' + placed(d, "light", x + 20, y + 20, 160), "Nie kłaść na tle w barwie znaku")
    mk(lambda x, y: ''.join(f'<rect x="{x + i * 25}" y="{y}" width="25" height="200" fill="{c}"/>' for i, c in enumerate(("#E86A1C", "#F2528F", "#3BA7FF", "#7B5CFF", "#16DDAB", "#FFC53D", "#C2185B", "#08475C"))) + placed(d, "light", x + 20, y + 20, 160), "Nie kłaść na zdjęciu lub wzorze")
    mk(lambda x, y: placed(d, "light", x + 6, y + 60, 84) + f'<text x="{x + 104}" y="{y + 128}" font-family="Georgia, serif" font-style="italic" font-size="52" fill="#1D1B22">Nexus Mail</text>', "Nie zmieniać napisu i kroju")
    out = []
    for i, (draw, caption) in enumerate(cells):
        x = M + (i % 4) * 450
        y = 260 + (i // 4) * 480
        out.append(card(x, y, 410, 410, "#FFFFFF", radius=20))
        out.append(f'<g>{draw(x + 105, y + 40)}</g>' if i not in (7,) else draw(x + 20, y + 30))
        out.append(f'<line x1="{x + 30}" y1="{y + 30}" x2="{x + 380}" y2="{y + 270}" stroke="{RED}" stroke-width="5" stroke-opacity="0.9"/><line x1="{x + 380}" y1="{y + 30}" x2="{x + 30}" y2="{y + 270}" stroke="{RED}" stroke-width="5" stroke-opacity="0.9"/>')
        out.append(text(x + 205, y + 340, caption, 21, 700, INK, "middle"))
    out.append(text(M, 1260, "Ponadto: nie łączyć z innym znakiem ani napisem w polu ochronnym, nie przenosić znaku Danaco Nexus ani Nexus One na Nexus Mail i odwrotnie, nie używać znaku mniejszego niż minimum.", 21, 400, MUTED))
    return frame("Zakazane użycia", "Osiem najczęstszych błędów.", 7, "".join(out))


def interface(d: dict) -> str:
    out = [text(M, 260, "Barwa akcentu interfejsu (skala teal z gradientu Głębia)", 32, 700)]
    scale = [("50", "#E6F5F4"), ("100", "#CDEBEA"), ("200", "#A5DAD8"), ("300", "#6EC4C2"), ("400", "#2FB0AB"), ("500", "#0F8F8A"), ("600", "#0B7378"), ("700", "#095B69"), ("800", "#08475C"), ("900", "#0A2F38")]
    for i, (step, color) in enumerate(scale):
        x = M + i * 178
        fg = "#FFFFFF" if board.white_contrast(color) >= 4.5 else INK
        out.append(f'<rect x="{x}" y="290" width="164" height="150" rx="14" fill="{color}"/>')
        out.append(text(x + 14, 330, step, 24, 800, fg))
        out.append(text(x + 14, 420, color, 18, 600, fg))
    out.append(text(M, 500, "Akcent: jasny motyw 600, ciemne motywy 400; tekst akcentu: jasny 600, ciemne 300 lub 200. Gradient Głębia jest barwą znaku, nie interfejsu.", 21, 400, MUTED))
    rows = [
        ("Light", "tło #F9FAFE, panel #FFFFFF, tekst #191B25, akcent #0B7378 (biel na akcencie 5,6:1)"),
        ("Dark", "tło #0D0F17, panel #191B25, tekst #F9FAFE, akcent #2FB0AB (ciemny napis na akcencie 7,2:1)"),
        ("AMOLED", "tło #000000, panel #000000, tekst #F9FAFE, akcent #2FB0AB (7,9:1)"),
        ("Midnight", "tło #0B1230, panel #111A40, tekst #E8ECFF, akcent #2FB0AB (6,9:1)"),
    ]
    out.append(table(M, 540, rows, (200, 1300), 22))
    out.append(text(M, 800, "Barwy stanów (bez zmian)", 32, 700))
    for i, (name, color, text_color) in enumerate((("Błąd", "#B3261E", "#FFFFFF"), ("Sukces", "#1B6E3E", "#FFFFFF"), ("Ostrzeżenie", "#8A4F00", "#FFFFFF"))):
        x = M + i * 270
        out.append(f'<rect x="{x}" y="830" width="250" height="90" rx="14" fill="{color}"/>')
        out.append(text(x + 18, 884, f"{name} {color}", 20, 700, text_color))
    out.append(text(M, 990, "Typografia", 32, 700))
    out.append(text(M, 1060, "Figtree: nagłówki i napis znaku", 54, 800, INK))
    out.append(text(M, 1112, "Figtree 400, 500, 600 i 700; zapas Inter i system-ui; kod Cascadia Code.", 24, 400, MUTED))
    out.append(text(M, 1160, "Nexus Mail przeniósł wiadomości na Twój własny serwer.", 30, 500, INK))
    out.append(text(M, 1210, "Kontrast każdej roli tekstu w czterech motywach policzono według WCAG 2.2 AA (tekst 4,5:1, elementy 3:1).", 21, 400, MUTED))
    return frame("Barwy i typografia interfejsu", "Akcent interfejsu wynika z gradientu znaku, ale nie jest gradientem.", 8, "".join(out))


PAGES = (("01-okladka", cover), ("02-idea-i-rodzina", family), ("03-konstrukcja", construction), ("04-pole-ochronne", clear_space), ("05-wersje-barwne", versions), ("06-logo", lockups), ("07-zakazy", misuse), ("08-barwy-i-typografia", interface))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", type=Path)
    parser.add_argument("--direction", default=None)
    args = parser.parse_args()
    d = mark.load(args.direction or mark.active_direction())
    out = args.output
    out.mkdir(parents=True, exist_ok=True)
    work = out / ".robocze"
    work.mkdir(exist_ok=True)
    pdfs = []
    for name, builder in PAGES:
        svg = builder(d)
        source = work / f"{name}.svg"
        source.write_text(svg, encoding="utf-8")
        subprocess.run(["rsvg-convert", "-o", str(out / f"{name}.png"), str(source)], check=True)
        pdf = work / f"{name}.pdf"
        subprocess.run(["rsvg-convert", "-f", "pdf", "-o", str(pdf), str(source)], check=True)
        pdfs.append(str(pdf))
        print(name)
    subprocess.run(["pdfunite", *pdfs, str(out / "brand-book.pdf")], check=True)


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
