"""Generowanie od zera: obraz z opisu, utwór muzyczny i nagranie lektorskie.

Do 24 września 2026 serwer umiał materiał przerabiać, ale nie tworzyć. Tego dnia doszły
modele i nakładki ``danaco-*``, które na tym procesorze dają wynik na poziomie zlecenia:

* ``danaco-obraz`` — Z-Image-Turbo, FLUX.2 klein 4B (z obrazem wzorcowym), Qwen-Image,
* ``danaco-muzyka`` — ACE-Step 1.5: piosenka z polskim wokalem albo podkład,
* ``danaco-lektor`` — Chatterbox Multilingual: polski lektor, liczby i daty czytane słownie.

Żadna nie miała narzędzia, więc dla agenta nie istniały. Trzy zasady wspólne:

* **Jeden ciężki model naraz** (``common.ciezki_model``) — następne zlecenie czeka
  w kolejce, zamiast wypchnąć usługi serwera z pamięci.
* **Licencja sprawdzana na wyniku.** Nakładka zapisuje obok pliku ``.json`` z licencją wag.
  Produkt jest sprzedawany, a serwer trzyma też modele niekomercyjne (SDXL-Turbo, głosy
  Piper dostrojone z „lessac”), więc wynik spoza ``LICENCJE_KOMERCYJNE`` nie trafia do
  użytkownika — nawet gdyby ktoś podmienił model w nakładce.
* **Oznaczenie treści AI** — wynik mówi wprost, że powstał w generatorze (art. 50 AI Act).

Klonowania głosu (``danaco-lektor --glos``) świadomie tu nie ma: wymaga pisemnej zgody
właściciela głosu, a produkt nie ma jeszcze miejsca, w którym by ją odebrał i przechował.
"""

from __future__ import annotations

import json
import os
import random
import re
import shutil
from pathlib import Path
from typing import Any, Literal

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
from nexus.tools.common import bezpieczna_nazwa, ciezki_model, file_kind, open_image

PODGLAD = 1024
OZNACZENIE_AI = "Treść wygenerowana przez AI — przy publikacji trzeba ją tak oznaczyć (art. 50 AI Act)."
#: Licencje wag, pod którymi wynik wolno oddać klientowi (początek napisu w metadanych nakładki).
LICENCJE_KOMERCYJNE = ("MIT", "Apache-2.0", "Apache 2.0", "BSD", "CC0", "CC-BY-4.0")
#: Sformułowania, które przekreślają licencję, choćby zaczynała się od dozwolonej nazwy.
ZASTRZEZENIA_LICENCJI = ("niekomerc", "non-commercial", "noncommercial", "wyklucza", "-nc")

MODELE_OBRAZU = {"z-image": "Z-Image-Turbo", "klein": "FLUX.2 klein 4B", "qwen": "Qwen-Image-2512"}
KADRY = {
    "1:1": (1, 1),
    "4:5": (4, 5),
    "3:4": (3, 4),
    "2:3": (2, 3),
    "9:16": (9, 16),
    "16:9": (16, 9),
    "3:2": (3, 2),
    "4:3": (4, 3),
}
DLUZSZY_BOK = {"szkic": 512, "standard": 768, "duzy": 1024}
#: Limit jednego wariantu. Pomiary z 27.09.2026 na obciążonym serwerze: Z-Image 512² w 2 min 45 s,
#: FLUX.2 klein ze wzorcem 512² w 2 min 10 s, Qwen-Image 512² w 12 min 10 s (18 GB pamięci);
#: plan instalacji podaje 768² w 3–9 min. Mnożnik Qwen zostawia limitowi zapas 2,5×.
CZAS_WARIANTU = {"szkic": 600, "standard": 1200, "duzy": 2100}
MNOZNIK_QWEN = 3
#: Razem z kolejką (20 min) mieści się w limicie wywołania narzędzia (90 min).
CZAS_OBRAZOW_MAX = 60 * 60
#: Obraz wzorcowy jest zmniejszany: model i tak pracuje w rozmiarze wyniku, a zdjęcie
#: z aparatu (24 Mpx) wydłużałoby kodowanie wzorca o minuty.
WZORZEC_MAX = 1024

