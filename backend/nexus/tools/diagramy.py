"""Diagram z tekstu: D2, Mermaid i PlantUML renderowane w piaskownicy.

Schemat procesu, architektury, sekwencji albo UML-a agent rysował dotąd jako grafikę
wektorową od zera (``design_vector``) — długo i z krzywymi strzałkami — albo wcale.
Na serwerze stoją trzy silniki, które z opisu tekstowego układają diagram same:

* **D2** — schematy architektury, procesów i zależności; najczytelniejszy układ,
* **Mermaid** — schematy blokowe, sekwencje, Gantt, mapy myśli, osie czasu,
* **PlantUML** — pełny UML (klasy, przypadki użycia, stany, komponenty).

Kod diagramu pisze model, a silniki umieją sięgać po pliki (PlantUML ``!include``, ikony D2),
więc render idzie przez piaskownicę bez sieci, jak sceny Manim w ``animacja.py``. PlantUML
dostaje do tego profil ``SANDBOX``, który wyłącza dołączanie plików i adresów.

Uwagi do silników sprawdzone 27.09.2026: SVG z D2 osadza kroje przez ``@font-face``, którego
``resvg`` nie czyta (tekst znika), więc raster i PDF robi ``rsvg-convert``; PlantUML ma tło
przezroczyste, więc raster dostaje białe; Mermaid rysuje w Chromium, który w piaskownicy
startuje bez własnej piaskownicy i z krótkim ``/tmp`` (ścieżka gniazda ma limit 108 bajtów).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Literal

import pymupdf
from PIL import Image
from pydantic import Field

from nexus.agent import piaskownica
from nexus.tools.base import (
    OutputFile,
    ToolContext,
    ToolError,
    ToolInput,
    ToolResult,
    image_preview,
    registry,
)
from nexus.tools.common import bezpieczna_nazwa, render_pdf_page

CZAS_RENDERU = 180
MAX_KOD = 20_000
PODGLAD = 1400
ROZSZERZENIA = {"d2": ".d2", "mermaid": ".mmd", "plantuml": ".puml"}
PRZEGLADARKA = "/danaco/programy/bin/chrome"
KONFIGURACJA_CHROMIUM = {
    "executablePath": PRZEGLADARKA,
    "args": ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-zygote"],
}


def _program(nazwa: str, czego_dotyczy: str) -> str:
    """Ścieżka polecenia serwera albo błąd zrozumiały dla użytkownika."""
    sciezka = shutil.which(nazwa)
    if not sciezka:
        raise ToolError(f"{czego_dotyczy} jest niedostępne na tym serwerze.")
    return sciezka


class DiagramInput(ToolInput):
    jezyk: Literal["d2", "mermaid", "plantuml"] = Field(
        description="d2 — architektura, procesy, zależności (najczytelniejszy układ); mermaid — schemat "
        "blokowy, sekwencja, Gantt, mapa myśli, oś czasu; plantuml — pełny UML (klasy, przypadki użycia, "
        "stany, komponenty)."
    )
    kod: str = Field(
        min_length=3,
        max_length=MAX_KOD,
        description="Źródło diagramu w wybranym języku; etykiety po polsku. Bez dołączania plików i adresów.",
    )
    format_wyniku: Literal["svg", "png", "pdf"] = Field(
        "svg",
        description="svg — na stronę i do dalszej edycji; png — do dokumentu, prezentacji, wiadomości; "
        "pdf — do druku.",
    )
    nazwa: str = Field("diagram", max_length=60, description="Nazwa pliku wynikowego bez rozszerzenia.")


def _uruchom(ctx: ToolContext, polecenie: list[str], katalog: Path, tmp_w_piaskownicy: bool = False) -> None:
    """Uruchamia silnik w piaskownicy: widzi katalog roboczy i programy serwera, bez sieci."""
    dom = "/tmp" if tmp_w_piaskownicy else str(katalog)
    srodowisko = piaskownica.srodowisko(
        {"HOME": dom, "TMPDIR": dom, "PLANTUML_SECURITY_PROFILE": "SANDBOX", "LANG": "C.UTF-8"}
    )
    ctx.run_command(
        piaskownica.polecenie(
            piaskownica.znajdz_bwrap(),
            polecenie,
            cwd=katalog,
            zapis=(katalog,),
            siec=False,
            srodowisko_procesu=srodowisko,
        ),
        timeout=CZAS_RENDERU,
        cwd=katalog,
    )


def _z_svg(ctx: ToolContext, svg: Path, cel: Path) -> None:
    """Raster albo PDF z SVG przez librsvg (czyta kroje osadzone w SVG z D2)."""
    rsvg = _program("rsvg-convert", "Zamiana diagramu na obraz")
    if cel.suffix == ".pdf":
        polecenie = [rsvg, "-f", "pdf", "-o", str(cel), str(svg)]
    else:
        polecenie = [rsvg, "-z", "2", "-b", "white", "-o", str(cel), str(svg)]
    _uruchom(ctx, polecenie, svg.parent)


def _mermaid(ctx: ToolContext, zrodlo: Path, cel: Path) -> None:
    mmdc = _program("mmdc", "Rysowanie diagramów Mermaid")
    konfiguracja = zrodlo.parent / "chromium.json"
    konfiguracja.write_text(json.dumps(KONFIGURACJA_CHROMIUM), encoding="utf-8")
    polecenie = [mmdc, "-p", str(konfiguracja), "-i", str(zrodlo), "-o", str(cel), "-b", "white"]
    if cel.suffix == ".png":
        polecenie += ["-s", "2"]
    if cel.suffix == ".pdf":
        polecenie.append("-f")
    _uruchom(ctx, polecenie, zrodlo.parent, tmp_w_piaskownicy=True)


def _wektor(ctx: ToolContext, jezyk: str, zrodlo: Path) -> Path:
    """SVG z D2 albo PlantUML — z niego powstaje raster i PDF."""
    svg = zrodlo.with_suffix(".svg")
    if jezyk == "d2":
        _uruchom(
            ctx,
            [_program("d2", "Rysowanie diagramów D2"), "--pad", "40", str(zrodlo), str(svg)],
            zrodlo.parent,
        )
    else:
        plantuml = _program("plantuml", "Rysowanie diagramów UML")
        _uruchom(ctx, [plantuml, "-tsvg", "-charset", "UTF-8", str(zrodlo)], zrodlo.parent)
        # „@startuml Nazwa” nadaje plikowi wynikowemu tę nazwę zamiast nazwy źródła.
        inne = [plik for plik in zrodlo.parent.glob("*.svg") if plik != svg]
        if not svg.is_file() and inne:
            inne[0].rename(svg)
    if not svg.is_file():
        raise ToolError("Silnik nie zapisał diagramu — sprawdź składnię kodu.")
    return svg


def _podglad(sciezka: Path) -> list[bytes]:
    """Podgląd wyniku dla modelu: z PNG wprost, z PDF pierwsza strona."""
    if sciezka.suffix == ".png":
        return [image_preview(Image.open(sciezka), PODGLAD)]
    with pymupdf.open(sciezka) as dokument:
        return [image_preview(render_pdf_page(dokument, 0, PODGLAD), PODGLAD)]


@registry.register(
    "render_diagram",
    """Rysuje diagram z opisu tekstowego: schemat procesu, architekturę systemu, przepływ
