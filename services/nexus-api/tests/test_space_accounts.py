# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_space_accounts.py
# Responsibility:   Implements test_space_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przestrzeń konta przy przyjmowaniu plików.

Wysyłka zatrzymuje się na granicy wolnego miejsca, po urwanym zapisie nie zostaje plik ani
rekord, rada o wyższym planie zależy od katalogu planów, a pasek modułu Pliki liczy zajętość
tą samą funkcją co wysyłka. Konto bez opłaconego planu ma zakres okresu próbnego (100 MB);
zajętość podnosi się przez kolumnę ``files.size``, bez zapisywania stu megabajtów na dysku.
"""

from __future__ import annotations

import asyncio
import io
import threading
import uuid
from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, BinaryIO, cast

import httpx
import pytest
from fastapi.testclient import TestClient
from home_mock import LIMITY_BEZ_PLANU, AtrapaHome
from office_help import HEADERS as HEADERS_BIURO
from office_help import api, biuro_settings  # noqa: F401
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401
from test_isolation_accounts import zaloguj, zaloz_konto, zapelnij_przestrzen
from test_office_cloud import FakeNextcloud
from test_security import _klient_w_chmurze, chmura  # noqa: F401

from nexus.api.files import zajete_miejsce
from nexus.config import Settings
from nexus.db import Database
from nexus.home import settlement as rozliczenie
from nexus.mailboxes.model import STAN_CZYNNA, STAN_USUWANA, Skrzynka
from nexus.payments.permissions import Limity, komunikat_braku_miejsca, limity_uzytkownika, opis_przestrzeni
from nexus.storage import CHUNK, DiskFileStorage

MB = 1024 * 1024


def _w_bazie(ustawienia: Settings, dzialanie: Callable[[Database], Awaitable[Any]]) -> Any:
    async def run() -> Any:
        database = Database(ustawienia.database_url)
        try:
            return await dzialanie(database)
        finally:
            await database.close()

    return asyncio.run(run())


def _przydzial_probny() -> int:
    return LIMITY_BEZ_PLANU["przestrzen_mb"] * MB


def _limity(home: AtrapaHome, ustawienia: Settings, plan: str, status: str) -> Limity:
    """Limity konta z danym planem w Home, odczytane tak jak w aplikacji (rozliczenie z Home)."""
    konto = home.plan(None, plan, status)
    rozliczenie.wyczysc_pamiec()
    return asyncio.run(limity_uzytkownika(ustawienia, konto.sub))


def przygotuj(klient: TestClient, ustawienia: Settings, email: str) -> uuid.UUID:
    """Zalogowane konto klienta bez opłaconego planu; zwraca jego identyfikator."""
    przygotuj_baze(ustawienia)
    owner = zaloz_konto(ustawienia, email)
    zaloguj(klient, email)
    return owner


def wyslij(klient: TestClient, nazwa: str, rozmiar: int) -> httpx.Response:
    return klient.post(
        "/api/files", files={"file": (nazwa, io.BytesIO(b"x" * rozmiar), "text/plain")}, headers=HEADERS
    )


def zostaw_wolne(klient: TestClient, ustawienia: Settings, wolne: int, przydzial: int) -> None:
    """Zajmuje przestrzeń konta tak, by zostało dokładnie ``wolne`` bajtów."""
    zajmujacy = wyslij(klient, "archiwum.txt", 10)
    assert zajmujacy.status_code == 201, zajmujacy.text
    zapelnij_przestrzen(ustawienia, uuid.UUID(zajmujacy.json()["id"]), przydzial - wolne)


def pliki_na_dysku(ustawienia: Settings) -> set[Path]:
    return {sciezka for sciezka in ustawienia.files_dir.rglob("*") if sciezka.is_file()}


def zawartosc(klient: TestClient) -> dict[str, Any]:
    odpowiedz = klient.get("/api/storage")
    assert odpowiedz.status_code == 200, odpowiedz.text
    return odpowiedz.json()


# --- granica wolnego miejsca ---


def test_plik_rowny_wolnemu_miejscu_przechodzi_a_o_bajt_wiekszy_nie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto z 1000 B wolnego miejsca przyjmuje plik 1000 B, a plik 1001 B odrzuca.

    Dotąd wysyłka sprawdzała tylko, czy konto jest już pełne, więc konto z 2047 MB z 2048
    przyjęło plik 5 MB i skończyło ponad przydziałem planu.
    """
    przygotuj(client, settings, "granica@example.com")
    przydzial = _przydzial_probny()
    opis = opis_przestrzeni(LIMITY_BEZ_PLANU["przestrzen_mb"])
    zostaw_wolne(client, settings, 1000, przydzial)

    za_duzy = wyslij(client, "notatki.txt", 1001)
    assert za_duzy.status_code == 413, za_duzy.text
    assert za_duzy.json()["detail"].startswith(
        f"Plik notatki.txt nie mieści się w przestrzeni konta ({opis}): wolnego miejsca zostało 1000 B."
    )

    rowny = wyslij(client, "notatki.txt", 1000)
    assert rowny.status_code == 201, rowny.text
    assert zawartosc(client)["przestrzen"]["zajete"] == przydzial

    pelna = wyslij(client, "jeszcze.txt", 1)
    assert pelna.status_code == 413, pelna.text
    assert pelna.json()["detail"].startswith(f"Przestrzeń konta ({opis}) jest pełna.")