#: Pomiar z 27.09.2026 (ACE-Step 1.5 turbo): 10 s utworu w 24 s, 60 s z wokalem w 73 s.
#: Limit ma kilkukrotny zapas na serwer obciążony innymi zleceniami.
CZAS_MUZYKI_STALY = 240
CZAS_MUZYKI_NA_SEKUNDE = 4
CZAS_MUZYKI_MAX = 60 * 60
TONACJA = re.compile(r"^[A-G](#|b)? (major|minor)$")

#: Pomiar z 27.09.2026 (Chatterbox na CPU): dwa zdania w 20–33 s razem z wczytaniem modelu.
CZAS_LEKTORA_STALY = 180
CZAS_LEKTORA_NA_ZNAK = 0.5


def _program(nazwa: str, czego_dotyczy: str) -> str:
    """Ścieżka polecenia serwera albo błąd zrozumiały dla użytkownika."""
    sciezka = shutil.which(nazwa)
    if not sciezka:
        raise ToolError(f"{czego_dotyczy} jest niedostępne na tym serwerze.")
    return sciezka


def licencja_komercyjna(opis: str) -> bool:
    """Czy licencja wag zapisana przez nakładkę pozwala oddać wynik klientowi."""
    tekst = (opis or "").strip()
    if any(zastrzezenie in tekst.lower() for zastrzezenie in ZASTRZEZENIA_LICENCJI):
        return False
    return tekst.startswith(LICENCJE_KOMERCYJNE)


def _metadane(plik: Path) -> dict[str, Any]:
    """Plik ``.json``, który nakładka zapisuje obok wyniku (model, ziarno, licencja)."""
    sciezka = plik.with_suffix(".json")
    try:
        dane = json.loads(sciezka.read_text(encoding="utf-8"))
    except (OSError, ValueError) as blad:
        raise ToolError(
            f"Program nie zapisał opisu wyniku {plik.name} — nie wiem, z jakiego modelu pochodzi."
        ) from blad
    return dane if isinstance(dane, dict) else {}


def _pilnuj_licencji(licencja: str, pliki: list[Path]) -> None:
    """Usuwa wynik i zgłasza błąd, gdy model ma licencję niedopuszczającą sprzedaży."""
    if licencja_komercyjna(licencja):
        return
    for plik in pliki:
        plik.unlink(missing_ok=True)
    raise ToolError(
        "Model, którego użył program serwera, ma licencję niedopuszczającą użycia komercyjnego "
        f"({licencja or 'licencja nieznana'}). Wyniku nie oddaję — zgłoś to administratorowi."
    )


def _dlugosc(ctx: ToolContext, plik: Path) -> float:
    """Długość nagrania w sekundach (ffprobe)."""
    wynik = ctx.run_command(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(plik)],
        timeout=60,
    )
    try:
        return round(float(wynik.stdout.strip()), 1)
    except ValueError as blad:
        raise ToolError(f"Nie udało się zmierzyć długości nagrania {plik.name}.") from blad


def _na_mp3(ctx: ToolContext, zrodlo: Path) -> Path:
    """Kopia nagrania w MP3 320 kb/s obok źródła."""
    cel = zrodlo.with_suffix(".mp3")
    ctx.run_command(
        ["ffmpeg", "-hide_banner", "-y", "-loglevel", "error", "-i", str(zrodlo), "-b:a", "320k", str(cel)],
        timeout=600,
    )
    return cel


# --- obraz z opisu ----------------------------------------------------------------------------


