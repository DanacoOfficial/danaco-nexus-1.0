# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_measurement_cart.py
# Responsibility:   Implements test_measurement_cart.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pomiar koszyka zadań wzorcowych: koszyk, pliki wejściowe, przebiegi przez API i zbiór z bazy.

Skrypt `narzedzia/measurement/cart.py` uruchamia koordynator na przedsionku (zużywa limit silnika).
Tu sprawdzamy go bez silnika: API zastępuje atrapa httpx, a bazę — SQLite z tabelami aplikacji.
"""

from __future__ import annotations

import importlib.util
import json
import shutil
import sys
import uuid
from datetime import timedelta
from pathlib import Path
from types import ModuleType
from typing import Any

import httpx
import pytest
from product_root import product_root
from sqlalchemy import select, text

from nexus.db import Conversation, Database, Run, ToolCall, utcnow
from nexus.models.accounts_home import ObciazenieHome

KORZEN = product_root()
SKRYPT = KORZEN / "narzedzia" / "measurement" / "cart.py"


@pytest.fixture(scope="module")
def koszyk() -> ModuleType:
    spec = importlib.util.spec_from_file_location("pomiar_koszyk", SKRYPT)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    sys.modules["pomiar_koszyk"] = modul
    spec.loader.exec_module(modul)
    return modul


def test_koszyk_ma_co_najmniej_osiem_rodzajow_i_szesnascie_przebiegow(koszyk: ModuleType) -> None:
    dane = koszyk.wczytaj_koszyk()
    zadania = dane["zadania"]
    assert len(zadania) >= 8
    assert len(zadania) * dane["powtorzenia"] >= 16
    # Obie drogi tłumaczenia (agent i moduł) i transkrypcja z oraz bez streszczenia.
    identyfikatory = {zadanie["id"] for zadanie in zadania}
    assert {"tlumaczenie-agent", "tlumaczenie-modul", "transkrypcja-1h", "transkrypcja-1h-streszczenie"} <= (
        identyfikatory
    )
    for zadanie in zadania:
        for odwolanie in zadanie["pliki"]:
            sciezka = koszyk.sciezka_pliku(odwolanie, Path("/katalog-roboczy"))
            if odwolanie.startswith("przyklady:"):
                assert sciezka.is_file(), odwolanie
            else:
                assert sciezka.relative_to("/katalog-roboczy").as_posix() in koszyk.PRZYGOTOWANE
    with pytest.raises(koszyk.BladPomiaru):
        koszyk.sciezka_pliku("przygotowane:../../etc/passwd", Path("/katalog-roboczy"))


def test_faktury_i_dokument_do_tlumaczenia_sa_rozne_i_pelne(koszyk: ModuleType) -> None:
    faktury = [koszyk.tekst_faktury(numer) for numer in range(1, 11)]
    assert len({tekst.splitlines()[0] for tekst in faktury}) == 10
    for tekst in faktury:
        kwoty = {
            wiersz.split(":")[0]: int(
                wiersz.split(":")[1].replace("zł", "").replace(" ", "").replace(",", "")
            )
            for wiersz in tekst.splitlines()
            if wiersz.startswith(("Razem netto", "VAT 23%", "Do zapłaty"))
        }
        assert kwoty["Razem netto"] + kwoty["VAT 23%"] == kwoty["Do zapłaty"]
    akapity = koszyk.akapity_dokumentu()
    assert sum(len(tresc.split()) for _, tresc in akapity) >= koszyk.STRON * koszyk.SLOW_NA_STRONE * 0.95
    # Żadnych identycznych akapitów — tłumacz nie może ich policzyć raz.
    assert len({tresc for _, tresc in akapity}) == len(akapity)


def test_przygotuj_sklada_pliki_wejsciowe(koszyk: ModuleType, tmp_path: Path) -> None:
    ffmpeg = shutil.which("ffmpeg") or koszyk.FFMPEG_SERWERA
    if not Path(ffmpeg).is_file():
        pytest.skip("brak ffmpeg")
    try:
        pliki = koszyk.przygotuj(tmp_path, nagranie_s=3, ffmpeg=ffmpeg)
    except Exception as blad:  # czcionka warstwy tekstowej leży poza repozytorium
        if "czcionk" in str(blad):
            pytest.skip(str(blad))
        raise
    assert sorted(plik.relative_to(tmp_path).as_posix() for plik in pliki) == sorted(koszyk.PRZYGOTOWANE)
    assert all(plik.stat().st_size > 0 for plik in pliki)
    from docx import Document

    slowa = sum(
        len(akapit.text.split()) for akapit in Document(str(tmp_path / koszyk.DOKUMENT_EN)).paragraphs
    )
    assert slowa >= koszyk.STRON * koszyk.SLOW_NA_STRONE * 0.95


class AtrapaApi:
    """API przedsionka w pamięci: logowanie kluczem urządzenia, rozmowy, pliki, przebiegi i Tłumacz."""

    def __init__(self, stany_przebiegu: list[str]) -> None:
        self.wywolania: list[tuple[str, str]] = []
        self.tresci: list[bytes] = []
        self._stany = stany_przebiegu
        self._odpytania: dict[str, int] = {}

    def __call__(self, zadanie: httpx.Request) -> httpx.Response:
        sciezka = zadanie.url.path
        self.wywolania.append((zadanie.method, sciezka))
        self.tresci.append(zadanie.content)
        assert zadanie.headers.get("x-nexus-request") == "1"
        if sciezka == "/api/auth/me":
            assert zadanie.headers.get("authorization") == f"Bearer {KLUCZ}"
            return httpx.Response(200, json={"username": "Konto testowe", "cloud_url": ""})
        if sciezka == "/api/conversations":
            return httpx.Response(201, json={"id": str(uuid.uuid4())})
        if sciezka == "/api/files":
            return httpx.Response(201, json={"id": str(uuid.uuid4())})
        if sciezka.endswith("/messages"):
            return httpx.Response(202, json={"run_id": str(uuid.uuid4())})
        if sciezka.startswith("/api/runs/") and sciezka.endswith("/cancel"):
            return httpx.Response(200, json={"status": "cancelled"})
        if sciezka.startswith("/api/runs/"):
            nr = self._odpytania[sciezka] = self._odpytania.get(sciezka, -1) + 1
            return httpx.Response(
                200, json={"status": self._stany[min(nr, len(self._stany) - 1)], "error": ""}
            )
        if sciezka == "/api/translator/document":
            return httpx.Response(202, json={"id": "praca-1", "status": "running"})
        if sciezka == "/api/translator/tasks/praca-1":
            wynik = {"summary": "Przetłumaczono 10 stron.", "files": [], "data": {"segmenty": 120}}
            return httpx.Response(200, json={"id": "praca-1", "status": "done", "result": wynik, "error": ""})
        return httpx.Response(404, json={"detail": "Nie ma takiego adresu."})


KLUCZ = "klucz-urzadzenia-konta-testowego"


def _klient(atrapa: AtrapaApi) -> httpx.Client:
    return httpx.Client(
        transport=httpx.MockTransport(atrapa), base_url="http://przedsionek", headers={"x-nexus-request": "1"}
    )


def test_uruchom_kolejno_zapisuje_wyniki_i_wznawia(koszyk: ModuleType, tmp_path: Path) -> None:
    (tmp_path / koszyk.DOKUMENT_EN).write_bytes(b"atrapa dokumentu")
    wyniki_plik = tmp_path / "wyniki.json"
    atrapa = AtrapaApi(["queued", "running", "done"])
    with _klient(atrapa) as klient:
        wyniki = koszyk.uruchom(
            klient,
            KLUCZ,
            tmp_path,
            wyniki_plik,
            ["skan-docx", "tlumaczenie-modul"],
            2,
            30,
            0,
        )
    assert [(w["zadanie"], w["powtorzenie"], w["status"]) for w in wyniki] == [
        ("skan-docx", 1, "done"),
        ("skan-docx", 2, "done"),
        ("tlumaczenie-modul", 1, "done"),
        ("tlumaczenie-modul", 2, "done"),
    ]
    assert all(w.get("run_id") for w in wyniki if w["tryb"] == "agent")
    assert wyniki[2]["wynik"]["summary"] == "Przetłumaczono 10 stron."
    # Dwa pliki umowy w każdej rozmowie, przypisane do rozmowy; klucz nie trafia do pliku wyników.
    assert atrapa.wywolania.count(("POST", "/api/files")) == 2 * 2 + 2
    assert KLUCZ not in wyniki_plik.read_text(encoding="utf-8")
    assert json.loads(wyniki_plik.read_text(encoding="utf-8")) == wyniki

    # Ponowne uruchomienie niczego nie powtarza: wszystkie przebiegi są już zakończone `done`.
    atrapa_2 = AtrapaApi(["done"])
    with _klient(atrapa_2) as klient:
        koszyk.uruchom(
            klient,
            KLUCZ,
            tmp_path,
            wyniki_plik,
            ["skan-docx", "tlumaczenie-modul"],
            2,
            30,
            0,
        )
    assert atrapa_2.wywolania == [("GET", "/api/auth/me")]


def test_uruchom_anuluje_przebieg_po_limicie_czasu(koszyk: ModuleType, tmp_path: Path) -> None:
    atrapa = AtrapaApi(["running"])
    with _klient(atrapa) as klient:
        wyniki = koszyk.uruchom(klient, KLUCZ, tmp_path, tmp_path / "w.json", ["krotkie-pytanie"], 1, 0, 0)
    assert wyniki[0]["status"] == "przekroczony-czas"
    assert any(metoda == "POST" and sciezka.endswith("/cancel") for metoda, sciezka in atrapa.wywolania)
    with _klient(AtrapaApi(["done"])) as klient, pytest.raises(koszyk.BladPomiaru, match="Nieznane zadania"):
        koszyk.uruchom(klient, KLUCZ, tmp_path, tmp_path / "x.json", ["nie-ma-takiego"])


async def _baza_z_przebiegami(adres: str) -> tuple[list[dict[str, Any]], uuid.UUID]:
    baza = Database(adres)
    await baza.create_schema()
    wlasciciel = uuid.uuid4()
    wyniki: list[dict[str, Any]] = []
    try:
        async with baza.session() as sesja:
            rozmowa = Conversation(owner_id=wlasciciel, title="Pomiar koszyka")
            sesja.add(rozmowa)
            await sesja.flush()
            for numer, (kredyty, koszt, sekundy) in enumerate([(120, 0.42, 60), (80, 0.30, 40)], start=1):
                start = utcnow() - timedelta(minutes=30)
                przebieg = Run(
                    conversation_id=rozmowa.id,
                    status="done",
                    usage={
                        "total_cost_usd": koszt,
                        "input_tokens": 1000 * numer,
                        "output_tokens": 200,
                        "cache_read_input_tokens": 5000,
                        "num_turns": 3,
                    },
                    created_at=start - timedelta(seconds=4),
                    started_at=start,
                    finished_at=start + timedelta(seconds=sekundy),
                )
                sesja.add(przebieg)
                await sesja.flush()
                sesja.add(
                    ObciazenieHome(
                        klucz=f"przebieg:{przebieg.id}:0:0",
                        owner_id=wlasciciel,
                        kredyty=kredyty,
                        opis="Praca agenta",
                        run_id=przebieg.id,
                    )
                )
                sesja.add(
                    ToolCall(run_id=przebieg.id, tool_use_id=f"narzedzie-{numer}", name="ocr_documents")
                )
                sesja.add(ToolCall(run_id=przebieg.id, tool_use_id=f"zapis-{numer}", name="write_docx"))
                wyniki.append(
                    {
                        "zadanie": "skan-docx",
                        "nazwa": "Skan 2 stron umowy do DOCX",
                        "tryb": "agent",
                        "powtorzenie": numer,
                        "run_id": str(przebieg.id),
                        "status": "done",
                        "start": "2026-10-01T21:00:00+00:00",
                    }
                )
    finally:
        await baza.close()
    wyniki.append(
        {
            "zadanie": "tlumaczenie-modul",
            "nazwa": "Tłumaczenie 10 stron w module Tłumacz",
            "tryb": "tlumacz",
            "powtorzenie": 1,
            "job_id": "praca-1",
            "status": "done",
            "czas_klienta_s": 95.0,
            "wynik": {"summary": "ok", "data": {}},
            "start": "2026-10-01T21:10:00+00:00",
        }
    )
    return wyniki, wlasciciel


async def test_zbierz_liczy_kredyty_koszt_i_czas_tylko_czytajac(koszyk: ModuleType, tmp_path: Path) -> None:
    adres = f"sqlite+aiosqlite:///{tmp_path / 'baza.db'}"
    wyniki, _ = await _baza_z_przebiegami(adres)

    tresc = await koszyk.zbierz(
        wyniki, adres, kurs_usd=4.0, model="model-pomiaru", wydanie="20261001-2100-abc"
    )
    assert "model: model-pomiaru" in tresc and "wydanie: 20261001-2100-abc" in tresc
    assert "przebiegów: 3 (zakończonych `done`: 3)" in tresc
    # Przebieg 1: 120 kredytów, 0,42 USD (1,68 zł), 60 s zajęcia miejsca po 4 s w kolejce.
    assert (
        "| Skan 2 stron umowy do DOCX | 1 | done | 120 | 0,4200 | 1,68 "
        "| 1 000 / 200 / 5 000 | 3 | 4,0 | 60,0 |" in tresc
    )
    assert "ocr_documents, write_docx" in tresc
    # Mediana (120 i 80) = 100 kredytów; próba 300 → 3 zadania, Osobisty 4000 → 40, Pro 20 000 → 200.
    mediany = tresc.split("Mediany według rodzaju zadania", 1)[1]
    assert "| Skan 2 stron umowy do DOCX | 2 | 100 | 0,3600 | 1,44 | 50,0 | 3 | 40 | 200 |" in mediany
    # Moduł Tłumacz: zero kredytów (nie nalicza) i czas po stronie klienta.
    assert "| Tłumaczenie 10 stron w module Tłumacz | 1 | done | 0 | — | — | — | — | — | 95,0 |" in tresc

    # Silnik zbioru nie potrafi pisać; zbiór niczego w bazie nie zmienił.
    silnik = koszyk.silnik_tylko_do_odczytu(adres)
    try:
        async with silnik.connect() as polaczenie:
            with pytest.raises(Exception, match="readonly|read-only|query_only"):
                await polaczenie.execute(text("DELETE FROM runs"))
            assert len((await polaczenie.execute(select(Run.id))).all()) == 2
    finally:
        await silnik.dispose()


def test_adres_bazy_z_konfiguracji_bez_innych_kluczy(
    koszyk: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("DANACO_NEXUS_1_DATABASE_URL", raising=False)
    monkeypatch.delenv("DANACO_NEXUS_1_CLAUDE_MODEL", raising=False)
    wspolny = tmp_path / "nexus.env"
    etap = tmp_path / "przedsionek.env"
    wspolny.write_text(
        "DANACO_NEXUS_1_DATABASE_URL=postgresql+asyncpg:///nexus\nDANACO_NEXUS_1_SECRET=nie-czytac\n",
        encoding="utf-8",
    )
    etap.write_text(
        "DANACO_NEXUS_1_DATABASE_URL='postgresql+asyncpg:///nexus_przedsionek'\nDANACO_NEXUS_1_CLAUDE_MODEL=m1\n",
        encoding="utf-8",
    )
    konfiguracja = f"{wspolny}:{etap}"
    assert koszyk.adres_bazy(konfiguracja) == "postgresql+asyncpg:///nexus_przedsionek"
    assert koszyk.model_z_konfiguracji(konfiguracja) == "m1"
    with pytest.raises(koszyk.BladPomiaru):
        koszyk.adres_bazy("")


def test_wynik_trafia_miedzy_znaczniki_dokumentu(koszyk: ModuleType, tmp_path: Path) -> None:
    dokument = tmp_path / "measurement-cart.md"
    shutil.copy2(koszyk.DOKUMENT, dokument)
    koszyk.wpisz_do_dokumentu(dokument, "| tabela |\n")
    tekst = dokument.read_text(encoding="utf-8")
    assert f"{koszyk.ZNACZNIK_START}\n| tabela |\n{koszyk.ZNACZNIK_KONIEC}" in tekst
    assert "Pomiaru jeszcze nie wykonano." not in tekst
    # Druga podmiana zastępuje poprzednią, nie dopisuje.
    koszyk.wpisz_do_dokumentu(dokument, "| nowa |\n")
    tekst = dokument.read_text(encoding="utf-8")
    assert "| tabela |" not in tekst and tekst.count(koszyk.ZNACZNIK_START) == 1

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