class _LicznikOdczytu:
    """Strumień pośredni liczący bajty, które zapis zdążył przeczytać."""

    def __init__(self, strumien: BinaryIO) -> None:
        self.strumien = strumien
        self.bajty = 0

    def read(self, rozmiar: int = -1) -> bytes:
        dane = self.strumien.read(rozmiar)
        self.bajty += len(dane)
        return dane


def test_urwany_zapis_nie_zostawia_pliku_na_dysku_ani_w_bazie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Plik większy niż wolne miejsce urywa się w trakcie zapisu i znika bez śladu.

    Wolne miejsce (1,5 MB) przekracza jeden kawałek zapisu (1 MB), więc pierwszy kawałek
    trafia na dysk, zanim zapis się urwie — i musi z niego zniknąć. Zapis kończy się na
    granicy wolnego miejsca, a nie po skopiowaniu całego pliku.
    """
    przygotuj(client, settings, "urwany@example.com")
    wolne = CHUNK + CHUNK // 2
    zostaw_wolne(client, settings, wolne, _przydzial_probny())
    przed = zawartosc(client)
    na_dysku = pliki_na_dysku(settings)
    odczytane: list[int] = []
    zapisz = DiskFileStorage.save_stream

    def zapisz_liczac(
        magazyn: DiskFileStorage, stream: BinaryIO, name: str, limit_bytes: int
    ) -> tuple[uuid.UUID, str, int, str]:
        licznik = _LicznikOdczytu(stream)
        try:
            return zapisz(magazyn, cast(BinaryIO, licznik), name, limit_bytes)
        finally:
            odczytane.append(licznik.bajty)

    monkeypatch.setattr(DiskFileStorage, "save_stream", zapisz_liczac)
    rozmiar = 4 * CHUNK
    odrzucony = wyslij(client, "film.mp4", rozmiar)
    assert odrzucony.status_code == 413, odrzucony.text
    assert "nie mieści się w przestrzeni konta" in odrzucony.json()["detail"]
    assert "wolnego miejsca zostało 1,5 MB" in odrzucony.json()["detail"]
    (przeczytane,) = odczytane
    assert wolne < przeczytane <= wolne + CHUNK < rozmiar

    assert pliki_na_dysku(settings) == na_dysku
    po = zawartosc(client)
    assert [plik["id"] for plik in po["pliki"]] == [plik["id"] for plik in przed["pliki"]]
    assert po["przestrzen"]["zajete"] == przed["przestrzen"]["zajete"]
    # Odrzucony plik nie zajął miejsca: plik równy wolnemu miejscu nadal się mieści.
    assert wyslij(client, "film.mp4", wolne).status_code == 201


class _ZerwanePolaczenie:
    """Strumień, który po pierwszym kawałku zrywa się jak przerwane połączenie."""

    def __init__(self) -> None:
        self.oddany = False

    def read(self, rozmiar: int = -1) -> bytes:
        if self.oddany:
            raise OSError("połączenie zerwane")
        self.oddany = True
        return b"x" * CHUNK


def test_zerwany_strumien_nie_zostawia_czesciowego_pliku(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "pliki")
    with pytest.raises(OSError, match="zerwane"):
        magazyn.save_stream(cast(BinaryIO, _ZerwanePolaczenie()), "nagranie.wav", 10 * CHUNK)
    assert not [sciezka for sciezka in magazyn.root.rglob("*") if sciezka.is_file()]


def test_plik_ponad_limit_jednego_pliku_ma_inny_komunikat_niz_brak_miejsca(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Za duży plik i brak miejsca to dwie różne rady: pierwszego nie naprawi usuwanie plików."""
    przygotuj(client, settings, "limit-pliku@example.com")
    client.app.state.settings.upload_limit_mb = 1  # type: ignore[attr-defined]
    na_dysku = pliki_na_dysku(settings)

    odpowiedz = wyslij(client, "nagranie.wav", MB + 10)
    assert odpowiedz.status_code == 413, odpowiedz.text
    assert odpowiedz.json()["detail"] == "Plik jest za duży: jeden plik może mieć najwyżej 1 MB."
    assert pliki_na_dysku(settings) == na_dysku