class ObrazInput(ToolInput):
    opis: str = Field(
        min_length=3,
        max_length=2000,
        description="Opis obrazu PO ANGIELSKU: temat, kompozycja, plan, światło, styl, obiektyw, "
        "nastrój, tło. Bez napisów w obrazie.",
    )
    kadr: Literal["1:1", "4:5", "3:4", "2:3", "9:16", "16:9", "3:2", "4:3"] = Field(
        "1:1",
        description="Proporcje: 1:1 i 4:5 — post, 9:16 — rolka i relacja, 16:9 — baner, miniatura "
        "filmu, slajd; 3:2 i 4:3 — zdjęcie.",
    )
    rozmiar: Literal["szkic", "standard", "duzy"] = Field(
        "standard",
        description="Dłuższy bok: szkic 512 px (ok. 3 min — do sprawdzenia kompozycji), standard 768 px "
        "(3–9 min), duzy 1024 px (do kilkunastu minut, jeden wariant na zlecenie). Jeszcze większy "
        "wynik daje potem upscale_image.",
    )
    warianty: int = Field(
        1,
        ge=1,
        le=4,
        description="Ile wersji do wyboru; każda liczy się osobno. Szkic do 4, standard do 3, duzy 1.",
    )
    wzorce: list[str] = Field(
        default_factory=list,
        max_length=3,
        description="Obrazy wzorcowe (file_id), np. zdjęcie produktu do osadzenia w nowej scenie "
        "albo postać do zachowania. Opis mówi wtedy, co zrobić ze wzorcem.",
    )
    szybko: bool = Field(
        False,
        description="true = szybszy model (ok. dwa razy szybciej), mniej fotorealistyczny — do szkiców "
        "i ilustracji.",
    )
    napis_w_scenie: bool = Field(
        False,
        description="true tylko wtedy, gdy krótki napis PO ANGIELSKU jest częścią sceny (szyld, etykieta). "
        "Model jest wtedy ok. czterech razy wolniejszy (szkic ok. 12 min): szkic do 2 wariantów, standard 1, "
        "duzy niedostępny. "
        "Polskich napisów nie generuj — nakładaj je potem w design_compose.",
    )
    ziarno: int | None = Field(
        None,
        ge=0,
        le=2**31 - 1,
        description="Ziarno z wcześniejszego wyniku — powtarza kompozycję, gdy zmieniasz tylko opis "
        "albo rozmiar.",
    )
    nazwa: str = Field("obraz", max_length=60, description="Nazwa pliku wynikowego bez rozszerzenia.")


def wymiary_obrazu(kadr: str, rozmiar: str) -> tuple[int, int]:
    """Szerokość i wysokość: dłuższy bok z rozmiaru, oba boki podzielne przez 16 (wymóg modeli)."""
    a, b = KADRY[kadr]
    dluzszy = DLUZSZY_BOK[rozmiar]
    krotszy = max(256, round(dluzszy * min(a, b) / max(a, b) / 16) * 16)
    return (dluzszy, krotszy) if a >= b else (krotszy, dluzszy)


def model_obrazu(args: ObrazInput) -> str:
    """Model nakładki dobrany do celu: wzorzec, napis w scenie, tempo, fotorealizm."""
    if args.wzorce:
        return "klein"
    if args.napis_w_scenie:
        return "qwen"
    return "klein" if args.szybko else "z-image"


def _wzorzec(ctx: ToolContext, file_id: str, katalog: Path, numer: int) -> Path:
    """Obraz wzorcowy zmniejszony do ``WZORZEC_MAX`` i zapisany jako PNG obok wyników."""
    plik = ctx.file(file_id)
    if file_kind(plik) != "image":
        raise ToolError(f"{plik.name} nie jest obrazem — wzorcem może być tylko zdjęcie albo grafika.")
    obraz = open_image(plik.path).convert("RGB")
    obraz.thumbnail((WZORZEC_MAX, WZORZEC_MAX), Image.Resampling.LANCZOS)
    # Osobny katalog: nazwa wyniku wybrana w rozmowie nie może nadpisać wzorca.
    (katalog / "wzorce").mkdir(exist_ok=True)
    cel = katalog / "wzorce" / f"wzorzec-{numer}.png"
    obraz.save(cel)
    return cel


