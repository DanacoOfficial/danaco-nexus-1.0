# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/mail/system.py
# Responsibility:   Implements system.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""System oprawy e-mail Danaco Nexus: tokeny barw, typografia, komponenty i szkielet wiadomości.

Każdy komponent zwraca parę (html, tekst). HTML to fragment szablonu Jinja2 ze stylami w wierszu,
tekst — fragment wersji text/plain. Wartości barw pochodzą z design-tokens/colors.json (nazwa tokenu
w komentarzu); tryb ciemny nadpisuje je klasami w @media (prefers-color-scheme: dark) oraz
w selektorach [data-ogsc]/[data-ogsb] (Outlook.com i aplikacje Outlook).
"""

from __future__ import annotations

import html as _html
import math
import re

# --- tokeny ------------------------------------------------------------------------------------

JASNY = {
    "tlo": "#EFF2FB",  # color.neutral.100 (light.side)
    "karta": "#FFFFFF",  # color.white (light.raised)
    "ramka": "#E0E3EC",  # color.neutral.200 (light.line)
    "mocny": "#191B25",  # color.neutral.900 (light.fg)
    "tekst": "#3F4350",  # color.neutral.700 (light.muted)
    "cichy": "#595D69",  # color.neutral.600 (light.subtle)
    "odsylacz": "#5F3ACD",  # color.primary.700 (light.accent)
    "przycisk": "#754DF7",  # color.primary.600 (accent-fill)
    "na_przycisku": "#FFFFFF",  # on-accent
    "pole": "#F9FAFE",  # color.neutral.50 (light.app)
    "pole_ramka": "#E0E3EC",  # color.neutral.200
    "punktor": "#754DF7",  # color.primary.600
    "info_tlo": "#F1F8FE", "info_ramka": "#BFDFFE",  # info.50 / info.200
    "uwaga_tlo": "#FFF5EA", "uwaga_ramka": "#FED29C",  # warning.50 / warning.200
    "blad_tlo": "#FEF4F5", "blad_ramka": "#FFCCD0",  # error.50 / error.200
    "ok_tlo": "#E3FFEE", "ok_ramka": "#9DF0C0",  # success.50 / success.200
    "tor": "#E0E3EC",  # neutral.200
    "wypelnienie": "#A16804",  # warning.600
    "wypelnienie_blad": "#D02A56",  # error.600 (light.danger)
    "etykieta_uwaga": "#825403",  # warning.700
    "etykieta_blad": "#D02A56",  # error.600
    "etykieta_info": "#0062A4",  # info.700
    "etykieta_ok": "#037146",  # success.700
}

CIEMNY = {
    "tlo": "#0D0F17",  # color.neutral.950 (dark.app)
    "karta": "#191B25",  # color.neutral.900 (dark.raised)
    "ramka": "#292C37",  # color.neutral.800 (dark.line)
    "mocny": "#F9FAFE",  # color.neutral.50 (dark.fg)
    "tekst": "#C8CCD6",  # color.neutral.300 (dark.muted)
    "cichy": "#9A9EA9",  # color.neutral.400 (dark.subtle)
    "odsylacz": "#A298FE",  # color.primary.400 (dark.accent)
    "przycisk": "#754DF7",  # color.primary.600 (accent-fill)
    "na_przycisku": "#FFFFFF",
    "pole": "#0D0F17",  # color.neutral.950
    "pole_ramka": "#292C37",  # color.neutral.800
    "punktor": "#A298FE",  # color.primary.400
    "info_tlo": "#00223E", "info_ramka": "#024C80",  # info.950 / info.800
    "uwaga_tlo": "#2F1C01", "uwaga_ramka": "#654001",  # warning.950 / warning.800
    "blad_tlo": "#430014", "blad_ramka": "#880A32",  # error.950 / error.800
    "ok_tlo": "#002816", "ok_ramka": "#025835",  # success.950 / success.800
    "tor": "#292C37",  # neutral.800
    "wypelnienie": "#DF9728",  # warning.400 (dark.warning)
    "wypelnienie_blad": "#FE758B",  # error.400 (dark.danger)
    "etykieta_uwaga": "#DF9728",
    "etykieta_blad": "#FE758B",
    "etykieta_info": "#54AEFD",
    "etykieta_ok": "#44C384",
}

F_UI = "Inter,system-ui,-apple-system,'Segoe UI',sans-serif"
F_NAGLOWEK = "Figtree,Inter,system-ui,-apple-system,'Segoe UI',sans-serif"
F_MONO = "'Cascadia Code','JetBrains Mono',ui-monospace,Consolas,monospace"

J = JASNY

# Klasa → (właściwość CSS, klucz tokenu). Styl w wierszu niesie wartość jasną, a tryb ciemny
# podmienia ją tą samą klasą. Jedna tabela dla @media i dla selektorów Outlook.com.
KLASY: dict[str, list[tuple[str, str]]] = {
    "nx-bg": [("background-color", "tlo")],
    "nx-karta": [("background-color", "karta"), ("border-color", "ramka")],
    "nx-h": [("color", "mocny")],
    "nx-t": [("color", "tekst")],
    "nx-m": [("color", "cichy")],
    "nx-a": [("color", "odsylacz")],
    "nx-linia": [("border-color", "ramka")],
    "nx-pole": [("background-color", "pole"), ("border-color", "pole_ramka")],
    "nx-wiersz": [("border-color", "pole_ramka")],
    "nx-punktor": [("color", "punktor")],
    "nx-r-info": [("background-color", "info_tlo"), ("border-color", "info_ramka")],
    "nx-r-uwaga": [("background-color", "uwaga_tlo"), ("border-color", "uwaga_ramka")],
    "nx-r-blad": [("background-color", "blad_tlo"), ("border-color", "blad_ramka")],
    "nx-r-ok": [("background-color", "ok_tlo"), ("border-color", "ok_ramka")],
    "nx-r-neutralna": [("background-color", "pole"), ("border-color", "pole_ramka")],
    "nx-e-info": [("color", "etykieta_info")],
    "nx-e-uwaga": [("color", "etykieta_uwaga")],
    "nx-e-blad": [("color", "etykieta_blad")],
    "nx-e-ok": [("color", "etykieta_ok")],
    "nx-tor": [("background-color", "tor")],
    "nx-wyp": [("background-color", "wypelnienie")],
    "nx-wyp-blad": [("background-color", "wypelnienie_blad")],
}

# Pary tekst/tło do pomiaru kontrastu: (opis, klucz tekstu, klucz tła, rozmiar px, pogrubienie).
PARY_KONTRASTU = [
    ("Tytuł na karcie", "mocny", "karta", 28, True),
    ("Tekst akapitu na karcie", "tekst", "karta", 15, False),
    ("Tekst drugorzędny, nadtytuł na karcie", "cichy", "karta", 13, False),
    ("Odsyłacz w tekście na karcie", "odsylacz", "karta", 15, False),
    ("Etykieta przycisku na przycisku", "na_przycisku", "przycisk", 15, True),
    ("Wartość w polu szczegółów", "mocny", "pole", 14, False),
    ("Etykieta w polu szczegółów", "cichy", "pole", 13, False),
    ("Kod jednorazowy w polu", "mocny", "pole", 34, True),
    ("Tekst ramki informacji", "tekst", "info_tlo", 14, False),
    ("Tekst ramki ostrzeżenia", "tekst", "uwaga_tlo", 14, False),
    ("Tekst ramki błędu", "tekst", "blad_tlo", 14, False),
    ("Tekst ramki potwierdzenia", "tekst", "ok_tlo", 14, False),
    ("Tytuł ramki ostrzeżenia", "mocny", "uwaga_tlo", 14, True),
    ("Etykieta stanu: ostrzeżenie w ramce", "etykieta_uwaga", "uwaga_tlo", 11, True),
    ("Etykieta stanu: błąd w ramce", "etykieta_blad", "blad_tlo", 11, True),
    ("Etykieta stanu: informacja w ramce", "etykieta_info", "info_tlo", 11, True),
    ("Etykieta stanu: potwierdzenie w ramce", "etykieta_ok", "ok_tlo", 11, True),
    ("Odsyłacz w ramce informacji", "odsylacz", "info_tlo", 14, False),
    ("Odsyłacz w ramce ostrzeżenia", "odsylacz", "uwaga_tlo", 14, False),
    ("Stopka: tekst na tle", "cichy", "tlo", 12, False),
    ("Stopka: nazwa produktu na tle", "mocny", "tlo", 12, True),
    ("Stopka: odsyłacz na tle", "odsylacz", "tlo", 12, False),
    ("Wypełnienie paska wykorzystania na torze (grafika)", "wypelnienie", "tor", 0, False),
]


def _rgb(hexa: str) -> tuple[float, float, float]:
    hexa = hexa.lstrip("#")
    return tuple(int(hexa[i : i + 2], 16) / 255 for i in (0, 2, 4))  # type: ignore[return-value]


def luminancja(hexa: str) -> float:
    def kanal(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (kanal(c) for c in _rgb(hexa))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def kontrast(a: str, b: str) -> float:
    la, lb = sorted((luminancja(a), luminancja(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


# --- typografia --------------------------------------------------------------------------------

NBSP = " "
_JINJA = re.compile(r"(\{\{.*?\}\}|\{%.*?%\})", re.S)
_ODS = re.compile(r"\]\(([^)]*)\)")


def typografia(tekst: str) -> str:
    """Spacje nierozdzielające: po jednoliterowych wyrazach, przed myślnikiem, między liczbą
    a jednostką, po skrótach. Znaczniki Jinja i adresy odsyłaczy zostają nietknięte."""
    czesci = _JINJA.split(tekst)
    wynik = []
    for i, czesc in enumerate(czesci):
        if i % 2 == 1:
            wynik.append(czesc)
            continue
        adresy: list[str] = []

        def schowaj(m: re.Match[str], adresy: list[str] = adresy) -> str:
            adresy.append(m.group(1))
            return f"]({{ADR{len(adresy) - 1}}})"

        czesc = _ODS.sub(schowaj, czesc)
        czesc = re.sub(r"(?<![\w.@/])([aiouwzAIOUWZ])\s+(?=\S|$)", lambda m: m.group(1) + NBSP, czesc)
        czesc = re.sub(r"(?<=\S) +—", NBSP + "—", czesc)
        czesc = re.sub(r"(?<=\d) +(?=[A-Za-zżźćńółęąśŻŹĆŃÓŁĘĄŚ%×])", NBSP, czesc)
        czesc = re.sub(r"\b(rozdz\.|pkt|ust\.|art\.|nr|ok\.|np\.|tzw\.) +", lambda m: m.group(1) + NBSP, czesc)
        for n, adres in enumerate(adresy):
            czesc = czesc.replace(f"]({{ADR{n}}})", f"]({adres})")
        wynik.append(czesc)
    return "".join(wynik)


def _esc_statyczny(tekst: str) -> str:
    """Ucieczka HTML tekstu statycznego; znaczniki Jinja przechodzą bez zmian."""
    czesci = _JINJA.split(tekst)
    return "".join(c if i % 2 else _html.escape(c, quote=False) for i, c in enumerate(czesci))


def _nbsp_html(tekst: str) -> str:
    return tekst.replace(NBSP, "&nbsp;")


_BOLD = re.compile(r"\*\*(.+?)\*\*", re.S)
_LINK = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def znaczniki_html(tekst: str, klasa_odsylacza: str = "nx-a", kolor: str | None = None) -> str:
    """Mini-znaczniki: **pogrubienie** i [etykieta](adres). Zwraca fragment HTML."""
    kolor = kolor or J["odsylacz"]
    tekst = typografia(tekst)
    linki: list[tuple[str, str]] = []

    def zbierz(m: re.Match[str]) -> str:
        linki.append((m.group(1), m.group(2)))
        return f"\x00{len(linki) - 1}\x00"

    tekst = _LINK.sub(zbierz, tekst)
    tekst = _esc_statyczny(tekst)
    tekst = _BOLD.sub(lambda m: f'<strong class="nx-h" style="font-weight:600;color:{J["mocny"]};">{m.group(1)}</strong>', tekst)
    for n, (etykieta, adres) in enumerate(linki):
        bez_lamania = "white-space:nowrap;" if adres.startswith("mailto:") else ""
        a = (
            f'<a href="{adres}" class="{klasa_odsylacza}" style="color:{kolor};text-decoration:underline;'
            f'text-underline-offset:2px;{bez_lamania}">{_esc_statyczny(etykieta)}</a>'
        )
        tekst = tekst.replace(f"\x00{n}\x00", a)
    return _nbsp_html(tekst)


def znaczniki_tekst(tekst: str) -> str:
    """Te same mini-znaczniki w wersji text/plain: pogrubienie znika, odsyłacz daje adres w nawiasie."""
    tekst = _BOLD.sub(lambda m: m.group(1), tekst)

    def link(m: re.Match[str]) -> str:
        etykieta, adres = m.group(1), m.group(2)
        if adres.startswith("mailto:"):
            return etykieta if etykieta == adres[7:] else f"{etykieta} ({adres[7:]})"
        return f"{etykieta} ({adres})"

    return _LINK.sub(link, tekst)


# --- style bazowe ------------------------------------------------------------------------------


def s_tekst(rozmiar: int = 15, wiersz: int = 25, kolor: str = J["tekst"], waga: int = 400, rodzina: str = F_UI) -> str:
    return (
        f"font-family:{rodzina};font-size:{rozmiar}px;line-height:{wiersz}px;font-weight:{waga};"
        f"color:{kolor};mso-line-height-rule:exactly;"
    )


# Treść ciągła (akapity, notki, ramki, blok prawny) wyrównana obustronnie. Dzielenie wyrazów
# według lang="pl" dokumentu ogranicza przerwy między słowami w wąskiej kolumnie telefonu; klient
# bez dzielenia justuje bez niego. Do lewej zostają nagłówki, przyciski, tabele, punkty list (krótkie
# wiersze rozciągałyby się na całą szerokość) i stopka (niełamliwy adres e-mail w pierwszym wierszu).
JUSTOWANIE = "text-align:justify;text-justify:inter-word;-webkit-hyphens:auto;hyphens:auto;"

# Pola szczegółów i rachunku w trzech poziomach: nagłówek sekcji (krój nagłówków), etykieta
# (drobne wersaliki jak nadtytuł) i wartość (ciemna, półgruba) — etykieta i wartość nie mogą mieć
# tego samego stopnia co nagłówek, bo pole traci podział.
S_ETYKIETA = s_tekst(11, 16, J["cichy"], 600) + "letter-spacing:0.07em;text-transform:uppercase;"
S_WARTOSC = s_tekst(15, 22, J["mocny"], 600)


def naglowek_pola(tekst: str, odstep_px: int) -> str:
    return (
        f'<p class="nx-h" style="margin:{odstep_px + 4}px 0 10px;{s_tekst(16, 24, J["mocny"], 700, F_NAGLOWEK)}">'
        f"{_nbsp_html(_esc_statyczny(typografia(tekst)))}</p>"
    )


# --- komponenty --------------------------------------------------------------------------------


class Blok:
    """Fragment wiadomości: html i tekst."""

    def __init__(self, html: str, tekst: str) -> None:
        self.html = html
        self.tekst = tekst


def ilustracja(nazwa: str, alt: str = "", szer: int = 520, wys: int = 230) -> Blok:
    """Obraz marki nad nadtytułem, w dwóch wariantach (jasny w wierszu, ciemny podmieniany)."""
    jasny = (
        f'<img class="nx-jasny-img" src="{{{{ zasoby }}}}/{nazwa}-jasny.png" width="{szer}" height="{wys}" alt="{alt}" '
        f'style="display:block;width:100%;max-width:{szer}px;height:auto;border:0;margin:0 auto;">'
    )
    ciemny = (
        f'<!--[if !mso]><!--><div class="nx-ciemny-img" style="display:none;overflow:hidden;max-height:0;mso-hide:all;">'
        f'<img src="{{{{ zasoby }}}}/{nazwa}-ciemny.png" width="{szer}" height="{wys}" alt="{alt}" '
        f'style="display:block;width:100%;max-width:{szer}px;height:auto;border:0;margin:0 auto;"></div><!--<![endif]-->'
    )
    html = f'<div style="margin:8px 0 8px;">{jasny}{ciemny}</div>'
    return Blok(html, "")


def nadtytul(tekst: str) -> Blok:
    html = f'<p class="nx-m" style="margin:28px 0 10px;{s_tekst(11, 14, J["cichy"], 600)}letter-spacing:0.08em;text-transform:uppercase;">{_nbsp_html(_esc_statyczny(typografia(tekst.upper())))}</p>'
    return Blok(html, "")


def tytul(tekst: str) -> Blok:
    html = (
        f'<h1 class="nx-h nx-h1" style="margin:0;{s_tekst(28, 35, J["mocny"], 700, F_NAGLOWEK)}letter-spacing:-0.02em;">'
        f"{_nbsp_html(_esc_statyczny(typografia(tekst)))}</h1>"
    )
    return Blok(html, f"{znaczniki_tekst(tekst)}\n")


def powitanie() -> Blok:
    html = f'<p class="nx-t" style="margin:20px 0 0;{s_tekst()}">Dzień dobry{{% if imie %}}, {{{{ imie }}}}{{% endif %}}.</p>'
    return Blok(html, "Dzień dobry{% if imie %}, {{ imie }}{% endif %}.\n")


def akapit(tekst: str, odstep: int = 16) -> Blok:
    html = f'<p class="nx-t" style="margin:{odstep}px 0 0;{s_tekst()}{JUSTOWANIE}">{znaczniki_html(tekst)}</p>'
    return Blok(html, znaczniki_tekst(tekst) + "\n")


def notka(tekst: str, odstep: int = 16) -> Blok:
    html = f'<p class="nx-m" style="margin:{odstep}px 0 0;{s_tekst(13, 20, J["cichy"])}{JUSTOWANIE}">{znaczniki_html(tekst)}</p>'
    return Blok(html, znaczniki_tekst(tekst) + "\n")


def _szerokosc_przycisku(etykieta: str) -> int:
    return int(math.ceil(len(etykieta) * 8.7 + 58))


def przycisk(etykieta: str, adres: str, szer_vml: int | None = None, odstep: int = 28) -> Blok:
    """Przycisk działający w Outlooku (VML) i wszędzie indziej (odsyłacz z wypełnieniem)."""
    w = szer_vml or _szerokosc_przycisku(etykieta)
    e = _esc_statyczny(etykieta)
    vml = (
        f'<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" '
        f'href="{adres}" style="height:48px;v-text-anchor:middle;width:{w}px;" arcsize="25%" strokecolor="{J["przycisk"]}" '
        f'fillcolor="{J["przycisk"]}"><w:anchorlock/><center style="color:#FFFFFF;font-family:\'Segoe UI\',Arial,sans-serif;'
        f'font-size:15px;font-weight:600;">{e}</center></v:roundrect><![endif]-->'
    )
    a = (
        f'<!--[if !mso]><!--><a href="{adres}" class="nx-przycisk" style="display:inline-block;padding:14px 28px;'
        f"{s_tekst(15, 20, J['na_przycisku'], 600)}text-decoration:none;border-radius:12px;background-color:{J['przycisk']};"
        f"background-image:linear-gradient({J['przycisk']},{J['przycisk']});border:1px solid {J['przycisk']};"
        f'-webkit-text-size-adjust:none;">{e}</a><!--<![endif]-->'
    )
    html = (
        f'<table role="presentation" class="nx-przycisk-t" style="margin:{odstep}px 0 0;border-collapse:separate;">'
        f"<tr><td>{vml}{a}</td></tr></table>"
    )
    return Blok(html, f"{etykieta}:\n{adres}\n")


def odsylacz_dalej(etykieta: str, adres: str, odstep: int = 16) -> Blok:
    """Działanie drugorzędne jako odsyłacz tekstowy ze strzałką."""
    html = (
        f'<p class="nx-t" style="margin:{odstep}px 0 0;{s_tekst(14, 22)}"><a href="{adres}" class="nx-a" '
        f'style="color:{J["odsylacz"]};font-weight:600;text-decoration:none;">{_nbsp_html(_esc_statyczny(typografia(etykieta)))}&nbsp;→</a></p>'
    )
    return Blok(html, f"{etykieta}: {adres}\n")


def odsylacz_zapasowy(adres: str) -> Blok:
    html = (
        f'<p class="nx-m" style="margin:20px 0 0;{s_tekst(13, 20, J["cichy"])}">Przycisk nie działa? Skopiuj ten adres do przeglądarki:<br>'
        f'<a href="{adres}" class="nx-a" style="color:{J["odsylacz"]};text-decoration:underline;word-break:break-all;'
        f'font-family:{F_MONO};font-size:12px;">{adres}</a></p>'
    )
    return Blok(html, "")


def odstep(px: int = 8) -> Blok:
    return Blok(f'<div style="height:{px}px;line-height:{px}px;font-size:{px}px;mso-line-height-rule:exactly;">&nbsp;</div>', "")


def linia(odstep_px: int = 32) -> Blok:
    html = (
        f'<table role="presentation" style="width:100%;margin:{odstep_px}px 0 0;border-collapse:collapse;"><tr>'
        f'<td class="nx-linia" style="border-top:1px solid {J["ramka"]};font-size:0;line-height:0;height:1px;mso-line-height-rule:exactly;">&nbsp;</td>'
        f"</tr></table>"
    )
    return Blok(html, "")


RAMKI = {
    "info": ("nx-r-info", "info_tlo", "info_ramka", "nx-e-info", "etykieta_info"),
    "uwaga": ("nx-r-uwaga", "uwaga_tlo", "uwaga_ramka", "nx-e-uwaga", "etykieta_uwaga"),
    "blad": ("nx-r-blad", "blad_tlo", "blad_ramka", "nx-e-blad", "etykieta_blad"),
    "ok": ("nx-r-ok", "ok_tlo", "ok_ramka", "nx-e-ok", "etykieta_ok"),
    "neutralna": ("nx-r-neutralna", "pole", "pole_ramka", "nx-m", "cichy"),
}


def ramka(rodzaj: str, tytul_ramki: str, tresc: str, etykieta: str = "", odstep_px: int = 24,
          dzialanie: tuple[str, str] | None = None) -> Blok:
    """Ramka informacji, ostrzeżenia, błędu, potwierdzenia albo neutralna."""
    klasa, tlo, ramka_k, klasa_e, kolor_e = RAMKI[rodzaj]
    naglowek = ""
    if etykieta:
        naglowek += (
            f'<p class="{klasa_e}" style="margin:0 0 6px;{s_tekst(11, 14, J[kolor_e], 700)}letter-spacing:0.08em;'
            f'text-transform:uppercase;">{_esc_statyczny(etykieta.upper())}</p>'
        )
    if tytul_ramki:
        naglowek += f'<p class="nx-h" style="margin:0;{s_tekst(14, 22, J["mocny"], 600)}">{znaczniki_html(tytul_ramki)}</p>'
    tresc_html = f'<p class="nx-t" style="margin:{4 if tytul_ramki else 0}px 0 0;{s_tekst(14, 22)}{JUSTOWANIE}">{znaczniki_html(tresc)}</p>'
    dz_html, dz_txt = "", ""
    if dzialanie:
        et, adr = dzialanie
        dz_html = (
            f'<p style="margin:10px 0 0;{s_tekst(14, 22)}"><a href="{adr}" class="nx-a" style="color:{J["odsylacz"]};'
            f'font-weight:600;text-decoration:none;">{_esc_statyczny(et)}&nbsp;→</a></p>'
        )
        dz_txt = f"{et}: {adr}\n"
    html = (
        f'<table role="presentation" class="{klasa}" style="width:100%;margin:{odstep_px}px 0 0;border-collapse:separate;'
        f'background-color:{J[tlo]};border:1px solid {J[ramka_k]};border-radius:14px;"><tr>'
        f'<td style="padding:16px 20px;">{naglowek}{tresc_html}{dz_html}</td></tr></table>'
    )
    tekst = ""
    if tytul_ramki:
        tekst += znaczniki_tekst(tytul_ramki) + "\n"
    tekst += znaczniki_tekst(tresc) + "\n" + dz_txt
    return Blok(html, tekst)


def szczegoly(tytul_pola: str, wiersze: list[tuple[str, str]], odstep_px: int = 24, warunki: dict[int, str] | None = None) -> Blok:
    """Pole szczegółów: etykieta i wartość w wierszach; na telefonie wartości pod etykietami.

    ``warunki`` — numer wiersza → wyrażenie Jinja; wiersz pokazuje się tylko, gdy jest prawdziwe.
    """
    warunki = warunki or {}
    wiersze_html, wiersze_txt = [], []
    szer_et = max(len(e) for e, _ in wiersze)
    for n, (etykieta, wartosc) in enumerate(wiersze):
        ostatni = n == len(wiersze) - 1
        dol = "" if ostatni else f"border-bottom:1px solid {J['pole_ramka']};"
        kl = "" if ostatni else " nx-wiersz"
        w_html = (
            f'<tr><td class="nx-m nx-kv-e{kl}" style="padding:16px 16px 12px 0;width:38%;vertical-align:top;{dol}'
            f'{S_ETYKIETA}">{_nbsp_html(_esc_statyczny(typografia(etykieta)))}</td>'
            f'<td class="nx-h nx-kv-w{kl}" style="padding:12px 0;vertical-align:top;{dol}{S_WARTOSC}">'
            f"{znaczniki_html(wartosc)}</td></tr>"
        )
        w_txt = f"  {etykieta + ':':<{szer_et + 2}} {znaczniki_tekst(wartosc)}"
        if n in warunki:
            w_html = f"{{% if {warunki[n]} %}}{w_html}{{% endif %}}"
            w_txt = f"{{% if {warunki[n]} %}}{w_txt}\n{{% endif %}}"
        else:
            w_txt += "\n"
        wiersze_html.append(w_html)
        wiersze_txt.append(w_txt)
    naglowek = ""
    if tytul_pola:
        naglowek = naglowek_pola(tytul_pola, odstep_px)
    html = (
        f'{naglowek}<table role="presentation" class="nx-pole" style="width:100%;margin:{0 if tytul_pola else odstep_px}px 0 0;'
        f'border-collapse:separate;background-color:{J["pole"]};border:1px solid {J["pole_ramka"]};border-radius:14px;">'
        f'<tr><td style="padding:4px 20px;"><table role="presentation" class="nx-kv" style="width:100%;border-collapse:collapse;">'
        f'{"".join(wiersze_html)}</table></td></tr></table>'
    )
    tekst = (f"{tytul_pola}\n" if tytul_pola else "") + "".join(wiersze_txt)
    return Blok(html, tekst)


def rachunek(tytul_pola: str = "Rachunek") -> Blok:
    """Tabela rachunku: pozycje z pętli, rabat, podatek, suma, sposób zapłaty, faktura."""
    wiersz = s_tekst(14, 20, J["mocny"])
    cichy = s_tekst(13, 20, J["cichy"])
    kwota = "text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;"
    dol = f"border-bottom:1px solid {J['pole_ramka']};"
    html = (
        f"{naglowek_pola(tytul_pola, 28)}"
        f'<table role="presentation" class="nx-pole" style="width:100%;border-collapse:separate;background-color:{J["pole"]};'
        f'border:1px solid {J["pole_ramka"]};border-radius:14px;"><tr><td style="padding:6px 20px 8px;">'
        f'<table role="presentation" style="width:100%;border-collapse:collapse;">'
        "{% for p in pozycje %}"
        f'<tr><td class="nx-h nx-wiersz" style="padding:12px 16px 12px 0;vertical-align:top;{dol}{wiersz}">{{{{ p.opis }}}}'
        "{% if p.szczegol %}"
        f'<br><span class="nx-m" style="{cichy}">{{{{ p.szczegol }}}}</span>'
        "{% endif %}</td>"
        f'<td class="nx-h nx-wiersz" style="padding:12px 0;vertical-align:top;{dol}{wiersz}{kwota}">{{{{ p.kwota }}}}</td></tr>'
        "{% endfor %}"
        "{% if rabat %}"
        f'<tr><td class="nx-t nx-wiersz" style="padding:12px 16px 12px 0;{dol}{s_tekst(14, 20)}">Rabat{{% if rabat_opis %}} — {{{{ rabat_opis }}}}{{% endif %}}</td>'
        f'<td class="nx-t nx-wiersz" style="padding:12px 0;{dol}{s_tekst(14, 20)}{kwota}">−{{{{ rabat }}}}</td></tr>'
        "{% endif %}"
        f'<tr><td class="nx-h" style="padding:14px 16px 4px 0;{s_tekst(16, 24, J["mocny"], 700)}">Razem</td>'
        f'<td class="nx-h" style="padding:14px 0 4px;{s_tekst(16, 24, J["mocny"], 700)}{kwota}">{{{{ kwota }}}}</td></tr>'
        "{% if podatek %}"
        f'<tr><td class="nx-m" style="padding:0 16px 10px 0;{cichy}">w tym VAT {{{{ podatek_stawka }}}}</td>'
        f'<td class="nx-m" style="padding:0 0 10px;{cichy}{kwota}">{{{{ podatek }}}}</td></tr>'
        "{% else %}"
        f'<tr><td colspan="2" class="nx-m" style="padding:0 0 10px;{cichy}">Kwota brutto</td></tr>'
        "{% endif %}"
        f'<tr><td colspan="2" class="nx-linia" style="border-top:1px solid {J["pole_ramka"]};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr>'
        "</table>"
        f'<table role="presentation" class="nx-kv" style="width:100%;border-collapse:collapse;">'
        f'<tr><td class="nx-m nx-kv-e" style="padding:15px 16px 4px 0;width:38%;vertical-align:top;{S_ETYKIETA}">Zapłacono</td>'
        f'<td class="nx-h nx-kv-w" style="padding:12px 0 4px;vertical-align:top;{s_tekst(14, 21, J["mocny"], 600)}">{{{{ data_platnosci }}}}{{% if metoda_platnosci %}}, karta <span style="white-space:nowrap;">{{{{ metoda_platnosci }}}}</span>{{% endif %}}</td></tr>'
        "{% if numer_faktury %}"
        f'<tr><td class="nx-m nx-kv-e" style="padding:9px 16px 6px 0;width:38%;vertical-align:top;{S_ETYKIETA}">Faktura</td>'
        f'<td class="nx-h nx-kv-w" style="padding:6px 0 6px;vertical-align:top;{s_tekst(14, 21, J["mocny"], 600)}white-space:nowrap;">{{{{ numer_faktury }}}}</td></tr>'
        "{% endif %}"
        "</table></td></tr></table>"
        "{% if link_faktury %}"
        f'<p class="nx-t" style="margin:12px 0 0;{s_tekst(14, 22)}"><a href="{{{{ link_faktury }}}}" class="nx-a" style="color:{J["odsylacz"]};'
        f'font-weight:600;text-decoration:none;">Faktura online&nbsp;→</a>'
        "{% if link_pdf %}"
        f'<span class="nx-m" style="color:{J["cichy"]};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="{{{{ link_pdf }}}}" class="nx-a" '
        f'style="color:{J["odsylacz"]};font-weight:600;text-decoration:none;">Pobierz PDF&nbsp;→</a>'
        "{% endif %}</p>"
        "{% endif %}"
    )
    tekst = (
        f"{tytul_pola}\n"
        "{% for p in pozycje %}  {{ p.opis }}{% if p.szczegol %} ({{ p.szczegol }}){% endif %}: {{ p.kwota }}\n{% endfor %}"
        "{% if rabat %}  Rabat{% if rabat_opis %} — {{ rabat_opis }}{% endif %}: −{{ rabat }}\n{% endif %}"
        "  Razem: {{ kwota }}{% if podatek %} (w tym VAT {{ podatek_stawka }}: {{ podatek }}){% else %} brutto{% endif %}\n"
        "  Zapłacono: {{ data_platnosci }}{% if metoda_platnosci %}, karta {{ metoda_platnosci }}{% endif %}\n"
        "{% if numer_faktury %}  Faktura: {{ numer_faktury }}\n{% endif %}"
        "{% if link_faktury %}  Faktura online: {{ link_faktury }}\n{% endif %}"
        "{% if link_pdf %}  PDF: {{ link_pdf }}\n{% endif %}"
    )
    return Blok(html, tekst)


def kod_jednorazowy(odstep_px: int = 24) -> Blok:
    html = (
        f'<table role="presentation" class="nx-pole" style="width:100%;margin:{odstep_px}px 0 0;border-collapse:separate;'
        f'background-color:{J["pole"]};border:1px solid {J["pole_ramka"]};border-radius:14px;"><tr>'
        f'<td style="padding:20px 16px;text-align:center;">'
        f'<p class="nx-h nx-kod" style="margin:0;{s_tekst(34, 42, J["mocny"], 600, F_MONO)}letter-spacing:10px;'
        f'font-variant-numeric:tabular-nums;">{{{{ kod }}}}</p></td></tr></table>'
    )
    return Blok(html, "\n    {{ kod }}\n\n")


def lista(pozycje: list[str], odstep_px: int = 14) -> Blok:
    wiersze = []
    for p in pozycje:
        wiersze.append(
            f'<tr><td class="nx-punktor" style="width:18px;padding:6px 0 0;vertical-align:top;{s_tekst(15, 22, J["punktor"], 700)}">•</td>'
            f'<td class="nx-t" style="padding:6px 0 0;vertical-align:top;{s_tekst(15, 22)}">{znaczniki_html(p)}</td></tr>'
        )
    html = f'<table role="presentation" style="width:100%;margin:{odstep_px - 6}px 0 0;border-collapse:collapse;">{"".join(wiersze)}</table>'
    return Blok(html, "".join(f"  • {znaczniki_tekst(p)}\n" for p in pozycje))


def lista_petla(zmienna: str, odstep_px: int = 14) -> Blok:
    """Lista punktów z pętli Jinja (na przykład zmiany w regulaminie, zakres planu)."""
    html = (
        f'<table role="presentation" style="width:100%;margin:{odstep_px - 6}px 0 0;border-collapse:collapse;">'
        f"{{% for pozycja in {zmienna} %}}"
        f'<tr><td class="nx-punktor" style="width:18px;padding:6px 0 0;vertical-align:top;{s_tekst(15, 22, J["punktor"], 700)}">•</td>'
        f'<td class="nx-t" style="padding:6px 0 0;vertical-align:top;{s_tekst(15, 22)}">{{{{ pozycja }}}}</td></tr>'
        "{% endfor %}</table>"
    )
    return Blok(html, f"{{% for pozycja in {zmienna} %}}  • {{{{ pozycja }}}}\n{{% endfor %}}")


def pole_tekstu(zmienna: str, tytul_pola: str, odstep_px: int = 24) -> Blok:
    """Tekst wieloliniowy ze zmiennej (na przykład treść zgłoszenia z formularza) w polu, wiersz po wierszu.

    Wartość idzie wyłącznie przez wstawienie Jinja — w HTML z ucieczką, bez mini-znaczników tekstu
    stałego (pogrubień, odsyłaczy). Podział na wiersze daje ``<br>`` (``white-space`` nie działa
    w Outlooku), a wersja tekstowa dostaje wartość z wcięciem, jak wiersze pola szczegółów.
    """
    naglowek = naglowek_pola(tytul_pola, odstep_px)
    html = (
        f'{naglowek}<table role="presentation" class="nx-pole" style="width:100%;border-collapse:separate;'
        f'background-color:{J["pole"]};border:1px solid {J["pole_ramka"]};border-radius:14px;"><tr>'
        f'<td class="nx-h" style="padding:14px 20px;{s_tekst(14, 22, J["mocny"])}word-break:break-word;">'
        f"{{% for pozycja in {zmienna}.splitlines() %}}{{{{ pozycja }}}}<br>{{% endfor %}}</td></tr></table>"
    )
    return Blok(html, f"{tytul_pola}\n{{{{ {zmienna} | indent(2, first=true) }}}}\n")


def pasek(procent: str, opis: str, rodzaj: str = "uwaga") -> Blok:
    """Pasek wykorzystania dostępu (bez liczb jednostek — tylko udział)."""
    klasa, klucz = ("nx-wyp", "wypelnienie") if rodzaj == "uwaga" else ("nx-wyp-blad", "wypelnienie_blad")
    html = (
        f'<table role="presentation" style="width:100%;margin:22px 0 0;border-collapse:separate;"><tr>'
        f'<td class="nx-tor" style="background-color:{J["tor"]};border-radius:6px;height:10px;font-size:0;line-height:0;mso-line-height-rule:exactly;">'
        f'<table role="presentation" style="width:{{{{ {procent} }}}}%;border-collapse:separate;"><tr>'
        f'<td class="{klasa}" style="background-color:{J[klucz]};height:10px;border-radius:6px;font-size:0;line-height:0;mso-line-height-rule:exactly;">&nbsp;</td>'
        f"</tr></table></td></tr></table>"
        f'<p class="nx-m" style="margin:8px 0 0;{s_tekst(13, 20, J["cichy"])}">{znaczniki_html(opis)}</p>'
    )
    return Blok(html, f"[{{{{ {procent} }}}} %] {znaczniki_tekst(opis)}\n")


def prawne(tytul_bloku: str, tresc: str) -> Blok:
    html = (
        f'<p class="nx-m" style="margin:28px 0 0;{S_ETYKIETA}">{_nbsp_html(_esc_statyczny(typografia(tytul_bloku)))}</p>'
        f'<p class="nx-m" style="margin:6px 0 0;{s_tekst(12, 19, J["cichy"])}{JUSTOWANIE}">{znaczniki_html(tresc)}</p>'
    )
    return Blok(html, f"{tytul_bloku}\n{znaczniki_tekst(tresc)}\n")


def surowy(html: str, tekst: str = "") -> Blok:
    return Blok(html, tekst)


def jesli(warunek: str, *bloki: Blok, inaczej: list[Blok] | None = None, scisle: bool = False) -> Blok:
    """Bloki pokazywane warunkowo (Jinja).

    ``scisle`` — przy fałszywym warunku wersja tekstowa jest znak w znak taka, jak bez tego bloku:
    ``{%-`` zjada odstęp przed znacznikiem, a odstęp akapitu stoi w środku warunku. Tak dokłada się
    blok za przełącznikiem do wiadomości, która przy wyłączonym przełączniku ma zostać bez zmian.
    """
    h = f"{{% if {warunek} %}}" + "".join(b.html for b in bloki)
    if scisle and not inaczej:
        t = f"{{%- if {warunek} %}}\n\n" + "\n\n".join(b.tekst.strip("\n") for b in bloki if b.tekst) + "{% endif %}"
        return Blok(h + "{% endif %}", t)
    t = f"{{% if {warunek} %}}" + "\n".join(b.tekst.rstrip("\n") for b in bloki if b.tekst) + "\n"
    if inaczej:
        h += "{% else %}" + "".join(b.html for b in inaczej)
        t += "{% else %}" + "\n".join(b.tekst.rstrip("\n") for b in inaczej if b.tekst) + "\n"
    h += "{% endif %}"
    t += "{% endif %}"
    return Blok(h, t)


# --- szkielet ----------------------------------------------------------------------------------


def _css_trybu(tokeny: dict[str, str], przedrostek: str = "", ogs: bool = False) -> str:
    reguly = []
    for klasa, wlasciwosci in KLASY.items():
        if ogs:
            kolory = [(w, k) for w, k in wlasciwosci if w == "color"]
            tla = [(w, k) for w, k in wlasciwosci if w != "color"]
            if kolory:
                reguly.append(f"[data-ogsc] .{klasa}{{" + ";".join(f"{w}:{tokeny[k]}!important" for w, k in kolory) + "}")
            if tla:
                reguly.append(f"[data-ogsb] .{klasa}{{" + ";".join(f"{w}:{tokeny[k]}!important" for w, k in tla) + "}")
        else:
            reguly.append(f"{przedrostek}.{klasa}{{" + ";".join(f"{w}:{tokeny[k]}!important" for w, k in wlasciwosci) + "}")
    return "".join(reguly)


def css_glowny() -> str:
    return (
        ":root{color-scheme:light dark;supported-color-schemes:light dark;}"
        "body{margin:0!important;padding:0!important;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}"
        "table{border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;}"
        "img{-ms-interpolation-mode:bicubic;}"
        ".nx-przycisk:hover{background-color:#5F3ACD!important;background-image:linear-gradient(#5F3ACD,#5F3ACD)!important;border-color:#5F3ACD!important;}"
    )


def css_telefon() -> str:
    return (
        "@media only screen and (max-width:599px){"
        ".nx-zew{padding:12px 10px 8px!important;}"
        ".nx-wew{padding:28px 22px 26px!important;}"
        ".nx-stopka{padding:8px 33px 32px!important;}"
        ".nx-h1{font-size:24px!important;line-height:31px!important;}"
        ".nx-przycisk-t{width:100%!important;}"
        ".nx-przycisk{display:block!important;text-align:center!important;}"
        ".nx-kv-e,.nx-kv-w{display:block!important;width:auto!important;}"
        ".nx-kv-e{padding:12px 0 0!important;border-bottom:0!important;}"
        ".nx-kv-w{padding:2px 0 12px!important;}"
        ".nx-kod{font-size:30px!important;letter-spacing:7px!important;}"
        "}"
    )


def css_ciemny() -> str:
    return (
        "@media (prefers-color-scheme:dark){"
        + _css_trybu(CIEMNY)
        + ".nx-jasny-img{display:none!important;}"
        ".nx-ciemny-img{display:block!important;max-height:none!important;overflow:visible!important;}"
        + "}"
    )


def css_outlook_com() -> str:
    return (
        _css_trybu(CIEMNY, ogs=True)
        + "[data-ogsc] .nx-jasny-img{display:none!important;}"
        "[data-ogsc] .nx-ciemny-img{display:block!important;max-height:none!important;overflow:visible!important;}"
    )


def css_kroje() -> str:
    return (
        "@media screen{"
        "@font-face{font-family:'Figtree';font-style:normal;font-weight:500 800;src:url('{{ zasoby }}/typefaces/figtree.woff2') format('woff2');}"
        "@font-face{font-family:'Inter';font-style:normal;font-weight:400 600;src:url('{{ zasoby }}/typefaces/inter.woff2') format('woff2');}"
        "}"
    )


def css_apple() -> str:
    return (
        "a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;font-size:inherit!important;"
        "font-family:inherit!important;font-weight:inherit!important;line-height:inherit!important;}"
    )


DOPISEK = "To wiadomość o Twoim koncie, nie reklama — przychodzi niezależnie od zgód marketingowych."

# Dane spółki (art. 206 KSH) z konfiguracji. Adres i dane rejestrowe bywają puste, dopóki
# właściciel ich nie poda — wtedy wiersz znika, zamiast nieść nawias „do uzupełnienia”.
FIRMA = "{{ firma_nazwa }}{% if firma_adres %}, {{ firma_adres }}{% endif %}"

PRZESTRZEN_PREHEADERA = "&#8199;&#847;&zwnj;&nbsp;" * 70


def stopka(powod: str, dopisek: str = "") -> Blok:
    dopisek = dopisek or DOPISEK
    m = s_tekst(12, 19, J["cichy"])
    odl = f'color:{J["odsylacz"]};text-decoration:underline;'
    # Części stopki rozdziela linia jak w rachunku (klasa nx-linia przełącza kolor w trybie ciemnym).
    linia = (
        f'<table role="presentation" style="width:100%;margin:16px 0 14px;border-collapse:collapse;"><tr>'
        f'<td class="nx-linia" style="border-top:1px solid {J["pole_ramka"]};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr></table>'
    )
    # Adres odbiorcy łamie się w dowolnym miejscu — inaczej justowanie rozciąga pierwszy wiersz.
    powod_html = znaczniki_html("Ta wiadomość trafiła na adres {{ email }}, bo " + powod + ". " + dopisek).replace(
        "{{ email }}", '<span style="word-break:break-all;">{{ email }}</span>', 1
    )
    html = (
        f'<table role="presentation" style="border-collapse:collapse;"><tr>'
        f'<td style="vertical-align:middle;padding:0 10px 0 0;width:19px;"><img src="{{{{ zasoby }}}}/monogram.png" width="19" height="20" alt="" '
        f'style="display:block;width:19px;height:20px;border:0;"></td>'
        f'<td style="vertical-align:middle;"><p class="nx-m" style="margin:0;{m}"><strong class="nx-h" style="font-weight:600;color:{J["mocny"]};">Danaco Nexus</strong>'
        f"&nbsp;·&nbsp;Twoja AI. Pod Twoim dachem.</p></td></tr></table>"
        f"{linia}"
        f'<p class="nx-m" style="margin:0 0 6px;{S_ETYKIETA}">Dlaczego ta wiadomość</p>'
        f'<p class="nx-m" style="margin:0;{m}{JUSTOWANIE}">{powod_html}</p>'
        f'<p class="nx-m" style="margin:10px 0 0;{m}">'
        f'<a href="mailto:{{{{ email_pomocy }}}}" class="nx-a" style="{odl}">{{{{ email_pomocy }}}}</a>&nbsp;·&nbsp;'
        f'<a href="{{{{ link_regulaminu }}}}" class="nx-a" style="{odl}">Regulamin</a>&nbsp;·&nbsp;'
        f'<a href="{{{{ link_prywatnosci }}}}" class="nx-a" style="{odl}">Polityka prywatności</a>&nbsp;·&nbsp;'
        f'<a href="{{{{ adres_portalu }}}}" class="nx-a" style="{odl}">danaco-nexus.pl</a></p>'
        f"{linia}"
        f'<p class="nx-m" style="margin:0 0 6px;{S_ETYKIETA}">Usługodawca</p>'
        f'<p class="nx-m" style="margin:0;{m}">{FIRMA}{{% if firma_rejestr %}}<br>{{{{ firma_rejestr }}}}{{% endif %}}</p>'
    )
    tekst = (
        "-- \n"
        "Danaco Nexus · Twoja AI. Pod Twoim dachem.\n"
        + znaczniki_tekst("Ta wiadomość trafiła na adres {{ email }}, bo " + powod + ". " + dopisek)
        + "\n"
        "Pomoc: {{ email_pomocy }}\n"
        "Regulamin: {{ link_regulaminu }}\n"
        "Polityka prywatności: {{ link_prywatnosci }}\n"
        f"{FIRMA}\n"
        "{% if firma_rejestr %}{{ firma_rejestr }}\n{% endif %}"
    )
    return Blok(html, tekst)


def naglowek_karty() -> str:
    return (
        f'<a href="{{{{ adres_portalu }}}}" style="text-decoration:none;display:inline-block;">'
        f'<img src="{{{{ zasoby }}}}/signet.png" width="40" height="40" alt="Danaco Nexus" '
        f'style="display:block;width:40px;height:40px;border:0;{s_tekst(11, 13, J["mocny"], 600)}"></a>'
    )


def wiadomosc(temat: str, preheader: str, bloki: list[Blok], powod: str, dopisek: str = "") -> tuple[str, str]:
    """Pełna wiadomość: szablon HTML i szablon tekstowy (Jinja2)."""
    tresc_html = "".join(b.html for b in bloki)
    st = stopka(powod, dopisek)
    head = (
        '<!DOCTYPE html>\n<html lang="pl" dir="ltr">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '<meta name="x-apple-disable-message-reformatting">\n'
        '<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">\n'
        '<meta name="color-scheme" content="light dark">\n<meta name="supported-color-schemes" content="light dark">\n'
        f"<title>{_esc_statyczny(temat)}</title>\n"
        "<!--[if gte mso 9]><xml><o:OfficeDocumentSettings xmlns:o=\"urn:schemas-microsoft-com:office:office\">"
        "<o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->\n"
        "<!--[if mso]><style>table,td,th,div,p,a,span,h1,strong{font-family:\"Segoe UI\",Arial,sans-serif!important;}"
        ".nx-kod{font-family:Consolas,\"Courier New\",monospace!important;}</style><![endif]-->\n"
        f"<style>{css_glowny()}</style>\n"
        f"<style>{css_telefon()}</style>\n"
        f"<style>{css_ciemny()}</style>\n"
        f"<style>{css_outlook_com()}</style>\n"
        f"<style>{css_apple()}</style>\n"
        f"<style>{css_kroje()}</style>\n"
        "</head>\n"
    )
    body = (
        f'<body class="nx-bg" style="margin:0;padding:0;background-color:{J["tlo"]};">\n'
        f'<div role="article" aria-roledescription="e-mail" aria-label="{_esc_statyczny(temat)}" lang="pl" dir="ltr" class="nx-bg" '
        f'style="background-color:{J["tlo"]};">\n'
        f'<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:{J["tlo"]};opacity:0;">'
        f"{_nbsp_html(_esc_statyczny(typografia(preheader)))}</div>\n"
        f'<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">{PRZESTRZEN_PREHEADERA}</div>\n'
        '<!--[if mso]><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;"><tr><td><![endif]-->\n'
        '<table role="presentation" class="nx-ramka-zew" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;">\n'
        f'<tr><td class="nx-zew" style="padding:32px 16px 12px;">\n'
        f'<table role="presentation" class="nx-karta" style="width:100%;border-collapse:separate;background-color:{J["karta"]};'
        f'border:1px solid {J["ramka"]};border-radius:20px;">\n'
        f'<tr><td class="nx-wew" style="padding:36px 40px 40px;">\n'
        f"{naglowek_karty()}\n{tresc_html}\n"
        "</td></tr>\n</table>\n</td></tr>\n"
        f'<tr><td class="nx-stopka" style="padding:8px 57px 40px;">\n{st.html}\n</td></tr>\n'
        "</table>\n<!--[if mso]></td></tr></table><![endif]-->\n</div>\n</body>\n</html>\n"
    )
    tekst = "\n\n".join(b.tekst.strip("\n") for b in bloki if b.tekst.strip()) + "\n\n" + st.tekst
    tekst = re.sub(r"\n{3,}", "\n\n", tekst).replace(NBSP, " ")
    return head + body, tekst

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