def test_pliki_wyslane_naraz_nie_przekraczaja_przestrzeni(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Dwa pliki wysłane naraz, każdy mieszczący się osobno, a razem już nie: przyjęty jest jeden.

    Rozmowa wysyła kilka dołączonych plików jednocześnie. Tu oba zapisy czekają na siebie po
    skopiowaniu pliku, więc oba sprawdziły wolne miejsce, zanim którykolwiek zapisał rekord.
    """
    przygotuj(client, settings, "naraz@example.com")
    przydzial = _przydzial_probny()
    zostaw_wolne(client, settings, 1000, przydzial)
    na_dysku = pliki_na_dysku(settings)
    spotkanie = threading.Barrier(2, timeout=20)
    zapisz = DiskFileStorage.save_stream

    def zapisz_i_zaczekaj(
        magazyn: DiskFileStorage, stream: BinaryIO, name: str, limit_bytes: int
    ) -> tuple[uuid.UUID, str, int, str]:
        wynik = zapisz(magazyn, stream, name, limit_bytes)
        spotkanie.wait()
        return wynik

    monkeypatch.setattr(DiskFileStorage, "save_stream", zapisz_i_zaczekaj)
    with ThreadPoolExecutor(max_workers=2) as pula:
        odpowiedzi = list(pula.map(lambda nazwa: wyslij(client, nazwa, 600), ["pierwszy.txt", "drugi.txt"]))

    assert sorted(odpowiedz.status_code for odpowiedz in odpowiedzi) == [201, 413]
    (odrzucona,) = [odpowiedz for odpowiedz in odpowiedzi if odpowiedz.status_code == 413]
    assert "wolnego miejsca zostało 400 B" in odrzucona.json()["detail"]
    # Odrzucony plik był już skopiowany do magazynu — nie może na nim zostać.
    assert len(pliki_na_dysku(settings) - na_dysku) == 1
    assert zawartosc(client)["przestrzen"]["zajete"] == przydzial - 400


# --- rada o wyższym planie ---


@pytest.mark.parametrize(
    ("plan", "status", "rada"),
    [
        # Bez opłaconego planu obowiązuje zakres okresu próbnego (100 MB).
        ("premium", "brak", True),
        ("premium", "probna", True),
        # Osobisty ma 1 GB, a Pro 2 GB.
        ("premium", "aktywna", True),
        # Pro i Grupa mają po 2 GB na osobę: przejście między nimi nie daje miejsca.
        ("professional", "aktywna", False),
        ("ultra", "aktywna", False),
        ("bez_limitu", "aktywna", False),
    ],
)
def test_rada_o_wyzszym_planie_tylko_gdy_ktorys_daje_wiecej_miejsca(
    plan: str,
    status: str,
    rada: bool,
    home: AtrapaHome,
    settings: Settings,  # noqa: F811
) -> None:
    limity = _limity(home, settings, plan, status)
    przydzial = limity.przestrzen_mb * MB
    opis = opis_przestrzeni(limity.przestrzen_mb)

    pelna = komunikat_braku_miejsca(limity, przydzial)
    assert pelna.startswith(f"Przestrzeń konta ({opis}) jest pełna. Usuń niepotrzebne pliki")
    assert ("przejdź na wyższy plan" in pelna) is rada
    # Konto ponad przydziałem (na przykład po zmianie planu na niższy) jest po prostu pełne.
    assert komunikat_braku_miejsca(limity, przydzial + MB) == pelna

    nie_miesci_sie = komunikat_braku_miejsca(limity, przydzial - 3 * MB // 2, "raport.pdf")
    assert nie_miesci_sie.startswith(
        f"Plik raport.pdf nie mieści się w przestrzeni konta ({opis}): wolnego miejsca zostało 1,5 MB. "
    )
    assert ("przejdź na wyższy plan" in nie_miesci_sie) is rada


def test_pelna_przestrzen_planu_pro_bez_rady_o_wyzszym_planie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Pro ma tyle miejsca co Grupa, więc odmowa nie odsyła do wyższego planu."""
    owner = przygotuj(client, settings, "pro@example.com")
    home.plan(owner, "professional", "aktywna")
    rozliczenie.wyczysc_pamiec()
    limity = asyncio.run(limity_uzytkownika(settings, owner))
    zostaw_wolne(client, settings, 0, limity.przestrzen_mb * MB)

    odrzucony = wyslij(client, "notatka.txt", 10)
    assert odrzucony.status_code == 413, odrzucony.text
    assert odrzucony.json()["detail"] == (
        f"Przestrzeń konta ({opis_przestrzeni(limity.przestrzen_mb)}) jest pełna. Usuń niepotrzebne pliki."
    )


def test_import_z_chmury_mowi_tym_samym_komunikatem(
    api: TestClient,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    chmura: FakeNextcloud,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Plik z chmury większy niż wolne miejsce dostaje ten sam komunikat co wysyłka z dysku."""
    _klient_w_chmurze(api, biuro_settings)
    limity = _limity(home, biuro_settings, "premium", "brak")
    pierwszy = api.post(
        "/api/files",
        files={"file": ("notatka.txt", io.BytesIO(b"x" * 10), "text/plain")},
        headers=HEADERS_BIURO,
    )
    assert pierwszy.status_code == 201, pierwszy.text
    zajete = limity.przestrzen_mb * MB - 3
    zapelnij_przestrzen(biuro_settings, uuid.UUID(pierwszy.json()["id"]), zajete)

    api.put("/api/cloud/file", params={"path": "/Notatka.txt"}, content=b"Tekst", headers=HEADERS_BIURO)
    odrzucony = api.post(
        "/api/cloud/to-conversation", json={"paths": ["/Notatka.txt"], "send": False}, headers=HEADERS_BIURO
    )
    assert odrzucony.status_code == 413, odrzucony.text
    assert odrzucony.json()["detail"] == komunikat_braku_miejsca(limity, zajete, "Notatka.txt")
    assert "wolnego miejsca zostało 3 B" in odrzucony.json()["detail"]


# --- pasek przestrzeni w module Pliki ---


def test_pasek_modulu_pliki_nie_liczy_poczty(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Poczta nie ma przydziału miejsca: zajętość skrzynek nie zmniejsza miejsca na
    pliki.

    Pasek i wysyłka liczą te same pliki konta; skrzynka założona wcześniej przez Nexusa nic do nich nie
    dolicza.
    """
    owner = przygotuj(client, settings, "poczta@example.com")
    przydzial = _przydzial_probny()
    plik = wyslij(client, "notatka.txt", 10)
    assert plik.status_code == 201, plik.text

    async def skrzynki(database: Database) -> None:
        async with database.session() as session:
            session.add(
                Skrzynka(owner_id=owner, adres="jan@nexus.mail.pl", stan=STAN_CZYNNA, uzyte_bajty=5 * MB)
            )
            session.add(
                Skrzynka(owner_id=owner, adres="stara@nexus.mail.pl", stan=STAN_USUWANA, uzyte_bajty=7 * MB)
            )

    _w_bazie(settings, skrzynki)
    pasek = zawartosc(client)["przestrzen"]
    assert pasek["zajete"] == 10
    assert pasek["zajete"] == _w_bazie(settings, lambda database: zajete_miejsce(database, owner))

    # Wysyłka widzi to samo: wolne jest to, co zostało po plikach.
    zapelnij_przestrzen(settings, uuid.UUID(plik.json()["id"]), przydzial - 100)
    assert zawartosc(client)["przestrzen"]["zajete"] == przydzial - 100
    odrzucony = wyslij(client, "raport.txt", 101)
    assert odrzucony.status_code == 413, odrzucony.text
    assert "wolnego miejsca zostało 100 B" in odrzucony.json()["detail"]
    assert wyslij(client, "raport.txt", 100).status_code == 201

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