@registry.register(
    "generate_image",
    """Tworzy obraz z opisu: zdjęcie produktu, scenę lifestyle, tło, ilustrację, grafikę
koncepcyjną. Może osadzić w nowej scenie przedmiot albo postać z obrazu wzorcowego użytkownika.
Liczy na procesorze serwera: szkic ok. 3 min, standard 3–9 min na wariant, dlatego zacznij od
szkicu i jednego wariantu. Opis pisz po angielsku; polskich napisów nie generuj w obrazie
— nakładaj je potem w design_compose. Zanim wygenerujesz, sprawdź, czy nie wystarczy materiał
z biblioteki (asset_library) albo zdjęcie użytkownika. Wynik to PNG z oznaczeniem treści AI.""",
    ObrazInput,
)
def generate_image(ctx: ToolContext, args: ObrazInput) -> ToolResult:
    program = _program("danaco-obraz", "Generowanie obrazów")
    model = model_obrazu(args)
    if model == "qwen" and args.warianty > 2:
        raise ToolError(
            "Obraz z napisem w scenie liczy się ok. czterech razy dłużej — zamów najwyżej 2 warianty."
        )
    szerokosc, wysokosc = wymiary_obrazu(args.kadr, args.rozmiar)
    czas = CZAS_WARIANTU[args.rozmiar] * (MNOZNIK_QWEN if model == "qwen" else 1)
    if czas * args.warianty > CZAS_OBRAZOW_MAX:
        raise ToolError(
            f"{args.warianty} warianty w rozmiarze „{args.rozmiar}” nie zmieszczą się w czasie jednego "
            "zlecenia. Zamów mniej wariantów albo mniejszy rozmiar, a wybrany powiększ upscale_image."
        )
    katalog = ctx.output_path("obraz").parent
    wzorce = [_wzorzec(ctx, file_id, katalog, numer) for numer, file_id in enumerate(args.wzorce, 1)]
    nazwa = bezpieczna_nazwa(args.nazwa, "obraz")

    wyniki: list[OutputFile] = []
    podglady: list[bytes] = []
    warianty: list[dict[str, Any]] = []
    licencja = ""
    with ciezki_model(ctx, "Generowanie obrazu"):
        for numer in range(1, args.warianty + 1):
            ctx.check_cancelled()
            ziarno = args.ziarno + numer - 1 if args.ziarno is not None else random.randint(1, 2**31 - 1)
            cel = katalog / (f"{nazwa}.png" if args.warianty == 1 else f"{nazwa}_{numer}.png")
            ctx.progress(f"Obraz {numer} z {args.warianty}: {szerokosc}×{wysokosc}, {MODELE_OBRAZU[model]}…")
            polecenie = [program, "--model", model, "-W", str(szerokosc), "-H", str(wysokosc)]
            polecenie += ["--ziarno", str(ziarno), "-o", str(cel)]
            for wzorzec in wzorce:
                polecenie += ["--ref", str(wzorzec)]
            # „--” oddziela opcje od opisu: opis zaczynający się od myślnika nie jest opcją.
            ctx.run_command([*polecenie, "--", args.opis], timeout=czas)
            if not cel.is_file():
                raise ToolError(f"Generator nie zapisał wariantu {numer}.")
            licencja = str(_metadane(cel).get("licencja_wag") or "")
            _pilnuj_licencji(licencja, [cel])
            wyniki.append(OutputFile(cel, cel.name, f"Obraz z opisu, wariant {numer} (AI)"))
            podglady.append(image_preview(Image.open(cel), PODGLAD))
            warianty.append({"plik": cel.name, "ziarno": ziarno})
    return ToolResult(
        {
            "model": MODELE_OBRAZU[model],
            "rozmiar": f"{szerokosc}×{wysokosc}",
            "warianty": warianty,
            "licencja_wag": licencja,
            "oznaczenie": OZNACZENIE_AI,
        },
        f"Obraz z opisu: {len(wyniki)} wariant(y) {szerokosc}×{wysokosc}",
        images=podglady,
        files=wyniki,
    )


# --- muzyka --------------------------------------------------------------------------------


class MuzykaInput(ToolInput):
    styl: str = Field(
        min_length=3,
        max_length=600,
        description="Styl PO ANGIELSKU: gatunek, instrumenty, rodzaj wokalu, nastrój, tempo słownie, "
        "np. 'upbeat Polish pop, acoustic guitar, female vocal, warm summer mood'.",
    )
    tekst: str = Field(
        "",
        max_length=4000,
        description="Tekst piosenki (po polsku albo w języku wokalu) ze znacznikami [verse], [chorus], "
        "[bridge], [outro]. Pusty tylko dla utworu instrumentalnego.",
    )
    instrumentalny: bool = Field(False, description="true = bez wokalu: podkład, dżingiel, tło do filmu.")
    sekundy: int = Field(60, ge=10, le=240, description="Długość utworu w sekundach.")
    tempo_bpm: int | None = Field(None, ge=40, le=220, description="Tempo; puste = model dobiera sam.")
    tonacja: str = Field(
        "", max_length=12, description="Np. 'A minor', 'G major'; pusta = model dobiera sam."
    )
    jezyk_wokalu: str = Field("pl", pattern=r"^[a-z]{2}$", description="Kod języka wokalu, np. pl, en.")
    warianty: int = Field(1, ge=1, le=3, description="Ile wersji do wyboru.")
    format_wyniku: Literal["mp3", "wav"] = Field(
        "mp3", description="mp3 — do odsłuchu i wysyłki; wav (48 kHz / 24 bit) — do masteringu i montażu."
    )
    nazwa: str = Field("utwor", max_length=60, description="Nazwa pliku wynikowego bez rozszerzenia.")


