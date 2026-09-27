"""Wykończenie przed publikacją: mastering nagrania i plik PDF dla drukarni.

Oba narzędzia stoją na nakładkach serwera z 24 września 2026, w które wbudowano
ustawienia zawodowe:

* ``danaco-mastering`` — głośność platformy (Spotify i YouTube −14 LUFS, podcast −16,
  emisja −23 według EBU R128) przy true peak ≤ −1 dBTP, opcjonalnie dopasowanie barwy
  do utworu wzorcowego (Matchering), z raportem pomiarów przed i po;
* ``danaco-druk`` — PDF/X-4 albo X-1a z profilem CMYK drukarni (FOGRA39, FOGRA51, FOGRA52),
  TrimBox i BleedBox ze spadu oraz kontrola: osadzone kroje, rozdzielczość obrazów.

Obie nakładki kończą się kodem 2, gdy raport ma uwagi — plik i tak powstaje, a uwagi są
dla użytkownika najważniejszą częścią wyniku, więc kod 2 nie jest tu błędem.

Plik do druku przechodzi przez Ghostscript, czyli interpreter języka, w którym zapisany
jest PDF od użytkownika. Dlatego ``danaco-druk`` pracuje w piaskownicy bez sieci, z kopią
pliku w katalogu roboczym — jak renderowanie scen w ``animacja.py``.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any, Literal

import pymupdf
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
from nexus.tools.common import file_kind, render_pdf_page, with_suffix

#: Kod wyjścia nakładek oznaczający „raport ma uwagi, plik powstał”.
KOD_UWAG = 2
CZAS_MASTERINGU = 900
CZAS_DRUKU = 600
PODGLAD_STRONY = 1024


def _program(nazwa: str, czego_dotyczy: str) -> str:
    """Ścieżka polecenia serwera albo błąd zrozumiały dla użytkownika."""
    sciezka = shutil.which(nazwa)
    if not sciezka:
        raise ToolError(f"{czego_dotyczy} jest niedostępne na tym serwerze.")
    return sciezka


def _raport(plik: Path) -> dict[str, Any]:
    """Raport ``.json`` zapisany przez nakładkę obok wyniku."""
    try:
        dane = json.loads(plik.with_suffix(".json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as blad:
        raise ToolError(f"Program nie zapisał raportu dla {plik.name}.") from blad
    return dane if isinstance(dane, dict) else {}


# --- mastering ---------------------------------------------------------------------------------

UWAGA_POZA_NORMA = (
    "Nagranie nie osiągnęło normy bez zniekształceń — sprawdź miks (za cichy albo przesterowany)."
)
CELE_MASTERINGU = {
    "spotify": "Spotify: −14 LUFS, true peak ≤ −1 dBTP",
    "youtube": "YouTube: −14 LUFS, true peak ≤ −1 dBTP",
    "podcast": "podcast: −16 LUFS, true peak ≤ −1 dBTP",
    "emisja": "emisja (EBU R128): −23 LUFS, true peak ≤ −1 dBTP",
}


class MasteringInput(ToolInput):
    file_id: str = Field(
        description="Nagranie do masteringu: miks utworu, podcast, lektor, ścieżka filmu (z filmu "
        "brany jest dźwięk)."
    )
    cel: Literal["spotify", "youtube", "podcast", "emisja"] = Field(
        "spotify",
        description="Gdzie trafi nagranie: spotify i youtube −14 LUFS, podcast −16 LUFS, emisja "
        "radiowa i telewizyjna −23 LUFS (EBU R128).",
    )
    wzorzec_file_id: str | None = Field(
        None,
        description="Utwór wzorcowy (file_id), do którego dopasować barwę i dynamikę — np. poprzedni "
        "singiel wykonawcy albo utwór, który ma brzmieć podobnie.",
    )
    dystrybucja: bool = Field(
        False,
        description="true = 44,1 kHz / 16 bit z ditheringiem, jak chcą dystrybutorzy muzyki; "
        "domyślnie 48 kHz / 24 bit.",
    )
    format_wyniku: Literal["wav", "flac", "mp3"] = Field(
        "wav", description="wav i flac — bezstratnie, do wysyłki i archiwum; mp3 — do odsłuchu."
    )


def _na_wav(ctx: ToolContext, zrodlo: Path, cel: Path) -> Path:
    """Ścieżka dźwiękowa jako WAV 48 kHz / 24 bit — Matchering nie czyta kontenerów wideo."""
    ctx.run_command(
        [
            "ffmpeg",
            "-hide_banner",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(zrodlo),
            "-vn",
            "-ar",
            "48000",
            "-c:a",
            "pcm_s24le",
            str(cel),
        ],
        timeout=600,
    )
    return cel


def _nagranie(ctx: ToolContext, file_id: str) -> tuple[str, Path]:
    plik = ctx.file(file_id)
    if file_kind(plik) not in {"audio", "video"}:
        raise ToolError(f"{plik.name} nie jest nagraniem dźwiękowym ani filmem.")
    return plik.name, plik.path


@registry.register(
    "master_audio",
    """Robi mastering nagrania pod platformę docelową: wyrównuje głośność do normy
