"""Narzędzia projektowania grafiki: rysunek wektorowy i skład wielu warstw.

Serwer ma Inkscape i ImageMagick, ale agent nie miał czym *zaprojektować* grafiki —
mógł tylko poprawiać cudze pliki. Stąd wrażenie, że produkt służy do retuszu zdjęć.
Te dwa narzędzia domykają lukę: pierwsze zamienia opis agenta w plik wektorowy
(logo, plakat, okładka, ikona, wykres, wizytówka), drugie składa gotowe elementy
w jeden kadr (baner, post, miniatura) z tekstem i przezroczystością.

Rysunek powstaje jako SVG pisany przez model — to format tekstowy, więc agent panuje
nad każdym elementem, a Inkscape odpowiada wyłącznie za rasteryzację i PDF do druku.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from html.entities import name2codepoint
from typing import Literal

from PIL import Image
from pydantic import Field

from nexus.tools.base import (
    OutputFile,
    ToolContext,
    ToolError,
    ToolInput,
    ToolResult,
    image_preview,
    registry,
)
from nexus.tools.common import file_kind, unique_name

#: Największy wymiar strony/kadru w pikselach — powyżej rasteryzacja zjada pamięć.
MAX_BOK = 10_000
PODGLAD = 1024

#: Konstrukcje SVG, które wykonują kod albo dociągają definicje z zewnątrz. Grafika ma być
#: plikiem, nie żądaniem: bez tego rysunek agenta mógłby wyciągnąć dane z serwera.
ZAKAZANE = re.compile(
    r"<\s*(script|foreignObject|iframe)\b|<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|@import", re.IGNORECASE
)
ZAKAZANE_ELEMENTY = {"script", "foreignobject", "iframe"}

#: Odwołania (``href``, ``xlink:href``, ``url(…)`` w stylach) wolno kierować tylko do wnętrza
#: rysunku (``#id`` — ``<use>``, gradienty, maski) albo do obrazu rastrowego osadzonego w
#: ``data:``. Wszystko inne — ``http:``, ``file:``, ścieżka na dysku, osadzony SVG z własnymi
#: odwołaniami — wyprowadziłoby rasteryzację poza plik: Inkscape wczytałby do wyniku cudzy plik
#: z serwera. Do 27 września 2026 reguła odrzucała też ``xlink:href="#id"`` i każdy obraz
#: ``data:``, więc model dostawał czerwone błędy za poprawne rysunki i przepisywał je w kółko.
ODWOLANIE = re.compile(
    r"""\bhref\s*=\s*(["'])(.*?)\1|\burl\(\s*(["']?)(.*?)\3\s*\)""", re.IGNORECASE | re.DOTALL
)
DOZWOLONE_ODWOLANIE = re.compile(r"\s*(#|data:image/(png|jpe?g|gif|webp)[;,])", re.IGNORECASE)
KOMENTARZ = re.compile(r"<!--.*?-->", re.DOTALL)
#: ``&`` bez encji albo encja HTML (``&nbsp;``, ``&copy;``), której XML nie zna.
ENCJA = re.compile(r"&(#\d+;|#x[0-9A-Fa-f]+;|([A-Za-z][A-Za-z0-9]*);)?")
ENCJE_XML = {"amp", "lt", "gt", "quot", "apos"}

FORMATY = {"png", "svg", "pdf"}


class RysunekInput(ToolInput):
    svg: str = Field(
        min_length=40,
        max_length=400_000,
        description="Kompletny dokument SVG: <svg …>…</svg> z atrybutami width, height albo viewBox.",
    )
    nazwa: str = Field(
        default="projekt",
        max_length=80,
        description="Nazwa pliku bez rozszerzenia (np. „plakat-koncert”).",
    )
    formaty: list[Literal["png", "svg", "pdf"]] = Field(
        default=["png", "svg"],
        max_length=3,
        description="Które pliki oddać: png do podglądu i sieci, svg do dalszej edycji, pdf do druku.",
    )
    szerokosc_px: int = Field(
        default=0,
        ge=0,
        le=MAX_BOK,
        description="Szerokość rasteryzacji PNG w pikselach (0 = wymiar z dokumentu SVG).",
    )


def _encja(dopasowanie: re.Match[str]) -> str:
    """Encja zgodna z XML: gołe ``&`` → ``&amp;``, encja HTML → numeryczna."""
    if dopasowanie.group(1) is None:
        return "&amp;"
    nazwa = dopasowanie.group(2)
    if nazwa is None or nazwa in ENCJE_XML:
        return dopasowanie.group(0)
    kod = name2codepoint.get(nazwa)
    return f"&#{kod};" if kod is not None else f"&amp;{nazwa};"


def _napraw_drobiazgi(tekst: str) -> str:
    """Poprawia to, na czym model najczęściej potyka się w ręcznie pisanym SVG.

    Komentarze znikają (``--`` w środku komentarza łamie XML, a treść komentarza bywała
    brana za odwołanie), gołe ``&`` i encje HTML stają się poprawnymi encjami XML, a brakujące
    przestrzenie nazw trafiają do znacznika ``<svg>``. Poprawiony tekst jest zapisywany — Inkscape
    renderuje dokładnie to, co przeszło kontrolę.
    """
    tekst = KOMENTARZ.sub("", tekst).strip()
    tekst = ENCJA.sub(_encja, tekst)
    poczatek = re.search(r"<svg\b[^>]*>", tekst, re.IGNORECASE)
    if poczatek is not None:
        znacznik = poczatek.group(0)
        dodatki = ""
        if not re.search(r"\sxmlns\s*=", znacznik):
            dodatki += ' xmlns="http://www.w3.org/2000/svg"'
        if "xlink:" in tekst and "xmlns:xlink" not in znacznik:
            dodatki += ' xmlns:xlink="http://www.w3.org/1999/xlink"'
        if dodatki:
            tekst = tekst[: poczatek.start()] + "<svg" + dodatki + tekst[poczatek.start() + 4 :]
    return tekst


def _sprawdz_odwolanie(cel: str) -> None:
    if not DOZWOLONE_ODWOLANIE.match(cel):
        raise ToolError(
            f"Odwołanie „{cel[:80]}” wychodzi poza rysunek — nie może pobierać zasobów "
            "z sieci ani z dysku. Wolno: #id (elementy tego pliku: <use>, gradienty, maski, "
            "ścieżki tekstu) i obrazy osadzone jako data:image/png|jpeg|webp|gif."
        )


def _sprawdz_tekst_odwolan(tekst: str) -> None:
    for dopasowanie in ODWOLANIE.finditer(tekst):
        _sprawdz_odwolanie(dopasowanie.group(2) if dopasowanie.group(2) is not None else dopasowanie.group(4))


def _nazwa_lokalna(nazwa: str) -> str:
    """``{przestrzeń}script`` i ``svg:script`` → ``script``."""
    return nazwa.rsplit("}", 1)[-1].rsplit(":", 1)[-1].lower()


def _sprawdz_drzewo(korzen: ET.Element) -> None:
    """Ta sama kontrola na odczytanym drzewie: encje w wartościach są już rozwinięte.

    Tekst przepuściłby ``fill="u&#114;l(file:///…)"`` i ``<svg:script>`` z przedrostkiem —
    parser XML zamienia je na ``url(file:///…)`` i ``script``, a to widzi dopiero drzewo.
    """
    for element in korzen.iter():
        nazwa = _nazwa_lokalna(element.tag) if isinstance(element.tag, str) else ""
        if nazwa in ZAKAZANE_ELEMENTY:
            raise ToolError(
                "Rysunek nie może zawierać skryptów ani osadzonych stron (<script>, <foreignObject>)."
            )
        for atrybut, wartosc in element.attrib.items():
            if _nazwa_lokalna(atrybut) == "href":
                _sprawdz_odwolanie(wartosc)
            elif "url(" in wartosc.lower():
                _sprawdz_tekst_odwolan(wartosc)
        if nazwa == "style" and element.text:
            if "@import" in element.text.lower():
                raise ToolError("Styl rysunku nie może dociągać arkuszy z zewnątrz (@import).")
            _sprawdz_tekst_odwolan(element.text)


def _sprawdz_svg(svg: str) -> str:
    """Sprawdza, że to jeden dokument SVG bez zasobów z zewnątrz i bez kodu; zwraca tekst do zapisu."""
    tekst = _napraw_drobiazgi(svg.strip())
    if ZAKAZANE.search(tekst):
        raise ToolError(
            "Rysunek nie może pobierać zasobów z sieci ani zawierać skryptów "
            "(<script>, <foreignObject>, <iframe>, DOCTYPE, ENTITY)."
        )
    _sprawdz_tekst_odwolan(tekst)
    try:
        korzen = ET.fromstring(tekst)
    except ET.ParseError as error:
        wiersz, kolumna = error.position
        linie = tekst.splitlines()
        fragment = linie[wiersz - 1].strip()[:160] if 0 < wiersz <= len(linie) else ""
        raise ToolError(
            f"SVG jest niepoprawny składniowo (wiersz {wiersz}, kolumna {kolumna}): {error}. "
            f"Ten wiersz: {fragment}"
        ) from error
    _sprawdz_drzewo(korzen)
    if not korzen.tag.endswith("svg"):
        raise ToolError("Dokument musi zaczynać się elementem <svg>.")
    if not (korzen.get("viewBox") or (korzen.get("width") and korzen.get("height"))):
        raise ToolError("Podaj viewBox albo width i height — inaczej nie wiadomo, jak duży jest projekt.")
    return tekst


@registry.register(
    "design_vector",
    """Projektuje grafikę wektorową od zera: logo, znak, plakat, okładka, ulotka, wizytówka,
ikona, diagram, infografika, etykieta, post do mediów społecznościowych. Podajesz gotowy
dokument SVG (kształty, krzywe, gradienty, tekst), a narzędzie sprawdza go i oddaje pliki:
PNG do sieci, SVG do dalszej edycji i PDF do druku. Używaj go zawsze, gdy grafika ma
dopiero powstać — narzędzia obrazów służą wyłącznie do pracy na gotowych plikach.""",
    RysunekInput,
)
def design_vector(ctx: ToolContext, args: RysunekInput) -> ToolResult:
    tekst = _sprawdz_svg(args.svg)
    rdzen = re.sub(r"[^\w\- ]+", "", args.nazwa).strip() or "projekt"
    zrodlo = ctx.output_path(f"{rdzen}.svg")
    zrodlo.write_text(tekst, encoding="utf-8")

    uzyte: set[str] = set()
    wyniki: list[OutputFile] = []
    podglady: list[bytes] = []
    formaty = list(dict.fromkeys(args.formaty)) or ["png"]

    for format_pliku in formaty:
        ctx.check_cancelled()
        if format_pliku == "svg":
            wyniki.append(OutputFile(zrodlo, zrodlo.name, "Projekt wektorowy (do edycji)"))
            continue
        cel = ctx.output_path(unique_name(f"{rdzen}.{format_pliku}", uzyte))
        polecenie = [
            "inkscape",
            str(zrodlo),
            f"--export-type={format_pliku}",
            f"--export-filename={cel}",
        ]
        if format_pliku == "png" and args.szerokosc_px:
            polecenie.append(f"--export-width={args.szerokosc_px}")
        ctx.progress(f"Renderowanie projektu do {format_pliku.upper()}")
        ctx.run_command(polecenie, timeout=600)
        if not cel.is_file():
            raise ToolError(f"Nie udało się zapisać pliku {format_pliku.upper()}.")
        opis = "Projekt do druku (PDF)" if format_pliku == "pdf" else "Projekt do sieci (PNG)"
        wyniki.append(OutputFile(cel, cel.name, opis))
        if format_pliku == "png":
            podglady.append(image_preview(Image.open(cel), PODGLAD))

    return ToolResult(
        {"pliki": [plik.name for plik in wyniki]},
        f"Projekt „{rdzen}”: {', '.join(format_pliku.upper() for format_pliku in formaty)}",
        images=podglady,
        files=wyniki,
    )


class WarstwaInput(ToolInput):
    file_id: str = Field(description="Obraz do nałożenia (PNG z przezroczystością, JPG, WEBP).")
    x: int = Field(default=0, description="Przesunięcie w poziomie od lewej krawędzi kadru.")
    y: int = Field(default=0, description="Przesunięcie w pionie od górnej krawędzi kadru.")
    szerokosc: int = Field(
        default=0, ge=0, le=MAX_BOK, description="Docelowa szerokość warstwy (0 = bez skalowania)."
    )
    krycie: float = Field(default=1.0, ge=0.0, le=1.0, description="Krycie warstwy (1 = nieprzezroczysta).")


class SkladInput(ToolInput):
    szerokosc: int = Field(ge=16, le=MAX_BOK, description="Szerokość kadru w pikselach.")
    wysokosc: int = Field(ge=16, le=MAX_BOK, description="Wysokość kadru w pikselach.")
    tlo: str = Field(
        default="#FFFFFF",
        max_length=40,
        description="Barwa tła: „#RRGGBB”, „none” dla przezroczystego albo nazwa barwy.",
    )
    warstwy: list[WarstwaInput] = Field(
        default_factory=list, max_length=20, description="Obrazy nakładane w podanej kolejności."
    )
    nakladka_svg: str = Field(
        default="",
        max_length=400_000,
        description="Warstwa wektorowa na wierzchu (napisy, ramki, znak) w rozmiarze kadru.",
    )
    nazwa: str = Field(default="sklad", max_length=80, description="Nazwa pliku bez rozszerzenia.")


BARWA = re.compile(r"^(#[0-9A-Fa-f]{3,8}|none|transparent|[A-Za-z]{3,20})$")


@registry.register(
    "design_compose",
    """Składa gotowe elementy w jeden kadr: baner, miniatura, post, okładka, plansza porównawcza,
kolaż. Ustawiasz rozmiar i barwę tła, nakładasz obrazy z podaniem pozycji, rozmiaru i krycia,
a na wierzch możesz dołożyć warstwę wektorową (napisy, ramki, znak) w rozmiarze kadru.
Do zaprojektowania samej grafiki od zera użyj design_vector.""",
    SkladInput,
)
def design_compose(ctx: ToolContext, args: SkladInput) -> ToolResult:
    if not BARWA.match(args.tlo):
        raise ToolError(f"Niedozwolona barwa tła: {args.tlo!r}")
    if not args.warstwy and not args.nakladka_svg:
        raise ToolError("Skład potrzebuje choć jednej warstwy albo nakładki wektorowej.")

    przezroczyste = args.tlo in {"none", "transparent"}
    kadr = Image.new(
        "RGBA",
        (args.szerokosc, args.wysokosc),
        (0, 0, 0, 0) if przezroczyste else args.tlo,
    )

    for warstwa in args.warstwy:
        ctx.check_cancelled()
        plik = ctx.file(warstwa.file_id)
        if file_kind(plik) != "image":
            raise ToolError(f"{plik.name} nie jest obrazem.")
        with Image.open(plik.path) as otwarty:
            obraz = otwarty.convert("RGBA")
        if warstwa.szerokosc and warstwa.szerokosc != obraz.width:
            wysokosc = max(1, round(obraz.height * warstwa.szerokosc / obraz.width))
            obraz = obraz.resize((warstwa.szerokosc, wysokosc), Image.LANCZOS)
        if warstwa.krycie < 1.0:
            krycie = warstwa.krycie
            kanal = obraz.getchannel("A").point(lambda wartosc, k=krycie: round(wartosc * k))
            obraz.putalpha(kanal)
        kadr.alpha_composite(obraz, (warstwa.x, warstwa.y))

    if args.nakladka_svg:
        tekst = _sprawdz_svg(args.nakladka_svg)
        zrodlo = ctx.output_path("nakladka.svg")
        zrodlo.write_text(tekst, encoding="utf-8")
        warstwa_png = ctx.output_path("nakladka.png")
        ctx.progress("Renderowanie warstwy wektorowej")
        ctx.run_command(
            [
                "inkscape",
                str(zrodlo),
                "--export-type=png",
                f"--export-filename={warstwa_png}",
                f"--export-width={args.szerokosc}",
                f"--export-height={args.wysokosc}",
            ],
            timeout=600,
        )
        with Image.open(warstwa_png) as otwarty:
            kadr.alpha_composite(otwarty.convert("RGBA"), (0, 0))

    rdzen = re.sub(r"[^\w\- ]+", "", args.nazwa).strip() or "sklad"
    cel = ctx.output_path(f"{rdzen}.png")
    (kadr if przezroczyste else kadr.convert("RGB")).save(cel, optimize=True)
    return ToolResult(
        {"output": cel.name, "szerokosc": args.szerokosc, "wysokosc": args.wysokosc},
        f"Skład „{rdzen}” ({args.szerokosc}×{args.wysokosc})",
        images=[image_preview(Image.open(cel), PODGLAD)],
        files=[OutputFile(cel, cel.name, "Gotowy kadr")],
    )


__all__ = ["design_compose", "design_vector"]