@registry.register(
    "generate_music",
    """Komponuje utwór z opisu stylu: piosenkę z wokalem po polsku (albo w innym języku),
podkład instrumentalny, dżingiel, tło do filmu lub podcastu (ACE-Step 1.5). Styl opisujesz
po angielsku, tekst piosenki piszesz ze znacznikami [verse], [chorus], [bridge]. Minuta utworu
to ok. 1–2 min pracy serwera. Gotowe podkłady z biblioteki (asset_library, dział media) są
szybsze — generuj, gdy użytkownik chce czegoś własnego. Przed publikacją przepuść wynik przez
master_audio. Wynik ma oznaczenie treści AI.""",
    MuzykaInput,
)
def generate_music(ctx: ToolContext, args: MuzykaInput) -> ToolResult:
    program = _program("danaco-muzyka", "Komponowanie muzyki")
    if not args.instrumentalny and not args.tekst.strip():
        raise ToolError("Piosenka potrzebuje tekstu — napisz go albo ustaw instrumentalny = true.")
    tonacja = args.tonacja.strip()
    if tonacja and not TONACJA.match(tonacja):
        raise ToolError("Tonację podaj jak 'A minor' albo 'F# major'.")
    czas = min(CZAS_MUZYKI_MAX, (CZAS_MUZYKI_STALY + CZAS_MUZYKI_NA_SEKUNDE * args.sekundy) * args.warianty)
    katalog = ctx.output_path("utwor").parent
    nazwa = bezpieczna_nazwa(args.nazwa, "utwor")
    polecenie = [program, "--model", "turbo", "-s", str(args.sekundy), "--jezyk", args.jezyk_wokalu]
    polecenie += ["--warianty", str(args.warianty)]
    if args.instrumentalny:
        polecenie.append("--instrumental")
    else:
        plik_tekstu = katalog / "tekst.txt"
        plik_tekstu.write_text(args.tekst.strip(), encoding="utf-8")
        polecenie += ["--tekst", str(plik_tekstu)]
    if args.tempo_bpm:
        polecenie += ["--bpm", str(args.tempo_bpm)]
    if tonacja:
        polecenie += ["--tonacja", tonacja]
    wav = katalog / f"{nazwa}.wav"
    polecenie += ["-o", str(wav)]

    with ciezki_model(ctx, "Komponowanie muzyki"):
        ctx.progress(f"Komponowanie: {args.sekundy} s, wariantów: {args.warianty}…")
        ctx.run_command([*polecenie, "--", args.styl], timeout=czas)

    zrodla = (
        [wav] if args.warianty == 1 else [katalog / f"{nazwa}_{n}.wav" for n in range(1, args.warianty + 1)]
    )
    wyniki: list[OutputFile] = []
    utwory: list[dict[str, Any]] = []
    licencja = ""
    for numer, zrodlo in enumerate(zrodla, 1):
        if not zrodlo.is_file():
            raise ToolError(f"Kompozytor nie zapisał wariantu {numer}.")
        meta = _metadane(zrodlo)
        licencja = str((meta.get("_danaco") or {}).get("licencja_wag") or "")
        _pilnuj_licencji(licencja, zrodla)
        wynik = _na_mp3(ctx, zrodlo) if args.format_wyniku == "mp3" else zrodlo
        wyniki.append(OutputFile(wynik, wynik.name, f"Utwór z opisu, wariant {numer} (AI)"))
        utwory.append(
            {
                "plik": wynik.name,
                "sekundy": _dlugosc(ctx, wynik),
                "tempo_bpm": meta.get("bpm"),
                "tonacja": meta.get("keyscale"),
                "ziarno": meta.get("seed"),
            }
        )
    return ToolResult(
        {
            "model": "ACE-Step 1.5 (turbo)",
            "utwory": utwory,
            "licencja_wag": licencja,
            "oznaczenie": OZNACZENIE_AI,
        },
        f"Utwór z opisu: {len(wyniki)} wariant(y), {args.sekundy} s",
        files=wyniki,
    )


# --- lektor ----------------------------------------------------------------------------------


