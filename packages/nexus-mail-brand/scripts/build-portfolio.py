#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           packages/nexus-mail-brand/scripts/build-portfolio.py
# Responsibility:   Implements build-portfolio.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Builds the presentation boards (portfolio) of the approved Nexus Mail mark: mock-ups of the mark in use.

Usage: build-portfolio.py OUTPUT_DIR [--direction ID]

Boards: overview, icon on a desktop and a phone, sign-in screens, an e-mail in the webmail, the product page,
the app stores, stationery. All screens are drawings with sample content, not screenshots of the applications.
Needs `rsvg-convert`.
"""
import argparse
import importlib.util
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("directions_board", HERE / "build-directions.py")
board = importlib.util.module_from_spec(spec)
spec.loader.exec_module(board)
mark = board.mark

W, H = 2000, 1250
text, paragraph, placed, placed_logo, app_icon = board.text, board.paragraph, board.placed, board.placed_logo, board.app_icon
INK, MUTED, LINE, DARK = board.INK, board.MUTED, board.LINE, board.DARK
TEAL = "#0B7378"
SLOGAN = "Poczta z Twojej przestrzeni Nexus"
COUNTER = iter(range(1, 10_000))


def uid() -> str:
    return f"p{next(COUNTER)}"


def rect(x, y, w, h, r=0, fill="#fff", stroke=None, extra=""):
    s = f' stroke="{stroke}"' if stroke else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s} {extra}/>'


def gradient_def(name, stops, x2="1", y2="1"):
    steps = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<defs><linearGradient id="{name}" x1="0" y1="0" x2="{x2}" y2="{y2}">{steps}</linearGradient></defs>'


def page(body: str, background: str = "#EEF1F5") -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{background}"/>{body}</svg>\n'


def caption(title: str, note: str, dark: bool = False) -> str:
    fg, sub = ("#FFFFFF", "#B8BCC6") if dark else (INK, MUTED)
    return text(80, 96, "Nexus Mail · portfolio", 20, 600, sub) + text(80, 160, title, 60, 800, fg) + text(80, 202, note, 22, 400, sub)


def browser(x, y, w, h, url, content, dark=False):
    bar = "#1D2030" if dark else "#E6E9F0"
    body = "#12141D" if dark else "#FFFFFF"
    out = [rect(x, y, w, h, 18, body, "#C9CDD8")]
    out.append(f'<path d="M{x} {y + 18}a18 18 0 0 1 18 -18h{w - 36}a18 18 0 0 1 18 18v{44 - 18}h-{w}z" fill="{bar}"/>')
    for i, c in enumerate(("#FF5F57", "#FEBC2E", "#28C840")):
        out.append(f'<circle cx="{x + 28 + i * 26}" cy="{y + 22}" r="8" fill="{c}"/>')
    out.append(rect(x + 150, y + 8, w - 300, 28, 14, "#FFFFFF" if not dark else "#2A2D3B"))
    out.append(text(x + w / 2, y + 28, url, 15, 500, MUTED, "middle"))
    out.append(f'<svg x="{x}" y="{y + 44}" width="{w}" height="{h - 44}" viewBox="0 0 {w} {h - 44}" overflow="hidden">{content}</svg>')
    return "".join(out)


def phone(x, y, w, h, content, body="#101219"):
    out = [rect(x, y, w, h, 56, body)]
    out.append(f'<svg x="{x + 12}" y="{y + 12}" width="{w - 24}" height="{h - 24}" viewBox="0 0 {w - 24} {h - 24}" overflow="hidden"><clipPath id="c{uid()}"/>{content}</svg>')
    out.append(rect(x + w / 2 - 46, y + 24, 92, 24, 12, "#000"))
    return "".join(out)


def button(x, y, w, h, label, fill=TEAL, fg="#FFFFFF", size=18):
    return rect(x, y, w, h, h / 2.6, fill) + text(x + w / 2, y + h / 2 + size * 0.35, label, size, 700, fg, "middle")


def field(x, y, w, label, value=""):
    out = [text(x, y, label, 15, 600, "#4A4D59"), rect(x, y + 10, w, 46, 10, "#FFFFFF", "#C9CDD8")]
    if value:
        out.append(text(x + 16, y + 40, value, 17, 400, INK))
    return "".join(out)


# ------------------------------------------------------------------ boards
def overview(d):
    out = [gradient_def("bg", d["gradient"]["stops"]), rect(0, 0, W, H, 0, "url(#bg)")]
    out.append(placed(d, "dark", 150, 280, 560))
    out.append(text(820, 400, "Nexus Mail", 120, 800, "#FFFFFF"))
    out.append(text(820, 480, SLOGAN, 38, 400, "#D6F0EE"))
    out.append(placed_logo(d, "dark", 820, 600, 100))
    x = 820
    for i, color in enumerate(d["gradient"]["stops"]):
        out.append(rect(x + i * 230, 800, 210, 150, 22, color[1]))
        out.append(text(x + i * 230 + 18, 930, color[1], 22, 700, "#FFFFFF"))
    out.append(text(820, 1010, "Gradient Głębia · Figtree · znak Wysyłka", 26, 500, "#D6F0EE"))
    out.append(text(80, 1180, "Portfolio identyfikacji: pulpit i telefon, logowanie, e-mail, strona produktu, sklepy, materiały firmowe.", 22, 400, "#D6F0EE"))
    return page("".join(out), TEAL)


def icon_on_devices(d):
    out = [caption("Ikona na pulpicie i telefonie", "Ikona aplikacji na dokującym pasku komputera i na ekranie głównym telefonu.")]
    out.append(gradient_def("wall", [(0, "#16324A"), (1, "#3B1D5A")]))
    out.append(rect(80, 260, 1180, 740, 26, "#0B0D12"))
    out.append(rect(100, 280, 1140, 700, 14, "url(#wall)"))
    out.append(rect(100, 280, 1140, 30, 14, "#000000", None, 'fill-opacity="0.35"'))
    out.append(text(124, 301, "Nexus Mail   Plik   Edycja   Widok", 16, 600, "#FFFFFF"))
    out.append(text(1216, 301, "wt. 14:32", 16, 600, "#FFFFFF", "end"))
    out.append(rect(340, 878, 660, 84, 26, "#FFFFFF", None, 'fill-opacity="0.22"'))
    tints = ["#4F7CFF", "#FF6B6B", "#F5C542", None, "#7BD88F", "#9B7BFF"]
    for i, t in enumerate(tints):
        ix = 366 + i * 104
        if t is None:
            out.append(app_icon(d, ix, 890, 64))
            out.append('<circle cx="%d" cy="%d" r="5" fill="#FFFFFF"/>' % (ix + 32, 960))
        else:
            out.append(rect(ix, 890, 64, 64, 15, t))
    out.append(rect(520, 380, 420, 270, 16, "#F9FAFE"))
    out.append(placed_logo(d, "light", 548, 400, 40))
    out.append(text(548, 490, "Skrzynka odbiorcza", 22, 700, INK))
    for i in range(3):
        out.append(rect(548, 515 + i * 44, 364 - i * 40, 12, 6, "#DCDFE8"))
        out.append(rect(548, 535 + i * 44, 280 - i * 30, 9, 4.5, "#EBEDF3"))
    # phone
    content = [gradient_def("pw", [(0, "#1E3A5F"), (1, "#4A2370")]), rect(0, 0, 336, 716, 44, "url(#pw)")]
    content.append(text(168, 78, "9:41", 22, 700, "#FFFFFF", "middle"))
    names = ["Zdjęcia", "Kalendarz", "Notatki", "Mail", "Mapy", "Muzyka", "Zegar", "Pogoda", "Pliki", "Aparat", "Kontakty", "Ustawienia"]
    tint = ["#F2528F", "#FF6B6B", "#F5C542", None, "#4FB0FF", "#7B5CFF", "#3D3D5C", "#46A6D8", "#4F7CFF", "#555A66", "#7BD88F", "#8A8E99"]
    for i, name in enumerate(names):
        cx, cy = 30 + (i % 4) * 76, 130 + (i // 4) * 120
        if tint[i] is None:
            content.append(app_icon(d, cx, cy, 62))
            content.append(f'<circle cx="{cx + 58}" cy="{cy + 4}" r="14" fill="#E5352B"/>' + text(cx + 58, cy + 10, "3", 17, 700, "#FFFFFF", "middle"))
        else:
            content.append(rect(cx, cy, 62, 62, 15, tint[i]))
        content.append(text(cx + 31, cy + 84, name, 13, 500, "#FFFFFF", "middle"))
    content.append(rect(24, 600, 288, 86, 28, "#FFFFFF", None, 'fill-opacity="0.2"'))
    for i in range(4):
        content.append(rect(44 + i * 70, 616, 54, 54, 13, ("#5AD8A6", "#F5C542", "#4FB0FF", "#B8BCC6")[i]))
    out.append(phone(1400, 230, 360, 780, "".join(content)))
    out.append(text(80, 1070, "Ikona: gradient Głębia z białym znakiem na całej powierzchni; kształt maski nadaje system.", 20, 400, MUTED))
    return page("".join(out))


def sign_in(d):
    out = [caption("Ekran logowania", "Account Center w przeglądarce i logowanie w aplikacji mobilnej.")]
    inner = [rect(0, 0, 1180, 716, 0, "#F9FAFE")]
    inner.append(gradient_def("lg", d["gradient"]["stops"]))
    inner.append(rect(0, 0, 520, 716, 0, "url(#lg)"))
    inner.append(placed(d, "dark", 190, 190, 140))
    inner.append(text(260, 410, "Poczta z Twojej przestrzeni Nexus", 28, 700, "#FFFFFF", "middle"))
    inner.append(paragraph(70, 454, "Wiadomości, kalendarz, kontakty i asystent Nexusa na Twoim serwerze.", 38, 20, 400, "#D6F0EE")[0])
    inner.append(rect(660, 130, 440, 460, 20, "#FFFFFF", "#D8DBE5"))
    inner.append(placed_logo(d, "light", 690, 160, 44))
    inner.append(text(690, 270, "Zaloguj się do konta", 30, 800, INK))
    inner.append(field(690, 320, 380, "Adres e-mail", "anna@firma.pl"))
    inner.append(field(690, 410, 380, "Hasło", "••••••••••"))
    inner.append(button(690, 500, 380, 52, "Zaloguj się"))
    out.append(browser(80, 250, 1180, 760, "poczta.firma.pl/ustawienia", "".join(inner)))
    content = [rect(0, 0, 336, 716, 44, "#FFFFFF")]
    content.append(data_logo(d, 168, 120))
    content.append(text(168, 330, "Zaloguj się", 30, 800, INK, "middle"))
    content.append(field(30, 380, 276, "Adres e-mail", "anna@firma.pl"))
    content.append(field(30, 470, 276, "Hasło", "••••••••••"))
    content.append(button(30, 570, 276, 54, "Zaloguj się"))
    out.append(phone(1400, 230, 360, 780, "".join(content)))
    return page("".join(out))


def data_logo(d, cx, y):
    import base64

    svg = mark.stacked_logo_svg(d, "light", uid())
    encoded = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    width = 230
    return f'<image x="{cx - width / 2}" y="{y}" width="{width}" height="{width * 184 / 360}" href="data:image/svg+xml;base64,{encoded}"/>'


def email_board(d):
    out = [caption("Wiadomość w poczcie", "Webmail: lista, czytnik i stopka z podpisem. Treść jest przykładowa.")]
    c = [rect(0, 0, 1720, 756, 0, "#FFFFFF")]
    c.append(rect(0, 0, 250, 756, 0, "#F2F3F8"))
    c.append(placed_logo(d, "light", 22, 22, 40))
    c.append(rect(22, 96, 206, 42, 21, TEAL))
    c.append(text(125, 124, "Nowa wiadomość", 17, 700, "#FFFFFF", "middle"))
    for i, (name, count) in enumerate((("Odebrane", "12"), ("Wysłane", ""), ("Szkice", "2"), ("Archiwum", ""), ("Kosz", ""))):
        y = 170 + i * 46
        if i == 0:
            c.append(rect(14, y - 4, 222, 40, 10, "#E1F1F0"))
        c.append(text(34, y + 22, name, 18, 600 if i == 0 else 500, TEAL if i == 0 else "#4A4D59"))
        c.append(text(216, y + 22, count, 16, 700, TEAL, "end"))
    c.append(rect(250, 0, 480, 756, 0, "#FFFFFF", "#E3E5EC"))
    mails = (("Zespół Nexus Mail", "Witamy w Nexus Mail", "Twoja skrzynka jest gotowa i działa na Twoim serwerze.", True), ("Anna Kowalska", "Harmonogram projektu", "W załączeniu aktualna wersja.", False), ("Bank", "Wyciąg za wrzesień", "Dokument jest dostępny w załączniku.", False), ("Piotr Nowak", "Spotkanie w czwartek", "Czy godzina 10:00 będzie dobra?", False), ("Biuro", "Faktura 2026/10/04", "Prosimy o potwierdzenie odbioru.", False))
    for i, (who, subject, preview, selected) in enumerate(mails):
        y = 16 + i * 104
        if selected:
            c.append(rect(262, y - 8, 456, 98, 12, "#E1F1F0"))
        c.append(f'<circle cx="300" cy="{y + 30}" r="22" fill="{("#0B7378", "#095B69", "#8A4F00", "#1B6E3E", "#08475C")[i]}"/>' + text(300, y + 37, who[0], 20, 700, "#FFFFFF", "middle"))
        c.append(text(342, y + 24, who, 18, 700, INK))
        c.append(text(342, y + 50, subject, 17, 600, "#333640"))
        c.append(text(342, y + 74, preview, 15, 400, MUTED))
    c.append(text(730 + 40, 56, "Witamy w Nexus Mail", 34, 800, INK))
    c.append(f'<circle cx="{770 + 20}" cy="{120}" r="24" fill="{TEAL}"/>' + text(790, 128, "Z", 22, 700, "#FFFFFF", "middle"))
    c.append(text(830, 112, "Zespół Nexus Mail", 20, 700, INK))
    c.append(text(830, 138, "do: anna@firma.pl · dziś, 09:12", 16, 400, MUTED))
    body = ("Dzień dobry,", "Twoja skrzynka Nexus Mail jest gotowa. Wiadomości, kalendarz, kontakty i notatki są w jednym miejscu, a asystent Nexusa widzi tylko Twoje wiadomości.", "Pozdrawiamy")
    cursor = 220
    for i, para in enumerate(body):
        block, cursor = paragraph(770, cursor, para, 74, 20, 400, INK, 1.5)
        c.append(block)
        cursor += 18
    c.append(f'<line x1="770" y1="{cursor + 14}" x2="1660" y2="{cursor + 14}" stroke="{LINE}"/>')
    c.append(placed(d, "light", 770, cursor + 36, 64))
    c.append(text(854, cursor + 62, "Zespół Nexus Mail", 22, 700, INK))
    c.append(text(854, cursor + 90, "Poczta z Twojej przestrzeni Nexus", 17, 400, MUTED))
    c.append(text(854, cursor + 114, "Wysłano z Nexus Mail", 15, 400, MUTED))
    out.append(browser(80, 250, 1840, 800, "poczta.firma.pl", f'<g transform="translate(60 0)">{"".join(c)}</g>'.replace('translate(60 0)', 'translate(0 0)')))
    return page("".join(out))


def product_page(d):
    out = [caption("Strona produktu", "Strona główna Nexus Mail: nagłówek z logo, hasło i podgląd poczty.")]
    c = [rect(0, 0, 1840, 800, 0, "#F9FAFE")]
    c.append(placed_logo(d, "light", 70, 24, 44))
    for i, item in enumerate(("Funkcje", "Bezpieczeństwo", "Cennik", "Pomoc")):
        c.append(text(760 + i * 170, 58, item, 19, 600, "#4A4D59"))
    c.append(button(1600, 22, 170, 46, "Zaloguj się", "#FFFFFF", TEAL, 17).replace('fill="#FFFFFF"', 'fill="#FFFFFF" stroke="%s"' % TEAL, 1))
    c.append(text(70, 250, "Poczta na", 88, 800, INK))
    c.append(text(70, 350, "Twoim serwerze.", 88, 800, TEAL))
    c.append(paragraph(70, 420, "Wiadomości, kalendarz, kontakty i asystent Nexusa w jednym miejscu: w Twojej własnej przestrzeni Nexus.", 52, 26, 400, "#4A4D59", 1.5)[0])
    c.append(button(70, 560, 260, 62, "Załóż konto", TEAL, "#FFFFFF", 22))
    c.append(button(350, 560, 260, 62, "Zobacz, jak działa", "#E1F1F0", TEAL, 22))
    c.append(gradient_def("hero", d["gradient"]["stops"]))
    c.append(rect(960, 120, 800, 560, 40, "url(#hero)"))
    c.append(rect(1010, 190, 700, 440, 18, "#FFFFFF"))
    c.append(placed_logo(d, "light", 1034, 210, 34))
    for i in range(5):
        c.append(rect(1034, 280 + i * 64, 440 - (i % 3) * 40, 14, 7, "#D7DAE3"))
        c.append(rect(1034, 304 + i * 64, 340 - (i % 2) * 60, 10, 5, "#EBEDF3"))
    c.append(rect(1520, 280, 160, 320, 14, "#E1F1F0"))
    c.append(text(1600, 330, "Asystent", 18, 700, TEAL, "middle"))
    c.append(placed(d, "light", 1560, 360, 80))
    c.append(app_icon(d, 880, 590, 150))
    for i, (t, s) in enumerate((("Własny serwer", "Skrzynka na serwerze Nexus."), ("Asystent Nexusa", "Widzi tylko Twoje wiadomości."), ("Jedno konto", "Konto Nexus Home jest skrzynką."))):
        c.append(rect(70 + i * 590, 700, 560, 80, 0, "none"))
    out.append(browser(80, 250, 1840, 840, "nexus-mail.pl", "".join(c)))
    return page("".join(out))


def stores(d):
    out = [caption("Sklepy z aplikacjami", "Karta aplikacji, ikona 1024 px i grafika funkcji. Treść jest przykładowa.")]
    # App Store card
    out.append(rect(80, 250, 880, 880, 30, "#FFFFFF", "#D8DBE5"))
    out.append(app_icon(d, 120, 290, 180))
    out.append(text(330, 350, "Nexus Mail", 46, 800, INK))
    out.append(text(330, 392, "Poczta z Twojej przestrzeni Nexus", 22, 400, MUTED))
    out.append(button(330, 420, 150, 46, "Pobierz", TEAL, "#FFFFFF", 19))
    for i in range(3):
        sx = 120 + i * 270
        out.append(rect(sx, 560, 250, 520, 28, "url(#st)"))
    out.append(gradient_def("st", d["gradient"]["stops"], "0", "1"))
    for i, title in enumerate(("Cała poczta w jednym miejscu", "Asystent Nexusa", "Szybko i bezpiecznie")):
        sx = 120 + i * 270
        out.append(rect(sx, 560, 250, 520, 28, "url(#st)"))
        out.append(paragraph(sx + 22, 610, title, 16, 25, 800, "#FFFFFF", 1.2)[0])
        out.append(rect(sx + 35, 740, 180, 310, 22, "#FFFFFF"))
        out.append(rect(sx + 50, 770, 150, 12, 6, "#D7DAE3"))
        for j in range(4):
            out.append(rect(sx + 50, 810 + j * 52, 150 - (j % 2) * 30, 10, 5, "#D7DAE3"))
            out.append(rect(sx + 50, 828 + j * 52, 110, 8, 4, "#EBEDF3"))
    # Google Play card
    out.append(rect(1040, 250, 880, 880, 30, "#FFFFFF", "#D8DBE5"))
    out.append(text(1080, 330, "Nexus Mail", 46, 800, INK))
    out.append(text(1080, 370, "Danaco Holding Group Sp. z o.o.", 22, 500, TEAL))
    out.append(app_icon(d, 1700, 285, 160))
    out.append(button(1080, 410, 200, 50, "Zainstaluj", TEAL, "#FFFFFF", 20))
    out.append(gradient_def("fg", d["gradient"]["stops"]))
    out.append(rect(1080, 520, 800, 390, 24, "url(#fg)"))
    out.append(placed(d, "dark", 1130, 600, 220))
    out.append(text(1390, 680, "nexus mail", 78, 800, "#FFFFFF"))
    out.append(text(1390, 740, "Poczta z Twojej przestrzeni Nexus", 24, 400, "#D6F0EE"))
    out.append(paragraph(1080, 960, "Grafika funkcji 1024 × 500 px z kompletu zasobów sklepów. Ikona 512 px: play-store-icon-512.png.", 80, 20, 400, MUTED)[0])
    return page("".join(out))


def stationery(d):
    out = [caption("Materiały firmowe", "Wizytówka, papier firmowy i koperta w gradiencie Głębia i w wersji jednobarwnej.", )]
    out.append(gradient_def("card", d["gradient"]["stops"]))
    # business cards
    out.append(f'<g transform="rotate(-4 400 420)">{rect(150, 300, 520, 300, 20, "url(#card)")}{placed(d, "dark", 190, 340, 90)}{text(200, 540, "nexus mail", 44, 800, "#FFFFFF")}</g>')
    out.append(f'<g transform="rotate(3 600 700)">{rect(280, 560, 520, 300, 20, "#FFFFFF", "#D8DBE5")}{placed_logo(d, "light", 310, 590, 44)}{text(310, 740, "Anna Kowalska", 30, 800, INK)}{text(310, 776, "Dział projektów", 20, 400, MUTED)}{text(310, 826, "anna@firma.pl · +48 000 000 000", 18, 500, TEAL)}</g>')
    # letterhead
    out.append(rect(980, 280, 560, 790, 12, "#FFFFFF", "#D8DBE5"))
    out.append(placed_logo(d, "light", 1020, 320, 46))
    out.append(text(1020, 450, "Warszawa, 12 października 2026", 17, 400, MUTED))
    for i in range(10):
        out.append(rect(1020, 500 + i * 34, 480 - (i % 4) * 50, 11, 5.5, "#E3E5EC"))
    out.append(f'<line x1="1020" y1="1000" x2="1500" y2="1000" stroke="{LINE}"/>')
    out.append(text(1020, 1034, "Firma Sp. z o.o. · ul. Przykładowa 1, 00-000 Warszawa", 14, 400, MUTED))
    # envelope
    out.append(f'<g transform="rotate(-2 1750 400)">{rect(1580, 300, 340, 190, 10, "#FFFFFF", "#D8DBE5")}{placed(d, "light", 1600, 318, 48)}{text(1750, 440, "Anna Kowalska", 20, 700, INK)}{text(1750, 466, "ul. Przykładowa 1", 16, 400, MUTED)}</g>')
    out.append(f'<g transform="rotate(2 1750 700)">{rect(1580, 560, 340, 190, 10, "url(#card)")}{placed(d, "dark", 1750 - 45, 600, 90)}</g>')
    out.append(text(80, 1130, "Wersja jednobarwna na papierze: znak czarny, napis czarny; gradient tylko tam, gdzie druk na to pozwala.", 20, 400, MUTED))
    return page("".join(out))


BOARDS = (("00-przeglad", overview), ("01-ikona-pulpit-telefon", icon_on_devices), ("02-ekran-logowania", sign_in), ("03-wiadomosc-email", email_board), ("04-strona-produktu", product_page), ("05-sklepy", stores), ("06-materialy-firmowe", stationery))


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
    for name, builder in BOARDS:
        source = work / f"{name}.svg"
        source.write_text(builder(d), encoding="utf-8")
        subprocess.run(["rsvg-convert", "-o", str(out / f"{name}.png"), str(source)], check=True)
        print(name)


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