decyzji, diagram sekwencji, harmonogram Gantta, mapę myśli, oś czasu, pełny UML. Kod piszesz
w D2, Mermaid albo PlantUML; układ, strzałki i odstępy silnik liczy sam, więc wynik jest
czytelny i łatwy do poprawienia. Wynik: SVG, PNG albo PDF. Grafikę ilustracyjną (logo, plakat,
infografikę z rysunkami) projektuje design_vector.""",
    DiagramInput,
)
def render_diagram(ctx: ToolContext, args: DiagramInput) -> ToolResult:
    if not piaskownica.dostepna():
        raise ToolError(
            "Rysowanie diagramu wymaga piaskownicy, a ta nie działa na tym serwerze. "
            "Zgłoś to — do czasu naprawy diagramu nie narysuję."
        )
    katalog = ctx.output_path("diagram").parent
    nazwa = bezpieczna_nazwa(args.nazwa, "diagram")
    zrodlo = katalog / f"{nazwa}{ROZSZERZENIA[args.jezyk]}"
    zrodlo.write_text(args.kod, encoding="utf-8")
    cel = katalog / f"{nazwa}.{args.format_wyniku}"
    podglad = cel if args.format_wyniku != "svg" else katalog / f"{nazwa}-podglad.png"
    ctx.progress(f"Rysowanie diagramu ({args.jezyk})…")

    if args.jezyk == "mermaid":
        _mermaid(ctx, zrodlo, cel)
        if podglad != cel:
            _mermaid(ctx, zrodlo, podglad)
    else:
        svg = _wektor(ctx, args.jezyk, zrodlo)
        if cel != svg:
            _z_svg(ctx, svg, cel)
        if podglad != cel:
            _z_svg(ctx, svg, podglad)
    if not cel.is_file():
        raise ToolError("Silnik nie zapisał diagramu — sprawdź składnię kodu.")
    rozmiar_kb = round(cel.stat().st_size / 1024, 1)
    return ToolResult(
        {"plik": cel.name, "jezyk": args.jezyk, "format": args.format_wyniku, "rozmiar_kb": rozmiar_kb},
        f"Diagram {args.jezyk}: {cel.name} ({rozmiar_kb} KB)",
        images=_podglad(podglad) if podglad.is_file() else [],
        files=[OutputFile(cel, cel.name, f"Diagram ({args.jezyk})")],
    )


__all__ = ["render_diagram"]