class LektorInput(ToolInput):
    tekst: str = Field(
        min_length=1,
        max_length=4000,
        description="Tekst do przeczytania po polsku. Daty i godziny zapisz słownie w poprawnej formie "
        "(„trzeciego października”, „o dziesiątej trzydzieści”) — automat czyta je jak zwykłe liczby. "
        "Kwoty, procenty, liczby i typowe skróty rozpisuje sam. Każdy akapit zaczyna nową frazę.",
    )
    ekspresja: float = Field(
        0.5, ge=0.25, le=1.0, description="0,25 — spokojnie i rzeczowo, 0,5 — naturalnie, 1,0 — reklamowo."
    )
    pauza_s: float = Field(0.35, ge=0.1, le=1.5, description="Pauza między zdaniami w sekundach.")
    glosnosc: Literal["internet", "emisja", "bez_zmian"] = Field(
        "internet",
        description="internet — −16 LUFS (film, podcast, strona), emisja — −23 LUFS (radio, telewizja).",
    )
    rozpisz_liczby: bool = Field(True, description="false, gdy tekst ma już liczby zapisane słownie.")
    format_wyniku: Literal["wav", "mp3"] = Field(
        "wav", description="wav (48 kHz / 24 bit) — do montażu; mp3 — do odsłuchu i wysyłki."
    )
    nazwa: str = Field("lektor", max_length=60, description="Nazwa pliku wynikowego bez rozszerzenia.")


@registry.register(
    "voice_over",
    """Nagrywa lektora po polsku z tekstu: ścieżkę do filmu, spot, zapowiedź, instrukcję,
nagranie na infolinię (Chatterbox Multilingual). Kwoty, liczby i skróty czyta słownie, długi
tekst dzieli na zdania z pauzami, głośność ustawia pod internet albo emisję. Daty i godziny
zapisz słownie sam, a nazwy obce i marki tak, jak się je wymawia. Nie naśladuje głosu
konkretnej osoby. Do samego
odsłuchania długiego dokumentu jest read_document_aloud. Wynik ma oznaczenie treści AI
(niesłyszalny znak wodny w nagraniu).""",
    LektorInput,
)
def voice_over(ctx: ToolContext, args: LektorInput) -> ToolResult:
    program = _program("danaco-lektor", "Nagrywanie lektora")
    katalog = ctx.output_path("lektor").parent
    plik_tekstu = katalog / "tekst.txt"
    plik_tekstu.write_text(args.tekst.strip(), encoding="utf-8")
    wav = katalog / f"{bezpieczna_nazwa(args.nazwa, 'lektor')}.wav"
    cel = {"internet": "internet", "emisja": "emisja", "bez_zmian": "brak"}[args.glosnosc]
    polecenie = [program, "-f", str(plik_tekstu), "--silnik", "chatterbox"]
    polecenie += ["--ekspresja", f"{args.ekspresja:.2f}", "--pauza", f"{args.pauza_s:.2f}", "--cel", cel]
    if not args.rozpisz_liczby:
        polecenie.append("--bez-rozpisywania")
    # Modele leżą na dysku; bez tego biblioteka pyta serwis modeli przy każdym wczytaniu.
    srodowisko = {"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1"}
    czas = int(CZAS_LEKTORA_STALY + CZAS_LEKTORA_NA_ZNAK * len(args.tekst))

    with ciezki_model(ctx, "Nagrywanie lektora"):
        ctx.progress(f"Nagrywanie lektora: {len(args.tekst)} znaków…")
        ctx.run_command([*polecenie, "-o", str(wav)], timeout=czas, env=_srodowisko(srodowisko))

    if not wav.is_file():
        raise ToolError("Lektor nie zapisał nagrania.")
    meta = _metadane(wav)
    licencja = str(meta.get("licencja_wag") or "")
    _pilnuj_licencji(licencja, [wav])
    wynik = _na_mp3(ctx, wav) if args.format_wyniku == "mp3" else wav
    return ToolResult(
        {
            "plik": wynik.name,
            "sekundy": _dlugosc(ctx, wynik),
            "przeczytany_tekst": meta.get("tekst_po_rozpisaniu", ""),
            "licencja_wag": licencja,
            "oznaczenie": OZNACZENIE_AI,
        },
        f"Nagranie lektora: {wynik.name}",
        files=[OutputFile(wynik, wynik.name, "Nagranie lektorskie (AI)")],
    )


def _srodowisko(dodatkowe: dict[str, str]) -> dict[str, str]:
    """Środowisko procesu roboczego z dopisanymi zmiennymi."""
    return {**os.environ, **dodatkowe}


__all__ = ["generate_image", "generate_music", "licencja_komercyjna", "voice_over", "wymiary_obrazu"]
