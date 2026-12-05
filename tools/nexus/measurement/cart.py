#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/measurement/cart.py
# Responsibility:   Implements cart.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pomiar koszyka zadań wzorcowych: kredyty, koszt silnika, czas zajęcia miejsca.

Trzy kroki, każdy osobnym poleceniem:

  przygotuj — pliki wejściowe koszyka w katalogu roboczym: 10 skanów faktur, nagranie 1 h
              i dokument 10 stron po angielsku, zrobione z plików przykładowych pokazu;
  uruchom   — zadania koszyka po kolei przez API przedsionka, kluczem urządzenia konta testowego
              (konto Nexus Home); po każdym zadaniu zapisuje identyfikator przebiegu i czasy
              w pliku wyników (JSON);
  zbierz    — z bazy wyłącznie do odczytu: kredyty zgłoszone do Nexus Home, koszt i żetony przebiegu,
              czas w kolejce i zajęcia miejsca, narzędzia; tabela Markdown, na życzenie
              wpisana w dokumentacja/payments/measurement-cart.md.

Interpreter: środowisko wersji aplikacji (sqlalchemy, httpx, pymupdf, opencv, python-docx),
np. $DANACO_NEXUS_1_PROJECT_DIR/environments/staging/nexus/current/.venv/bin/python. Kolejność kroków, konto
testowe i okno czasu opisuje dokumentacja/payments/measurement-cart.md.
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import json
import os
import shutil
import statistics
import subprocess
import sys
import time
import uuid
from collections import Counter
from collections.abc import Callable, Iterable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[3]
KOSZYK = Path(__file__).with_name("cart.json")
PRZYKLADY = REPO / "services" / "nexus-api" / "nexus" / "demo" / "examples"
DOKUMENT = REPO / "docs" / "architecture" / "nexus" / "payments" / "measurement-cart.md"
TRYBY = ("agent", "tlumacz")
KONCOWE_PRZEBIEGU = frozenset({"done", "failed", "cancelled"})
ZNACZNIK_START = "<!-- wyniki-pomiaru:start -->"
ZNACZNIK_KONIEC = "<!-- wyniki-pomiaru:koniec -->"
FAKTURY = tuple(f"faktury/faktura-{numer:02d}.jpg" for numer in range(1, 11))
NAGRANIE = "nagranie-1h.mp3"
DOKUMENT_EN = "dokument-10-stron-en.docx"
#: Pliki, które tworzy krok „przygotuj” (odwołania „przygotowane:” w koszyku).
PRZYGOTOWANE = (*FAKTURY, NAGRANIE, DOKUMENT_EN)
FFMPEG_SERWERA = os.path.join(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", ""), "video/ffmpeg-9/program/bin/ffmpeg")


class BladPomiaru(RuntimeError):
    """Krok pomiaru nie mógł się wykonać (API, plik, konfiguracja)."""


def _nexus() -> None:
    """Kod aplikacji z repozytorium, gdy interpreter nie ma go w pakiecie."""
    try:
        import nexus  # noqa: F401
    except ImportError:
        sys.path.insert(0, str(REPO / "services" / "nexus-api"))


def _teraz() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


# --- koszyk -------------------------------------------------------------------------------


def wczytaj_koszyk(sciezka: Path = KOSZYK) -> dict[str, Any]:
    """Koszyk z pliku JSON, sprawdzony: unikalne identyfikatory, znane tryby i źródła plików."""
    koszyk = json.loads(sciezka.read_text(encoding="utf-8"))
    widziane: set[str] = set()
    for zadanie in koszyk["zadania"]:
        if zadanie["id"] in widziane:
            raise BladPomiaru(f"Powtórzony identyfikator zadania: {zadanie['id']}")
        widziane.add(zadanie["id"])
        if zadanie["tryb"] not in TRYBY:
            raise BladPomiaru(f"Nieznany tryb zadania {zadanie['id']}: {zadanie['tryb']}")
        if zadanie["tryb"] == "agent" and not zadanie.get("polecenie", "").strip():
            raise BladPomiaru(f"Zadanie agenta {zadanie['id']} nie ma polecenia")
        if zadanie["tryb"] == "tlumacz" and len(zadanie["pliki"]) != 1:
            raise BladPomiaru(f"Zadanie modułu Tłumacz {zadanie['id']} ma mieć dokładnie jeden plik")
        for odwolanie in zadanie["pliki"]:
            sciezka_pliku(odwolanie, Path("."))
    return koszyk


def sciezka_pliku(odwolanie: str, katalog: Path) -> Path:
    """„przyklady:nazwa” — plik pokazu w repozytorium; „przygotowane:nazwa” — z kroku przygotuj."""
    zrodlo, _, nazwa = odwolanie.partition(":")
    if zrodlo == "przyklady" and nazwa:
        return PRZYKLADY / nazwa
    if zrodlo == "przygotowane" and nazwa in PRZYGOTOWANE:
        return katalog / nazwa
    raise BladPomiaru(f"Nieznane odwołanie do pliku: {odwolanie}")


# --- przygotuj ----------------------------------------------------------------------------

SPRZEDAWCY = (
    "Przedsiębiorstwo Handlowe Żuraw Sp. z o.o., ul. Morska 14, 80-299 Gdańsk, NIP 584-10-22-118",
    "Serwis Klimatyzacji Północ s.c., ul. Łąkowa 3, 81-517 Gdynia, NIP 586-20-31-904",
    "Instalacje Wiśniewski Sp. z o.o., al. Zwycięstwa 120, 80-402 Gdańsk, NIP 957-11-48-362",
)
NABYWCY = (
    "Ćma Grzegorz Łęcki, ul. Piotrkowska 61, 90-413 Łódź",
    "Biuro Rachunkowe Żaneta Wróbel, ul. Długa 8, 31-147 Kraków",
    "Pracownia Architektoniczna Ślęzak, ul. Ogrodowa 22, 50-331 Wrocław",
    "Gabinet Stomatologiczny dr Anna Kałuża, ul. Szeroka 5, 87-100 Toruń",
    "Piekarnia Źródełko Sp. j., ul. Młyńska 17, 61-730 Poznań",
)
USLUGI = (
    ("Przegląd techniczny instalacji", 198_000),
    ("Wymiana filtrów i uszczelek", 12_600),
    ("Dojazd serwisu", 6_800),
    ("Konserwacja centrali wentylacyjnej", 89_000),
    ("Pomiar wydajności kanałów", 34_000),
    ("Czyszczenie kratek nawiewnych", 4_500),
    ("Raport z przeglądu z dokumentacją zdjęciową", 15_000),
)


def _zl(grosze: int) -> str:
    """Kwota po polsku: „1 980,00”."""
    zlote, reszta = divmod(grosze, 100)
    return f"{zlote:,}".replace(",", " ") + f",{reszta:02d}"


def tekst_faktury(numer: int) -> str:
    """Treść jednej z dziesięciu faktur koszyka: inne numery, strony, pozycje i kwoty."""
    pozycje = [USLUGI[(numer + przesuniecie) % len(USLUGI)] for przesuniecie in range(2 + numer % 3)]
    wiersze = []
    netto = 0
    for lp, (nazwa, cena) in enumerate(pozycje, start=1):
        ilosc = 1 + (numer + lp) % 3
        wartosc = ilosc * cena
        netto += wartosc
        wiersze.append(f"{lp}.  {nazwa:<44} {ilosc:>3}  {_zl(cena):>11}  {_zl(wartosc):>11}")
    vat = (netto * 23 + 50) // 100
    dzien = 1 + (numer * 3) % 27
    return "\n".join(
        [
            f"FAKTURA VAT nr FV/2026/09/{100 + numer * 7}",
            f"Sprzedawca: {SPRZEDAWCY[numer % len(SPRZEDAWCY)]}",
            f"Nabywca: {NABYWCY[numer % len(NABYWCY)]}",
            f"Data wystawienia: {dzien} września 2026 r.",
            f"Termin płatności: {dzien} października 2026 r.",
            "Sposób zapłaty: przelew, 30 dni",
            "Lp. Nazwa usługi                                  Ilość   Cena netto  Wartość netto",
            *wiersze,
            f"Razem netto: {_zl(netto)} zł",
            f"VAT 23%: {_zl(vat)} zł",
            f"Do zapłaty: {_zl(netto + vat)} zł",
            f"Rachunek: PL 21 1020 1026 0000 1102 0306 {4100 + numer:04d}",
        ]
    )


# Dokument do tłumaczenia: umowa ramowa po angielsku, ok. 10 stron A4. Akapity różnią się
# numerem, stroną i wartościami — tłumacz nie może ich scalić jako powtórzeń tego samego zdania.
AKAPITY_EN = (
    "The Supplier shall provide the Services described in Schedule {n} with the degree of skill, care "
    "and diligence reasonably expected of an experienced provider of similar services. Where the "
    "Customer identifies a defect in any deliverable, the Supplier shall remedy the defect within "
    "{dni} business days of written notice at no additional cost, unless the defect results from "
    "instructions given by the Customer or from equipment not supplied by the Supplier.",
    "Each party shall keep confidential all information disclosed by the other party under clause {n}, "
    "whether in writing, orally or by inspection, and shall not use such information for any purpose "
    "other than the performance of this Agreement. The obligations in this clause survive termination "
    "for a period of {lata} years and do not apply to information that is or becomes publicly available "
    "without breach of this Agreement.",
    "The Customer shall pay each undisputed invoice within {dni} days of receipt. Late payments bear "
    "interest at the statutory rate from the due date until the date of actual payment. The Supplier "
    "may suspend performance of the affected Services if any amount exceeding {kwota} remains unpaid "
    "for more than thirty days after a written reminder, provided that suspension is notified at least "
    "five business days in advance.",
    "The Supplier shall appoint a service manager responsible for the day-to-day coordination of work "
    "at the {miejsce} site. The service manager shall attend monthly progress meetings, keep minutes of "
    "all agreed actions, and report any risk that may delay a milestone by more than {dni} days. "
    "Replacement of the service manager requires prior written notice and a handover period.",
    "Neither party shall be liable for any delay or failure to perform caused by events beyond its "
    "reasonable control, including flood, fire, pandemic, strike or interruption of public utilities. "
    "The affected party shall notify the other party without undue delay and use reasonable efforts "
    "to mitigate the consequences. If such an event continues for more than {dni} days, either party "
    "may terminate the affected Order under clause {n}.",
    "All intellectual property rights in materials created by the Supplier specifically for the "
    "Customer under Order {n} shall pass to the Customer upon full payment of the relevant fees. The "
    "Supplier retains ownership of its pre-existing tools, templates and know-how, and grants the "
    "Customer a non-exclusive, perpetual licence to use them to the extent necessary to benefit from "
    "the deliverables.",
    "The Supplier shall maintain professional liability insurance with a sum insured of not less than "
    "{kwota} per claim for the duration of this Agreement and for {lata} years after its expiry. Upon "
    "request, the Supplier shall provide a certificate of insurance issued by the insurer. Any change "
    "of the insurance terms that reduces the cover must be notified to the Customer within {dni} days.",
    "Personal data processed by the Supplier on behalf of the Customer shall be processed only on "
    "documented instructions, in accordance with the data processing terms set out in Annex {n}. The "
    "Supplier shall ensure that persons authorised to process the data are bound by confidentiality, "
    "and shall assist the Customer in responding to requests from data subjects within {dni} days.",
    "Either party may terminate this Agreement for convenience by giving not less than {miesiace} "
    "months' written notice to the other party. Either party may terminate with immediate effect if the "
    "other party commits a material breach that is not remedied within {dni} days of a written request "
    "to do so, or if the other party becomes insolvent or enters into liquidation.",
    "Any amendment to this Agreement, including changes to the scope of the Services at the {miejsce} "
    "site, shall be made in writing and signed by authorised representatives of both parties. Change "
    "requests shall describe the proposed modification, its impact on fees and timelines, and shall be "
    "answered by the receiving party within {dni} business days.",
    "The Supplier shall comply with the Customer's health and safety rules while working on the "
    "Customer's premises and shall ensure that its personnel receive the induction training required "
    "for Order {n}. Tools and materials left on site overnight shall be stored in areas designated by "
    "the Customer, and any incident shall be reported within {godziny} hours.",
    "This Agreement is governed by the laws of Poland. The parties shall first attempt to resolve any "
    "dispute through good-faith negotiations between senior representatives within {dni} days of a "
    "written notice of dispute. If the dispute is not resolved, it shall be submitted to the common "
    "court having jurisdiction over the registered office of the Customer.",
)
MIEJSCA_EN = ("Gdańsk", "Gdynia", "Sopot", "Łódź", "Kraków", "Wrocław", "Toruń", "Poznań")
SLOW_NA_STRONE = 430
STRON = 10


def akapity_dokumentu(stron: int = STRON) -> list[tuple[str, str]]:
    """Nagłówki i akapity dokumentu do tłumaczenia (ok. 430 słów na stronę A4)."""
    akapity: list[tuple[str, str]] = []
    slow = 0
    numer = 0
    while slow < stron * SLOW_NA_STRONE:
        numer += 1
        wzor = AKAPITY_EN[(numer - 1) % len(AKAPITY_EN)]
        tekst = wzor.format(
            n=numer,
            dni=5 + (numer * 7) % 40,
            lata=2 + numer % 4,
            miesiace=1 + numer % 6,
            godziny=12 + (numer * 5) % 36,
            kwota=f"PLN {(50 + numer * 13) * 1000:,}",
            miejsce=MIEJSCA_EN[numer % len(MIEJSCA_EN)],
        )
        akapity.append((f"Section {numer}", tekst))
        slow += len(tekst.split()) + 2
    return akapity


def _nagranie(cel: Path, sekundy: int, ffmpeg: str | None) -> Path:
    """Nagranie z narady pokazu powtarzane do zadanej długości (MP3 64 kb/s, mono)."""
    program = ffmpeg or os.environ.get("FFMPEG") or shutil.which("ffmpeg") or FFMPEG_SERWERA
    if not Path(program).is_file() and shutil.which(program) is None:
        raise BladPomiaru(f"Nie ma programu ffmpeg: {program}")
    polecenie = [
        program,
        "-v",
        "error",
        "-y",
        "-stream_loop",
        "-1",
        "-i",
        str(PRZYKLADY / "meeting.wav"),
        "-t",
        str(sekundy),
        "-ac",
        "1",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "64k",
        str(cel),
    ]
    wynik = subprocess.run(polecenie, capture_output=True, text=True, check=False)
    if wynik.returncode != 0:
        raise BladPomiaru(f"ffmpeg nie złożył nagrania: {wynik.stderr.strip()[-300:]}")
    return cel


def _dokument_en(cel: Path) -> Path:
    from docx import Document

    dokument = Document()
    dokument.add_heading("Framework Services Agreement", level=0)
    dokument.add_paragraph("Between Northern Ventilation Services Ltd. and the Customer named in the Order.")
    for naglowek, tekst in akapity_dokumentu():
        dokument.add_heading(naglowek, level=2)
        dokument.add_paragraph(tekst)
    dokument.save(str(cel))
    return cel


def przygotuj(katalog: Path, nagranie_s: int = 3600, ffmpeg: str | None = None) -> list[Path]:
    """Tworzy pliki „przygotowane:” koszyka w katalogu roboczym."""
    _nexus()
    from nexus.demo.examples import generate as generuj

    katalog.mkdir(parents=True, exist_ok=True)
    pliki: list[Path] = []
    for numer, nazwa in enumerate(FAKTURY, start=1):
        strona = generuj._strona(tekst_faktury(numer), rozmiar=10.5)
        skan = generuj._zdjecie_skanu(strona, skos=(-1.5 + 0.35 * numer), cien=0.08 + 0.015 * numer)
        pliki.append(generuj._zapisz(katalog / nazwa, skan))
    pliki.append(_nagranie(katalog / NAGRANIE, nagranie_s, ffmpeg))
    pliki.append(_dokument_en(katalog / DOKUMENT_EN))
    return pliki


# --- uruchom ------------------------------------------------------------------------------


def _json(odpowiedz: Any, krok: str) -> dict[str, Any]:
    if odpowiedz.status_code >= 400:
        try:
            szczegol = odpowiedz.json().get("detail", "")
        except ValueError:
            szczegol = odpowiedz.text[:200]
        raise BladPomiaru(f"{krok}: HTTP {odpowiedz.status_code} {szczegol}")
    return odpowiedz.json()


def _wyslij_plik(klient: Any, sciezka: Path, rozmowa: str | None) -> str:
    if not sciezka.is_file():
        raise BladPomiaru(f"Nie ma pliku wejściowego {sciezka} — najpierw krok „przygotuj”.")
    with sciezka.open("rb") as plik:
        dane = {"conversation_id": rozmowa} if rozmowa else {}
        odpowiedz = klient.post("/api/files", files={"file": (sciezka.name, plik)}, data=dane)
    return str(_json(odpowiedz, f"wysłanie pliku {sciezka.name}")["id"])


def _czekaj(
    sprawdz: Callable[[], dict[str, Any]],
    koniec: Callable[[dict[str, Any]], bool],
    limit_s: float,
    odstep_s: float,
) -> tuple[dict[str, Any], bool]:
    """Odpytuje stan do skutku albo limitu czasu; zwraca ostatni stan i czy zdążył."""
    termin = time.monotonic() + limit_s
    while True:
        stan = sprawdz()
        if koniec(stan):
            return stan, True
        if time.monotonic() >= termin:
            return stan, False
        time.sleep(odstep_s)


def _zadanie_agenta(
    klient: Any, zadanie: dict[str, Any], numer: int, katalog: Path, limit_s: float, odstep_s: float
) -> dict[str, Any]:
    rozmowa = str(
        _json(
            klient.post(
                "/api/conversations", json={"title": f"Pomiar koszyka: {zadanie['nazwa']} ({numer})"}
            ),
            "nowa rozmowa",
        )["id"]
    )
    pliki = [_wyslij_plik(klient, sciezka_pliku(o, katalog), rozmowa) for o in zadanie["pliki"]]
    zlecenie = _json(
        klient.post(
            f"/api/conversations/{rozmowa}/messages", json={"text": zadanie["polecenie"], "file_ids": pliki}
        ),
        "zlecenie",
    )
    przebieg = str(zlecenie["run_id"])
    stan, zdazyl = _czekaj(
        lambda: _json(klient.get(f"/api/runs/{przebieg}"), "stan przebiegu"),
        lambda s: s.get("status") in KONCOWE_PRZEBIEGU,
        limit_s,
        odstep_s,
    )
    if not zdazyl:
        # Przebieg nie może zająć miejsca na koncie po końcu pomiaru.
        klient.post(f"/api/runs/{przebieg}/cancel")
        return {"conversation_id": rozmowa, "run_id": przebieg, "status": "przekroczony-czas"}
    return {
        "conversation_id": rozmowa,
        "run_id": przebieg,
        "status": stan.get("status", ""),
        "blad": stan.get("error", ""),
    }


def _zadanie_tlumacza(
    klient: Any, zadanie: dict[str, Any], katalog: Path, limit_s: float, odstep_s: float
) -> dict[str, Any]:
    plik = _wyslij_plik(klient, sciezka_pliku(zadanie["pliki"][0], katalog), None)
    parametry = {"source": "auto", "target": "pl", "style": "neutralny", **zadanie.get("parametry", {})}
    praca = _json(klient.post("/api/translator/document", json={"file_id": plik, **parametry}), "tłumaczenie")
    stan, zdazyl = _czekaj(
        lambda: _json(klient.get(f"/api/translator/tasks/{praca['id']}"), "stan tłumaczenia"),
        lambda s: s.get("status") != "running",
        limit_s,
        odstep_s,
    )
    if not zdazyl:
        klient.delete(f"/api/translator/tasks/{praca['id']}")
        return {"job_id": praca["id"], "status": "przekroczony-czas"}
    wynik = stan.get("result") or {}
    return {
        "job_id": praca["id"],
        "status": stan.get("status", ""),
        "blad": stan.get("error", ""),
        "wynik": {"summary": wynik.get("summary", ""), "data": wynik.get("data") or {}},
    }


def wczytaj_wyniki(sciezka: Path) -> list[dict[str, Any]]:
    return json.loads(sciezka.read_text(encoding="utf-8")) if sciezka.is_file() else []


def _zapisz_wyniki(sciezka: Path, wyniki: list[dict[str, Any]]) -> None:
    tymczasowy = sciezka.with_suffix(sciezka.suffix + ".tmp")
    tymczasowy.write_text(json.dumps(wyniki, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tymczasowy.replace(sciezka)


def uruchom(
    klient: Any,
    klucz: str,
    katalog: Path,
    wyniki_sciezka: Path,
    wybrane: Iterable[str] = (),
    powtorzenia: int | None = None,
    limit_s: float = 3 * 3600,
    odstep_s: float = 10.0,
) -> list[dict[str, Any]]:
    """Wykonuje zadania koszyka po kolei; przerwany pomiar wznawia się od brakujących przebiegów.

    Kolejno, nie równolegle: czas zajęcia miejsca ma być czasem jednego zadania, a nie zadania
    czekającego na drugie. ``klient`` to httpx.Client z adresem API (w testach — atrapa).
    """
    koszyk = wczytaj_koszyk()
    wybrane_id = set(wybrane)
    zadania = [z for z in koszyk["zadania"] if not wybrane_id or z["id"] in wybrane_id]
    nieznane = wybrane_id - {z["id"] for z in zadania}
    if nieznane:
        raise BladPomiaru(f"Nieznane zadania: {', '.join(sorted(nieznane))}")
    ile = powtorzenia or int(koszyk.get("powtorzenia", 2))
    # Klucz urządzenia konta testowego (moduł Sprzęt): Nexus nie ma haseł, logowanie prowadzi Nexus Home.
    klient.headers["Authorization"] = f"Bearer {klucz}"
    _json(klient.get("/api/auth/me"), "logowanie kluczem urządzenia")
    wyniki = wczytaj_wyniki(wyniki_sciezka)
    gotowe = {(w["zadanie"], w["powtorzenie"]) for w in wyniki if w.get("status") == "done"}
    for zadanie in zadania:
        for numer in range(1, ile + 1):
            if (zadanie["id"], numer) in gotowe:
                continue
            start = time.monotonic()
            wpis: dict[str, Any] = {
                "zadanie": zadanie["id"],
                "nazwa": zadanie["nazwa"],
                "tryb": zadanie["tryb"],
                "powtorzenie": numer,
                "start": _teraz(),
            }
            print(f"{wpis['start']} {zadanie['id']} ({numer}/{ile})…", file=sys.stderr, flush=True)
            try:
                if zadanie["tryb"] == "agent":
                    wpis.update(_zadanie_agenta(klient, zadanie, numer, katalog, limit_s, odstep_s))
                else:
                    wpis.update(_zadanie_tlumacza(klient, zadanie, katalog, limit_s, odstep_s))
            except BladPomiaru as blad:
                wpis.update(status="blad-pomiaru", blad=str(blad))
            wpis["koniec"] = _teraz()
            wpis["czas_klienta_s"] = round(time.monotonic() - start, 1)
            wyniki = [w for w in wyniki if (w["zadanie"], w["powtorzenie"]) != (zadanie["id"], numer)]
            wyniki.append(wpis)
            _zapisz_wyniki(wyniki_sciezka, wyniki)
            print(f"  → {wpis['status']} po {wpis['czas_klienta_s']} s", file=sys.stderr, flush=True)
    return wyniki


# --- zbierz -------------------------------------------------------------------------------


def adres_bazy(konfiguracja: str = "") -> str:
    """DANACO_NEXUS_1_DATABASE_URL ze środowiska albo z plików zmiennych etapu (późniejszy wygrywa).

    Z plików czytany jest wyłącznie ten jeden klucz; wartość nigdzie nie jest wypisywana.
    """
    adres = os.environ.get("DANACO_NEXUS_1_DATABASE_URL", "")
    for plik in filter(None, konfiguracja.split(":")):
        for wiersz in Path(plik).read_text(encoding="utf-8").splitlines():
            klucz, rowna, wartosc = wiersz.strip().partition("=")
            if rowna and klucz.strip() == "DANACO_NEXUS_1_DATABASE_URL":
                adres = wartosc.strip().strip("'\"")
    if not adres:
        raise BladPomiaru("Brak DANACO_NEXUS_1_DATABASE_URL (zmienna środowiska albo --konfiguracja).")
    return adres


def model_z_konfiguracji(konfiguracja: str = "") -> str:
    """Model silnika etapu (DANACO_NEXUS_1_CLAUDE_MODEL) do nagłówka pomiaru — wartość jawna, nie sekret."""
    model = os.environ.get("DANACO_NEXUS_1_CLAUDE_MODEL", "")
    for plik in filter(None, konfiguracja.split(":")):
        for wiersz in Path(plik).read_text(encoding="utf-8").splitlines():
            klucz, rowna, wartosc = wiersz.strip().partition("=")
            if rowna and klucz.strip() == "DANACO_NEXUS_1_CLAUDE_MODEL":
                model = wartosc.strip().strip("'\"")
    return model


def silnik_tylko_do_odczytu(adres: str) -> Any:
    """Silnik bazy, który nie potrafi pisać: sesja PostgreSQL tylko do odczytu, SQLite query_only."""
    from sqlalchemy import event
    from sqlalchemy.ext.asyncio import create_async_engine

    if adres.startswith("postgresql"):
        return create_async_engine(
            adres, connect_args={"server_settings": {"default_transaction_read_only": "on"}}
        )
    silnik = create_async_engine(adres)
    if adres.startswith("sqlite"):

        def _tylko_odczyt(polaczenie: Any, _rekord: Any) -> None:
            kursor = polaczenie.cursor()
            kursor.execute("PRAGMA query_only = ON")
            kursor.close()

        event.listen(silnik.sync_engine, "connect", _tylko_odczyt)
    return silnik


async def dane_przebiegow(silnik: Any, wyniki: list[dict[str, Any]]) -> dict[str, Any]:
    """Przebiegi, kredyty zgłoszone do Nexus Home i narzędzia dla przebiegów z pliku wyników."""
    _nexus()
    from nexus.db import Conversation, Run, ToolCall
    from nexus.models.accounts_home import ObciazenieHome
    from sqlalchemy import func, select

    ids = [uuid.UUID(w["run_id"]) for w in wyniki if w.get("run_id")]
    if not ids:
        return {"przebiegi": {}, "kredyty": {}, "narzedzia": {}, "testowe": set(), "wlasciciele": set()}
    async with silnik.connect() as polaczenie:
        wiersze = (
            await polaczenie.execute(
                select(
                    Run.id,
                    Run.status,
                    Run.usage,
                    Run.created_at,
                    Run.started_at,
                    Run.finished_at,
                    Run.powod_konca,
                    Run.wznowienia,
                    Conversation.owner_id,
                )
                .join(Conversation, Conversation.id == Run.conversation_id)
                .where(Run.id.in_(ids))
            )
        ).all()
        kredyty = {
            str(przebieg): int(suma or 0)
            for przebieg, suma in (
                await polaczenie.execute(
                    select(ObciazenieHome.run_id, func.sum(ObciazenieHome.kredyty))
                    .where(ObciazenieHome.run_id.in_(ids))
                    .group_by(ObciazenieHome.run_id)
                )
            ).all()
        }
        narzedzia: dict[str, Counter[str]] = {}
        for przebieg, nazwa in (
            await polaczenie.execute(select(ToolCall.run_id, ToolCall.name).where(ToolCall.run_id.in_(ids)))
        ).all():
            narzedzia.setdefault(str(przebieg), Counter())[nazwa] += 1
    return {
        "przebiegi": {str(wiersz.id): wiersz for wiersz in wiersze},
        "kredyty": kredyty,
        "narzedzia": narzedzia,
    }


def _sekundy(od: datetime | None, do: datetime | None) -> float | None:
    return None if od is None or do is None else round((do - od).total_seconds(), 1)


def _liczba(wartosc: float | None, miejsca: int = 0) -> str:
    if wartosc is None:
        return "—"
    return f"{wartosc:,.{miejsca}f}".replace(",", " ").replace(".", ",")


def wiersze_pomiaru(wyniki: list[dict[str, Any]], dane: dict[str, Any]) -> list[dict[str, Any]]:
    """Jeden wiersz na przebieg: wynik z pliku uzupełniony o dane z bazy."""
    wiersze = []
    for wpis in wyniki:
        wiersz: dict[str, Any] = {
            "zadanie": wpis["zadanie"],
            "nazwa": wpis.get("nazwa", wpis["zadanie"]),
            "tryb": wpis.get("tryb", "agent"),
            "powtorzenie": wpis["powtorzenie"],
            "status": wpis.get("status", ""),
            "kredyty": None,
            "koszt_usd": None,
            "zetony": None,
            "tury": None,
            "kolejka_s": None,
            "miejsce_s": None,
            "narzedzia": "",
        }
        if wiersz["tryb"] == "tlumacz":
            # Moduł Tłumacz nie nalicza dziś kredytów — zero, nie brak danych.
            wiersz.update(
                kredyty=0, miejsce_s=wpis.get("czas_klienta_s"), narzedzia="translate_document (moduł)"
            )
            koszt = ((wpis.get("wynik") or {}).get("data") or {}).get("total_cost_usd")
            wiersz["koszt_usd"] = float(koszt) if isinstance(koszt, int | float) else None
        elif (przebieg := dane["przebiegi"].get(str(wpis.get("run_id")))) is not None:
            uzycie = przebieg.usage or {}
            wiersz.update(
                status=przebieg.status,
                kredyty=dane["kredyty"].get(str(przebieg.id), 0),
                koszt_usd=float(uzycie["total_cost_usd"]) if "total_cost_usd" in uzycie else None,
                zetony=(
                    int(uzycie.get("input_tokens", 0)),
                    int(uzycie.get("output_tokens", 0)),
                    int(uzycie.get("cache_read_input_tokens", 0))
                    + int(uzycie.get("cache_creation_input_tokens", 0)),
                ),
                tury=uzycie.get("num_turns"),
                kolejka_s=_sekundy(przebieg.created_at, przebieg.started_at),
                miejsce_s=_sekundy(przebieg.started_at, przebieg.finished_at),
                narzedzia=", ".join(
                    f"{nazwa} ×{ile}" if ile > 1 else nazwa
                    for nazwa, ile in sorted(dane["narzedzia"].get(str(przebieg.id), Counter()).items())
                ),
            )
        wiersze.append(wiersz)
    return wiersze


#: Zakres kredytów konta próbnego i planów katalogu Nexus Home (``nexus_home/payments/plans.py``);
#: zmiana katalogu w Home — ``zbierz --przydzialy``.
PRZYDZIALY_HOME = {"próba": 300, "Osobisty": 4_000, "Pro": 20_000, "Grupa": 20_000}


def przydzialy_planow(tekst: str = "") -> dict[str, int]:
    """Przydziały do kolumn „mieści się”: ``nazwa=kredyty`` po przecinku albo katalog Home."""
    if not tekst.strip():
        return dict(PRZYDZIALY_HOME)
    przydzialy: dict[str, int] = {}
    for wpis in tekst.split(","):
        nazwa, _, ile = wpis.partition("=")
        if not nazwa.strip() or not ile.strip().isdigit():
            raise BladPomiaru(f"Przydział „{wpis}” — oczekiwano nazwa=liczba")
        przydzialy[nazwa.strip()] = int(ile)
    return przydzialy


def tabela_markdown(
    wiersze: list[dict[str, Any]],
    przydzialy: dict[str, int],
    kurs_usd: float | None = None,
    naglowek: dict[str, str] | None = None,
) -> str:
    """Tabela przebiegów i mediany według rodzaju zadania — treść do measurement-cart.md."""

    def zl(usd: float | None) -> str:
        return "—" if usd is None or kurs_usd is None else _liczba(usd * kurs_usd, 2)

    linie: list[str] = []
    if naglowek:
        linie.append("; ".join(f"{klucz}: {wartosc}" for klucz, wartosc in naglowek.items()) + ".")
        linie.append("")
    linie += [
        "| Zadanie | Powt. | Stan | Kredyty | Koszt silnika [USD] | Koszt [zł] | Żetony wej. / wyj. / pamięć "
        "| Tury | Kolejka [s] | Zajęcie miejsca [s] | Narzędzia |",
        "|---|---:|---|---:|---:|---:|---|---:|---:|---:|---|",
    ]
    for w in wiersze:
        zetony = " / ".join(_liczba(liczba) for liczba in w["zetony"]) if w["zetony"] else "—"
        linie.append(
            f"| {w['nazwa']} | {w['powtorzenie']} | {w['status']} | {_liczba(w['kredyty'])} "
            f"| {_liczba(w['koszt_usd'], 4)} | {zl(w['koszt_usd'])} | {zetony} | {_liczba(w['tury'])} "
            f"| {_liczba(w['kolejka_s'], 1)} | {_liczba(w['miejsce_s'], 1)} | {w['narzedzia'] or '—'} |"
        )
    linie += [
        "",
        "Mediany według rodzaju zadania (wyłącznie przebiegi zakończone stanem `done`) i ile takich "
        "zadań mieści się w przydziale:",
        "",
    ]
    plany = list(przydzialy.items())
    linie.append(
        "| Zadanie | Przebiegów | Kredyty | Koszt [USD] | Koszt [zł] | Zajęcie miejsca [s] | "
        + " | ".join(f"{nazwa} ({_liczba(ile)})" for nazwa, ile in plany)
        + " |"
    )
    linie.append("|---|---:|---:|---:|---:|---:|" + "---:|" * len(plany))
    kolejnosc = list(dict.fromkeys(w["zadanie"] for w in wiersze))
    for zadanie in kolejnosc:
        udane = [w for w in wiersze if w["zadanie"] == zadanie and w["status"] == "done"]
        nazwa = next(w["nazwa"] for w in wiersze if w["zadanie"] == zadanie)

        def mediana(pole: str, udane: list[dict[str, Any]] = udane) -> float | None:
            wartosci = [w[pole] for w in udane if w[pole] is not None]
            return statistics.median(wartosci) if wartosci else None

        kredyty = mediana("kredyty")
        koszt = mediana("koszt_usd")
        miesci = ["—" if not kredyty else _liczba(ile // max(1, round(kredyty))) for _, ile in plany]
        linie.append(
            f"| {nazwa} | {len(udane)} | {_liczba(kredyty)} | {_liczba(koszt, 4)} | {zl(koszt)} "
            f"| {_liczba(mediana('miejsce_s'), 1)} | " + " | ".join(miesci) + " |"
        )
    return "\n".join(linie) + "\n"


def wpisz_do_dokumentu(dokument: Path, tresc: str) -> None:
    """Podmienia sekcję wyników między znacznikami w dokumencie pomiaru."""
    tekst = dokument.read_text(encoding="utf-8")
    przed, start, reszta = tekst.partition(ZNACZNIK_START)
    _, koniec, po = reszta.partition(ZNACZNIK_KONIEC)
    if not start or not koniec:
        raise BladPomiaru(f"W {dokument} brak znaczników {ZNACZNIK_START} … {ZNACZNIK_KONIEC}")
    dokument.write_text(f"{przed}{ZNACZNIK_START}\n{tresc}{ZNACZNIK_KONIEC}{po}", encoding="utf-8")


async def zbierz(
    wyniki: list[dict[str, Any]],
    adres: str,
    kurs_usd: float | None = None,
    model: str = "",
    wydanie: str = "",
    przydzialy: str = "",
) -> str:
    silnik = silnik_tylko_do_odczytu(adres)
    try:
        dane = await dane_przebiegow(silnik, wyniki)
    finally:
        await silnik.dispose()
    wiersze = wiersze_pomiaru(wyniki, dane)
    naglowek = {
        "Data pomiaru": min((w["start"] for w in wyniki if w.get("start")), default="—")[:10],
        "model": model or "—",
        "wydanie": wydanie or "—",
        "przebiegów": f"{len(wiersze)} (zakończonych `done`: {sum(w['status'] == 'done' for w in wiersze)})",
    }
    if kurs_usd is not None:
        naglowek["kurs USD"] = _liczba(kurs_usd, 4)
    return tabela_markdown(wiersze, przydzialy_planow(przydzialy), kurs_usd, naglowek)


# --- wiersz poleceń -----------------------------------------------------------------------


def _wydanie_przedsionka() -> str:
    wersja = Path(os.environ.get("DANACO_NEXUS_1_STAGING_RELEASE_DIR", ""))
    return wersja.resolve().name if wersja.is_symlink() else ""


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Pomiar koszyka zadań wzorcowych.")
    polecenia = parser.add_subparsers(dest="polecenie", required=True)
    p = polecenia.add_parser("przygotuj", help="Pliki wejściowe koszyka w katalogu roboczym")
    p.add_argument("--katalog", type=Path, required=True)
    p.add_argument("--nagranie-s", type=int, default=3600, help="Długość nagrania (domyślnie 1 h)")
    p.add_argument("--ffmpeg", default=None)
    u = polecenia.add_parser("uruchom", help="Zadania koszyka przez API przedsionka")
    u.add_argument("--adres", default="http://127.0.0.1:8950", help="API przedsionka bez serwera Caddy")
    u.add_argument("--katalog", type=Path, required=True, help="Katalog z kroku przygotuj")
    u.add_argument("--wyniki", type=Path, required=True)
    u.add_argument("--zadania", default="", help="Wybrane identyfikatory po przecinku")
    u.add_argument("--powtorzenia", type=int, default=None)
    u.add_argument("--limit-s", type=float, default=3 * 3600, help="Limit czasu jednego zadania")
    u.add_argument("--odstep-s", type=float, default=10.0)
    z = polecenia.add_parser("zbierz", help="Dane z bazy (tylko odczyt) i tabela Markdown")
    z.add_argument("--wyniki", type=Path, required=True)
    z.add_argument("--konfiguracja", default="", help="Pliki zmiennych etapu po dwukropku")
    z.add_argument("--kurs-usd", type=float, default=None, help="Kurs USD/PLN do kolumny w zł")
    z.add_argument("--model", default="")
    z.add_argument("--wydanie", default="")
    z.add_argument("--przydzialy", default="", help="Przydziały planów: nazwa=kredyty po przecinku")
    z.add_argument("--do-dokumentu", action="store_true", help=f"Wpisz wynik w {DOKUMENT.relative_to(REPO)}")
    args = parser.parse_args(argumenty)
    try:
        if args.polecenie == "przygotuj":
            for plik in przygotuj(args.katalog, args.nagranie_s, args.ffmpeg):
                print(plik)
            return 0
        if args.polecenie == "uruchom":
            import httpx

            klucz = os.environ.get("DANACO_NEXUS_1_MEASUREMENT_KEY") or getpass.getpass("Klucz urządzenia konta testowego: ")
            with httpx.Client(base_url=args.adres, timeout=120, headers={"x-nexus-request": "1"}) as klient:
                wyniki = uruchom(
                    klient,
                    klucz,
                    args.katalog,
                    args.wyniki,
                    [nazwa for nazwa in args.zadania.split(",") if nazwa],
                    args.powtorzenia,
                    args.limit_s,
                    args.odstep_s,
                )
            print(f"Przebiegów w pliku wyników: {len(wyniki)} ({args.wyniki})")
            return 0
        wyniki = wczytaj_wyniki(args.wyniki)
        tresc = asyncio.run(
            zbierz(
                wyniki,
                adres_bazy(args.konfiguracja),
                args.kurs_usd,
                args.model or model_z_konfiguracji(args.konfiguracja),
                args.wydanie or _wydanie_przedsionka(),
                args.przydzialy,
            )
        )
        if args.do_dokumentu:
            wpisz_do_dokumentu(DOKUMENT, tresc)
            print(f"Wpisano wyniki do {DOKUMENT}")
        else:
            print(tresc)
        return 0
    except BladPomiaru as blad:
        print(str(blad), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