(Spotify i YouTube −14 LUFS, podcast −16, radio i telewizja −23 według EBU R128), pilnuje
szczytów (true peak ≤ −1 dBTP) i podaje raport pomiarów przed i po. Może dopasować barwę
i dynamikę do utworu wzorcowego. Stosuj przed publikacją piosenki, podcastu, lektora albo
ścieżki filmu. Samo przycięcie czy zmiana formatu to media_process.""",
    MasteringInput,
)
def master_audio(ctx: ToolContext, args: MasteringInput) -> ToolResult:
    program = _program("danaco-mastering", "Mastering nagrań")
    nazwa, sciezka = _nagranie(ctx, args.file_id)
    katalog = ctx.output_path("master").parent
    wejscie = _na_wav(ctx, sciezka, katalog / "wejscie.wav")
    master = katalog / with_suffix(nazwa, ".wav", "_master")
    polecenie = [program, str(wejscie), "--cel", args.cel, "-o", str(master)]
    if args.wzorzec_file_id:
        _nazwa_wzorca, sciezka_wzorca = _nagranie(ctx, args.wzorzec_file_id)
        polecenie += ["--wzorzec", str(_na_wav(ctx, sciezka_wzorca, katalog / "wzorzec.wav"))]
    if args.dystrybucja:
        polecenie.append("--dystrybucja")
    ctx.progress(f"Mastering: {nazwa} ({CELE_MASTERINGU[args.cel]})…")
    ctx.run_command(polecenie, timeout=CZAS_MASTERINGU, accepted_codes=(0, KOD_UWAG))
    if not master.is_file():
        raise ToolError(f"Mastering {nazwa} nie dał pliku wynikowego.")
    raport = _raport(master)

    wynik = master
    if args.format_wyniku != "wav":
        wynik = master.with_suffix(f".{args.format_wyniku}")
        kodek = ["-b:a", "320k"] if args.format_wyniku == "mp3" else ["-c:a", "flac"]
        ctx.run_command(
            ["ffmpeg", "-hide_banner", "-y", "-loglevel", "error", "-i", str(master), *kodek, str(wynik)],
            timeout=600,
        )
    zgodny = bool(raport.get("zgodny"))
    return ToolResult(
        {
            "plik": wynik.name,
            "cel": CELE_MASTERINGU[args.cel],
            "przed": raport.get("przed"),
            "po": raport.get("po"),
            "zgodny_z_norma": zgodny,
            "uwaga": "" if zgodny else UWAGA_POZA_NORMA,
        },
        f"Mastering: {nazwa} → {CELE_MASTERINGU[args.cel]}" + ("" if zgodny else " (poza normą)"),
        files=[OutputFile(wynik, wynik.name, f"Master: {CELE_MASTERINGU[args.cel]}")],
    )


# --- plik dla drukarni -------------------------------------------------------------------------

PROFILE_DRUKU = {
    "fogra39": "ISO Coated v2 (FOGRA39) — papier powlekany",
    "pso-coated": "PSO Coated, ISO 12647-2:2013 — papier powlekany",
    "pso-uncoated": "PSO Uncoated, ISO 12647-2:2013 — papier niepowlekany",
}


class DrukInput(ToolInput):
    file_id: str = Field(
        description="PDF do druku. Jeśli projekt ma tło albo zdjęcia do krawędzi, plik musi już mieć "
        "naddatek na spad (format netto + 2 × spad)."
    )
    profil: Literal["fogra39", "pso-coated", "pso-uncoated"] = Field(
        "fogra39",
        description="Profil barw drukarni: fogra39 — najczęstszy dla papieru powlekanego; pso-coated — "
        "powlekany według nowszej normy ISO 12647-2:2013; pso-uncoated — papier niepowlekany. "
        "Gdy drukarnia podała profil, użyj jej.",
    )
    standard: Literal["pdfx4", "pdfx1a"] = Field(
        "pdfx4",
        description="pdfx4 — współczesny, zachowuje przezroczystości; pdfx1a — gdy drukarnia wprost go żąda.",
    )
    spad_mm: float = Field(3.0, ge=0, le=10, description="Spad zawarty w pliku, w milimetrach (zwykle 3).")
    min_ppi: int = Field(300, ge=150, le=600, description="Najniższa dopuszczalna rozdzielczość zdjęć.")
    tylko_kontrola: bool = Field(
        False, description="true = sam raport bez tworzenia pliku — do sprawdzenia pliku od grafika."
    )


def _polecenie_druku(program: str, argumenty: list[str], katalog: Path) -> list[str]:
    """Polecenie nakładki druku: w piaskownicy bez sieci, gdy ta działa na serwerze."""
    if not piaskownica.dostepna():
        return [program, *argumenty]
    srodowisko = piaskownica.srodowisko({"HOME": str(katalog), "TMPDIR": str(katalog)})
    return piaskownica.polecenie(
        piaskownica.znajdz_bwrap(),
        [program, *argumenty],
        cwd=katalog,
        zapis=(katalog,),
        siec=False,
        srodowisko_procesu=srodowisko,
    )


def _podglad_pdf(sciezka: Path) -> list[bytes]:
    """Podgląd pierwszej strony — barwy po przejściu do CMYK warto obejrzeć."""
    try:
        with pymupdf.open(sciezka) as dokument:
            return [image_preview(render_pdf_page(dokument, 0, PODGLAD_STRONY), PODGLAD_STRONY)]
    except (RuntimeError, ValueError, IndexError):
        return []


@registry.register(
    "print_ready_pdf",
    """Przygotowuje PDF dla drukarni: zamienia barwy na CMYK z profilem drukarni (FOGRA39,
FOGRA51, FOGRA52), zapisuje PDF/X-4 albo PDF/X-1a, ustawia pola spadu i przycięcia (TrimBox,
BleedBox) i sprawdza plik: osadzenie krojów, rozdzielczość zdjęć, profil wyjściowy. Może też
tylko skontrolować plik od grafika. Stosuj do ulotki, plakatu, wizytówki, katalogu, etykiety
— gdy plik idzie do drukarni offsetowej albo cyfrowej. Sam skład dokumentu robi typeset_document,
projekt graficzny design_vector.""",
    DrukInput,
)
def print_ready_pdf(ctx: ToolContext, args: DrukInput) -> ToolResult:
    program = _program("danaco-druk", "Przygotowanie pliku do druku")
    plik = ctx.file(args.file_id)
    if file_kind(plik) != "pdf":
        raise ToolError(f"{plik.name} nie jest plikiem PDF — najpierw zapisz projekt jako PDF.")
    katalog = ctx.output_path("druk").parent
    # Kopia w katalogu roboczym: magazyn plików nie jest widoczny w piaskownicy.
    wejscie = katalog / "wejscie.pdf"
    shutil.copyfile(plik.path, wejscie)
    wspolne = ["--ppi", str(args.min_ppi)]

    if args.tylko_kontrola:
        polecenie = _polecenie_druku(program, [str(wejscie), "--tylko-kontrola", *wspolne], katalog)
        ctx.progress(f"Kontrola pliku do druku: {plik.name}…")
        wynik = ctx.run_command(polecenie, timeout=CZAS_DRUKU, cwd=katalog, accepted_codes=(0, KOD_UWAG))
        try:
            raport = json.loads(wynik.stdout)
        except ValueError as blad:
            raise ToolError("Kontrola pliku nie zwróciła raportu.") from blad
        uwagi = list(raport.get("uwagi") or [])
        return ToolResult(
            {
                "plik": plik.name,
                "uwagi": uwagi,
                "wersja_pdf": raport.get("wersja_pdf"),
                "gotowy_do_druku": not uwagi,
            },
            f"Kontrola do druku: {plik.name} — " + (f"uwag: {len(uwagi)}" if uwagi else "bez uwag"),
            images=_podglad_pdf(wejscie),
        )

    cel = katalog / with_suffix(plik.name, ".pdf", "_druk")
    argumenty = [str(wejscie), "-o", str(cel), "--profil", args.profil]
    argumenty += ["--pdfx", "4" if args.standard == "pdfx4" else "1", "--spad", f"{args.spad_mm:g}", *wspolne]
    polecenie = _polecenie_druku(program, argumenty, katalog)
    ctx.progress(f"Plik do druku: {plik.name} ({PROFILE_DRUKU[args.profil]})…")
    ctx.run_command(polecenie, timeout=CZAS_DRUKU, cwd=katalog, accepted_codes=(0, KOD_UWAG))
    if not cel.is_file():
        raise ToolError(f"Nie powstał plik do druku z {plik.name}.")
    raport = _raport(cel)
    uwagi = list(raport.get("uwagi") or [])
    return ToolResult(
        {
            "plik": cel.name,
            "standard": raport.get("pdfx"),
            "profil": PROFILE_DRUKU[args.profil],
            "spad_mm": args.spad_mm,
            "uwagi": uwagi,
            "gotowy_do_druku": not uwagi,
            "zastrzezenie": "Otwartego walidatora PDF/X nie ma — ostateczną kontrolę robi drukarnia.",
        },
        f"Plik do druku: {cel.name}" + (f" — uwag: {len(uwagi)}" if uwagi else ""),
        images=_podglad_pdf(cel),
        files=[
            OutputFile(cel, cel.name, f"PDF do druku ({raport.get('pdfx') or args.standard}, {args.profil})")
        ],
    )


__all__ = ["master_audio", "print_ready_pdf"]
