# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_families_organizations.py
# Responsibility:   Implements test_families_organizations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rodziny i organizacje członkostwo, zaproszenia, zasady profilu, usunięcie konta, punkty Home."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator, Awaitable, Iterator
from pathlib import Path

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.deletion_accounts import usun_dane_konta
from nexus.families_organizations import family as rodziny
from nexus.families_organizations import invitations as zaproszenia
from nexus.families_organizations import organizations as organizacje
from nexus.families_organizations.errors import BladNadzoru
from nexus.families_organizations.family import Tozsamosc
from nexus.families_organizations.hosts import normalizuj_host
from nexus.models.families_organizations import (
    CzlonekOrganizacji,
    CzlonekRodziny,
    Organizacja,
    Rodzina,
    ZaproszenieDoOrganizacji,
    ZaproszenieDoRodziny,
    ZasadyDziecka,
    ZasadyOrganizacji,
    ZdarzenieNadzoru,
)
from nexus.nexus_one.catalog_rules import BladZasad, katalog_json, sprawdz_zasady
from nexus.nexus_one.rules import zasady_profilu

USTAWIENIA_DOMYSLNE = {
    "tryb_filtra": "blocklist",
    "hosty_dozwolone": [],
    "hosty_blokowane": ["gry.example.com", "https://www.Hazard.example/oferta"],
    "bezpieczne_wyszukiwanie": True,
    "blokada_incognito": True,
}


def konto(nazwa: str = "") -> Tozsamosc:
    sub = uuid.uuid4()
    return Tozsamosc(sub, f"{sub.hex[:8]}@example.com", nazwa or sub.hex[:6])


@pytest_asyncio.fixture
async def baza(tmp_path: Path) -> AsyncIterator[Database]:
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}")
    await database.create_schema()
    yield database
    await database.close()


async def rodzina_z_dzieckiem(baza: Database) -> tuple[Tozsamosc, Tozsamosc]:
    rodzic, dziecko = konto("Rodzic"), konto("Dziecko")
    await rodziny.utworz(baza, rodzic, "Kowalscy")
    kod = (await rodziny.zaproszenie(baza, rodzic.konto, "dziecko"))["kod"]
    await rodziny.dolacz(baza, dziecko, kod)
    return rodzic, dziecko


async def kod_bledu(zadanie: Awaitable[object]) -> tuple[int, str]:
    with pytest.raises(BladNadzoru) as blad:
        await zadanie
    return blad.value.status, blad.value.kod


# --- katalog i sprawdzanie zasad ---


def test_katalog_ma_unikalne_nazwy_i_opcje_dla_liczb() -> None:
    zasady = katalog_json()["zasady"]
    nazwy = [wpis["nazwa"] for wpis in zasady]
    assert len(nazwy) == len(set(nazwy))
    assert {wpis["typ"] for wpis in zasady} <= {"boolean", "integer", "string", "list"}
    assert all(wpis["opcje"] for wpis in zasady if wpis["typ"] == "integer")


def test_sprawdz_zasady_przyjmuje_poprawne_i_usuwa_powtorzenia() -> None:
    wynik = sprawdz_zasady(
        {
            "URLBlocklist": [" example.com ", "example.com", "*"],
            "IncognitoModeAvailability": 1,
            "ForceGoogleSafeSearch": True,
            "ExtensionInstallForcelist": ["a" * 32 + ";https://aktualizacje.example/crx"],
            "ExtensionInstallBlocklist": ["*"],
        }
    )
    assert wynik["URLBlocklist"] == ["example.com", "*"]
    assert wynik["IncognitoModeAvailability"] == 1


@pytest.mark.parametrize(
    ("zasady", "nazwa"),
    [
        ({"NieIstnieje": True}, "NieIstnieje"),
        ({"IncognitoModeAvailability": 7}, "IncognitoModeAvailability"),
        ({"IncognitoModeAvailability": True}, "IncognitoModeAvailability"),
        ({"ForceGoogleSafeSearch": 1}, "ForceGoogleSafeSearch"),
        ({"URLBlocklist": []}, "URLBlocklist"),
        ({"URLBlocklist": ["x"] * 1001}, "URLBlocklist"),
        ({"URLBlocklist": [""]}, "URLBlocklist"),
        ({"NewTabPageLocation": "http://nie-https.example"}, "NewTabPageLocation"),
        ({"ExtensionInstallForcelist": ["nie-identyfikator"]}, "ExtensionInstallForcelist"),
        ({"ExtensionInstallAllowlist": ["*"]}, "ExtensionInstallAllowlist"),
    ],
)
def test_sprawdz_zasady_odrzuca_bledne(zasady: dict, nazwa: str) -> None:
    with pytest.raises(BladZasad) as blad:
        sprawdz_zasady(zasady)
    assert nazwa in dict(blad.value.bledy)


def test_sprawdz_zasady_wymaga_obiektu() -> None:
    with pytest.raises(BladZasad):
        sprawdz_zasady([])


@pytest.mark.parametrize(
    ("wejscie", "oczekiwany"),
    [
        ("Gry.Example.COM", "gry.example.com"),
        ("https://www.example.com/sciezka?x=1", "example.com"),
        ("http://example.com:8080", "example.com"),
        ("localhost", None),
        ("192.168.0.1", None),
        ("[::1]", None),
        ("ftp://example.com", None),
        ("przykład ze spacją.pl", None),
        ("Żółć.pl", "xn--kda4b0koi.pl"),
        ("https://www.München.de/mapa", "xn--mnchen-3ya.de"),
        ("xn--kda4b0koi.pl", "xn--kda4b0koi.pl"),
        (f"{'a' * 64}.pl", None),
        ("błąd..pl", None),
        ("", None),
    ],
)
def test_normalizacja_hosta_jak_w_przegladarce(wejscie: str, oczekiwany: str | None) -> None:
    assert normalizuj_host(wejscie) == oczekiwany


# --- rodziny ---


async def test_rodzic_zaklada_rodzine_i_zaprasza_dziecko(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    widok_rodzica = (await rodziny.stan(baza, rodzic))["rodzina"]
    assert widok_rodzica["moja_rola"] == "rodzic"
    assert {c["rola"] for c in widok_rodzica["czlonkowie"]} == {"rodzic", "dziecko"}
    assert str(dziecko.konto) in widok_rodzica["ustawienia_dzieci"]
    widok_dziecka = (await rodziny.stan(baza, dziecko))["rodzina"]
    assert widok_dziecka["moja_rola"] == "dziecko"
    assert [c["rola"] for c in widok_dziecka["czlonkowie"]] == ["rodzic"]
    assert "ustawienia_dzieci" not in widok_dziecka and "zaproszenia_aktywne" not in widok_dziecka


async def test_kod_jest_jednorazowy_i_wygasa(baza: Database) -> None:
    rodzic, dziecko = konto(), konto()
    await rodziny.utworz(baza, rodzic, "Nowakowie")
    kod = (await rodziny.zaproszenie(baza, rodzic.konto, "dziecko"))["kod"]
    assert len(kod) == zaproszenia.DLUGOSC_KODU
    async with baza.session() as session:
        wiersz = (await session.scalars(select(ZaproszenieDoRodziny))).one()
        assert wiersz.kod_hash == zaproszenia.skrot_kodu(kod) and kod not in wiersz.kod_hash
    await rodziny.dolacz(baza, dziecko, kod.lower())
    assert await kod_bledu(rodziny.dolacz(baza, konto(), kod)) == (404, "nie_znaleziono")

    stary = (await rodziny.zaproszenie(baza, rodzic.konto, "rodzic"))["kod"]
    async with baza.session() as session:
        await session.execute(
            update(ZaproszenieDoRodziny).values(wygasa_at=utcnow() - zaproszenia.WAZNOSC_RODZINY)
        )
    assert await kod_bledu(rodziny.dolacz(baza, konto(), stary)) == (404, "nie_znaleziono")


async def test_zaproszenie_wymaga_rodzica_i_poprawnej_roli(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    assert await kod_bledu(rodziny.zaproszenie(baza, dziecko.konto, "dziecko")) == (403, "brak_uprawnien")
    assert await kod_bledu(rodziny.zaproszenie(baza, uuid.uuid4(), "dziecko")) == (404, "nie_znaleziono")
    assert await kod_bledu(rodziny.zaproszenie(baza, rodzic.konto, "administrator")) == (422, "bledne_dane")


async def test_konto_nalezy_do_jednej_rodziny(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    assert await kod_bledu(rodziny.utworz(baza, dziecko, "Inni")) == (409, "juz_w_rodzinie")
    kod = (await rodziny.zaproszenie(baza, rodzic.konto, "rodzic"))["kod"]
    assert await kod_bledu(rodziny.dolacz(baza, dziecko, kod)) == (409, "juz_w_rodzinie")


async def test_drugi_rodzic_widzi_dzieci_i_moze_ustawic_filtr(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    drugi = konto()
    await rodziny.dolacz(baza, drugi, (await rodziny.zaproszenie(baza, rodzic.konto, "rodzic"))["kod"])
    wynik = await rodziny.ustaw_zasady_dziecka(baza, drugi.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    assert wynik["hosty_blokowane"] == ["gry.example.com", "hazard.example"]


async def test_zasady_chromium_dziecka_w_trybie_blokady(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    await rodziny.ustaw_zasady_dziecka(baza, rodzic.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    odpowiedz = await zasady_profilu(baza, dziecko.konto)
    assert odpowiedz == {
        "kind": "family",
        "organization": None,
        "policies": {
            "DeveloperToolsAvailability": 2,
            "URLBlocklist": ["gry.example.com", "hazard.example"],
            "ForceGoogleSafeSearch": True,
            "ForceYouTubeRestrict": 2,
            "IncognitoModeAvailability": 1,
        },
    }


async def test_zasady_chromium_dziecka_w_trybie_listy_dozwolonych(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    await rodziny.ustaw_zasady_dziecka(
        baza,
        rodzic.konto,
        dziecko.konto,
        {
            "tryb_filtra": "allowlist",
            "hosty_dozwolone": ["wikipedia.org", "https://www.szkola.example/"],
            "hosty_blokowane": ["ignorowany.example"],
            "bezpieczne_wyszukiwanie": False,
            "blokada_incognito": False,
        },
    )
    polityki = (await zasady_profilu(baza, dziecko.konto))["policies"]
    assert polityki == {
        "DeveloperToolsAvailability": 2,
        "URLBlocklist": ["*"],
        "URLAllowlist": [
            "chrome://nexus-newtab",
            "chrome://nexus-settings",
            "chrome://nexus-welcome",
            "szkola.example",
            "wikipedia.org",
        ],
    }


async def test_nowe_dziecko_ma_nadzor_bez_blokad_od_razu(baza: Database) -> None:
    _, dziecko = await rodzina_z_dzieckiem(baza)
    odpowiedz = await zasady_profilu(baza, dziecko.konto)
    assert odpowiedz["kind"] == "family"
    assert "URLBlocklist" not in odpowiedz["policies"] and "URLAllowlist" not in odpowiedz["policies"]


@pytest.mark.parametrize(
    ("zmiana", "pole"),
    [
        ({"tryb_filtra": "inny"}, "tryb_filtra"),
        ({"tryb_filtra": "allowlist", "hosty_dozwolone": []}, "hosty_dozwolone"),
        ({"hosty_blokowane": ["to nie host"]}, "hosty_blokowane/0"),
        ({"hosty_blokowane": ["a.example"] * 501}, "hosty_blokowane"),
        ({"bezpieczne_wyszukiwanie": "tak"}, "bezpieczne_wyszukiwanie"),
    ],
)
async def test_ustawienia_dziecka_sa_sprawdzane(baza: Database, zmiana: dict, pole: str) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    with pytest.raises(BladNadzoru) as blad:
        await rodziny.ustaw_zasady_dziecka(
            baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, **zmiana}
        )
    assert blad.value.status == 422 and pole in blad.value.pola


async def test_filtr_ustawia_tylko_rodzic_swojej_rodziny(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    obcy_rodzic = konto()
    await rodziny.utworz(baza, obcy_rodzic, "Obcy")
    assert await kod_bledu(
        rodziny.ustaw_zasady_dziecka(baza, dziecko.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    ) == (403, "brak_uprawnien")
    assert await kod_bledu(
        rodziny.ustaw_zasady_dziecka(baza, obcy_rodzic.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    ) == (404, "nie_znaleziono")
    assert (await zasady_profilu(baza, dziecko.konto))["kind"] == "family"


async def test_dziecko_nie_zdejmuje_nadzoru_a_rodzic_tak(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    assert await kod_bledu(rodziny.usun_czlonka(baza, dziecko.konto, dziecko.konto)) == (
        403,
        "brak_uprawnien",
    )
    await rodziny.usun_czlonka(baza, rodzic.konto, dziecko.konto)
    assert await zasady_profilu(baza, dziecko.konto) == {
        "kind": "personal",
        "organization": None,
        "policies": {},
    }
    async with baza.session() as session:
        assert await session.get(ZasadyDziecka, dziecko.konto) is None


async def test_ostatni_rodzic_nie_odchodzi_przy_dzieciach(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    assert await kod_bledu(rodziny.usun_czlonka(baza, rodzic.konto, rodzic.konto)) == (409, "ostatni_rodzic")
    drugi = konto()
    await rodziny.dolacz(baza, drugi, (await rodziny.zaproszenie(baza, rodzic.konto, "rodzic"))["kod"])
    assert await kod_bledu(rodziny.usun_czlonka(baza, rodzic.konto, drugi.konto)) == (403, "brak_uprawnien")
    await rodziny.usun_czlonka(baza, rodzic.konto, rodzic.konto)
    assert (await rodziny.stan(baza, drugi))["rodzina"]["moja_rola"] == "rodzic"
    assert (await zasady_profilu(baza, dziecko.konto))["kind"] == "family"


async def test_rodzina_znika_po_odejsciu_ostatniego_czlonka(baza: Database) -> None:
    rodzic = konto()
    await rodziny.utworz(baza, rodzic, "Sami")
    await rodziny.zaproszenie(baza, rodzic.konto, "dziecko")
    await rodziny.usun_czlonka(baza, rodzic.konto, rodzic.konto)
    async with baza.session() as session:
        for model in (Rodzina, CzlonekRodziny, ZaproszenieDoRodziny):
            assert await session.scalar(select(func.count()).select_from(model)) == 0


async def test_odwolanie_zaproszen_uniewaznia_kody(baza: Database) -> None:
    rodzic = konto()
    await rodziny.utworz(baza, rodzic, "Kowalscy")
    kod = (await rodziny.zaproszenie(baza, rodzic.konto, "dziecko"))["kod"]
    assert (await rodziny.stan(baza, rodzic))["rodzina"]["zaproszenia_aktywne"] == 1
    await rodziny.odwolaj_zaproszenia(baza, rodzic.konto)
    assert await kod_bledu(rodziny.dolacz(baza, konto(), kod)) == (404, "nie_znaleziono")


async def test_limit_aktywnych_zaproszen(baza: Database) -> None:
    rodzic = konto()
    await rodziny.utworz(baza, rodzic, "Kowalscy")
    for _ in range(zaproszenia.NAJWIECEJ_AKTYWNYCH):
        await rodziny.zaproszenie(baza, rodzic.konto, "dziecko")
    assert await kod_bledu(rodziny.zaproszenie(baza, rodzic.konto, "dziecko")) == (429, "za_duzo_zaproszen")


# --- organizacje ---


async def organizacja_z_czlonkiem(baza: Database) -> tuple[Tozsamosc, Tozsamosc]:
    administrator, czlonek = konto("Admin"), konto("Pracownik")
    await organizacje.utworz(baza, administrator, "Firma Sp. z o.o.")
    kod = (await organizacje.zaproszenie(baza, administrator.konto, "czlonek"))["kod"]
    await organizacje.dolacz(baza, czlonek, kod)
    return administrator, czlonek


async def test_organizacja_daje_czlonkom_zasady_biznesowe(baza: Database) -> None:
    administrator, czlonek = await organizacja_z_czlonkiem(baza)
    pierwsza = await zasady_profilu(baza, czlonek.konto)
    assert pierwsza["kind"] == "business" and pierwsza["policies"] == {}
    assert pierwsza["organization"]["name"] == "Firma Sp. z o.o."
    await organizacje.ustaw_zasady(
        baza, administrator.konto, {"IncognitoModeAvailability": 1, "URLBlocklist": ["hazard.example"]}
    )
    for tozsamosc in (administrator, czlonek):
        odpowiedz = await zasady_profilu(baza, tozsamosc.konto)
        assert odpowiedz["policies"] == {"IncognitoModeAvailability": 1, "URLBlocklist": ["hazard.example"]}


async def test_czlonek_widzi_zasady_ale_nie_zmienia(baza: Database) -> None:
    administrator, czlonek = await organizacja_z_czlonkiem(baza)
    await organizacje.ustaw_zasady(baza, administrator.konto, {"PrintingEnabled": False})
    widok = (await organizacje.stan(baza, czlonek))["organizacja"]
    assert widok["zasady"] == {"PrintingEnabled": False} and "czlonkowie" not in widok
    assert await kod_bledu(organizacje.ustaw_zasady(baza, czlonek.konto, {})) == (403, "brak_uprawnien")
    assert await kod_bledu(organizacje.zaproszenie(baza, czlonek.konto, "czlonek")) == (403, "brak_uprawnien")
    assert await kod_bledu(organizacje.usun_czlonka(baza, czlonek.konto, administrator.konto)) == (
        403,
        "brak_uprawnien",
    )


async def test_zle_zasady_organizacji_dostaja_pola(baza: Database) -> None:
    administrator, _ = await organizacja_z_czlonkiem(baza)
    with pytest.raises(BladNadzoru) as blad:
        await organizacje.ustaw_zasady(baza, administrator.konto, {"Nieznana": 1, "PrintingEnabled": "nie"})
    assert blad.value.status == 422 and set(blad.value.pola) == {"Nieznana", "PrintingEnabled"}


async def test_organizacja_ma_pierwszenstwo_przed_rodzina_rodzica(baza: Database) -> None:
    rodzic, _ = await rodzina_z_dzieckiem(baza)
    await organizacje.utworz(baza, rodzic, "Firma rodzica")
    assert (await zasady_profilu(baza, rodzic.konto))["kind"] == "business"


async def test_dziecko_pod_nadzorem_nie_ucieka_do_organizacji(baza: Database) -> None:
    _, dziecko = await rodzina_z_dzieckiem(baza)
    assert await kod_bledu(organizacje.utworz(baza, dziecko, "Moja firma")) == (409, "dziecko_pod_nadzorem")
    administrator = konto()
    await organizacje.utworz(baza, administrator, "Firma")
    kod = (await organizacje.zaproszenie(baza, administrator.konto, "czlonek"))["kod"]
    assert await kod_bledu(organizacje.dolacz(baza, dziecko, kod)) == (409, "dziecko_pod_nadzorem")
    assert (await zasady_profilu(baza, dziecko.konto))["kind"] == "family"


async def test_czlonek_organizacji_nie_zostaje_dzieckiem(baza: Database) -> None:
    _, pracownik = await organizacja_z_czlonkiem(baza)
    rodzic = konto()
    await rodziny.utworz(baza, rodzic, "Kowalscy")
    kod = (await rodziny.zaproszenie(baza, rodzic.konto, "dziecko"))["kod"]
    assert await kod_bledu(rodziny.dolacz(baza, pracownik, kod)) == (409, "konto_w_organizacji")
    async with baza.session() as session:
        assert await session.get(CzlonekRodziny, pracownik.konto) is None
        assert await session.scalar(select(func.count()).select_from(ZaproszenieDoRodziny)) == 1


async def test_role_i_ostatni_administrator(baza: Database) -> None:
    administrator, czlonek = await organizacja_z_czlonkiem(baza)
    assert await kod_bledu(
        organizacje.zmien_role(baza, administrator.konto, administrator.konto, "czlonek")
    ) == (
        409,
        "ostatni_administrator",
    )
    assert await kod_bledu(organizacje.usun_czlonka(baza, administrator.konto, administrator.konto)) == (
        409,
        "ostatni_administrator",
    )
    await organizacje.zmien_role(baza, administrator.konto, czlonek.konto, "administrator")
    await organizacje.usun_czlonka(baza, administrator.konto, administrator.konto)
    assert (await organizacje.stan(baza, czlonek))["organizacja"]["moja_rola"] == "administrator"
    assert await zasady_profilu(baza, administrator.konto) == {
        "kind": "personal",
        "organization": None,
        "policies": {},
    }


async def test_czlonek_sam_opuszcza_a_administrator_usuwa_organizacje(baza: Database) -> None:
    administrator, czlonek = await organizacja_z_czlonkiem(baza)
    await organizacje.usun_czlonka(baza, czlonek.konto, czlonek.konto)
    assert (await zasady_profilu(baza, czlonek.konto))["kind"] == "personal"
    await organizacje.usun_organizacje(baza, administrator.konto)
    async with baza.session() as session:
        for model in (Organizacja, CzlonekOrganizacji, ZasadyOrganizacji, ZaproszenieDoOrganizacji):
            assert await session.scalar(select(func.count()).select_from(model)) == 0


async def test_zaproszenie_do_organizacji_ma_siedem_dni(baza: Database) -> None:
    administrator = konto()
    await organizacje.utworz(baza, administrator, "Firma")
    wynik = await organizacje.zaproszenie(baza, administrator.konto, "administrator")
    assert wynik["rola"] == "administrator"
    async with baza.session() as session:
        wiersz = (await session.scalars(select(ZaproszenieDoOrganizacji))).one()
        assert zaproszenia.WAZNOSC_ORGANIZACJI.days == 7
        assert (wiersz.wygasa_at - utcnow()).days >= 6


# --- usunięcie konta ---


async def test_usuniecie_konta_rodzica_zwalnia_dzieci_i_czysci_dziennik(
    baza: Database, tmp_path: Path
) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        redis_url="",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )
    await usun_dane_konta(ustawienia, baza, rodzic.konto)
    assert await zasady_profilu(baza, dziecko.konto) == {
        "kind": "personal",
        "organization": None,
        "policies": {},
    }
    async with baza.session() as session:
        assert await session.scalar(select(func.count()).select_from(Rodzina)) == 0
        zdarzenia = (await session.scalars(select(ZdarzenieNadzoru))).all()
        assert all(rodzic.konto not in (z.konto_id, z.cel_id) for z in zdarzenia)


async def test_usuniecie_dziecka_zostawia_rodzine(baza: Database, tmp_path: Path) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        redis_url="",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )
    await usun_dane_konta(ustawienia, baza, dziecko.konto)
    widok = (await rodziny.stan(baza, rodzic))["rodzina"]
    assert [c["rola"] for c in widok["czlonkowie"]] == ["rodzic"]


async def test_usuniecie_konta_ostatniego_administratora_awansuje_najdluzszy_staz(
    baza: Database, tmp_path: Path
) -> None:
    administrator, czlonek = await organizacja_z_czlonkiem(baza)
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        redis_url="",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )
    await usun_dane_konta(ustawienia, baza, administrator.konto)
    assert (await organizacje.stan(baza, czlonek))["organizacja"]["moja_rola"] == "administrator"
    async with baza.session() as session:
        zdarzenia = (await session.scalars(select(ZdarzenieNadzoru))).all()
        awans = [z for z in zdarzenia if z.rodzaj == "organizacja_rola" and z.cel_id == czlonek.konto]
        assert awans and awans[0].szczegoly["powod"] == "usuniecie_konta_ostatniego_administratora"
        assert all(administrator.konto not in (z.konto_id, z.cel_id) for z in zdarzenia)


async def test_usuniecie_konta_jedynego_czlonka_usuwa_organizacje(baza: Database, tmp_path: Path) -> None:
    administrator = konto()
    await organizacje.utworz(baza, administrator, "Firma")
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        redis_url="",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )
    await usun_dane_konta(ustawienia, baza, administrator.konto)
    async with baza.session() as session:
        for model in (Organizacja, CzlonekOrganizacji, ZasadyOrganizacji):
            assert await session.scalar(select(func.count()).select_from(model)) == 0


# --- punkty wewnętrzne dla Nexus Home ---

SEKRET = "sekret-wewnetrzny-testowy-0123456789"


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    sekret = tmp_path / "home-sekret-wewnetrzny"
    sekret.write_text(f"{SEKRET}\n", encoding="utf-8")
    ustawienia = Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
        home_sekret_wewnetrzny_file=sekret,
    )
    with TestClient(create_app(ustawienia), base_url="https://test.danaco-nexus.pl") as test_client:
        yield test_client


NAGLOWKI = {"X-Nexus-Home-Sekret": SEKRET}


def adres(sub: uuid.UUID, sciezka: str) -> str:
    return f"/api/wewnetrzne/konta/{sub}/{sciezka}"


def test_punkty_wewnetrzne_wymagaja_sekretu(client: TestClient) -> None:
    sub = uuid.uuid4()
    brak = client.get(adres(sub, "rodzina"))
    assert brak.status_code == 401 and brak.json()["kod"] == "sekret_niezgodny"
    assert client.get(adres(sub, "rodzina"), headers={"X-Nexus-Home-Sekret": "zly"}).status_code == 401
    odpowiedz = client.get(adres(sub, "rodzina"), headers=NAGLOWKI)
    assert odpowiedz.status_code == 200 and odpowiedz.json() == {"rodzina": None}
    assert odpowiedz.headers["cache-control"] == "no-store"


def test_bez_pliku_sekretu_wszystko_jest_odrzucane(client: TestClient, tmp_path: Path) -> None:
    (tmp_path / "home-sekret-wewnetrzny").write_text("", encoding="utf-8")
    assert client.get(adres(uuid.uuid4(), "rodzina"), headers={"X-Nexus-Home-Sekret": ""}).status_code == 401


def test_przebieg_rodziny_przez_api(client: TestClient) -> None:
    rodzic, dziecko = uuid.uuid4(), uuid.uuid4()
    zalozona = client.post(
        adres(rodzic, "rodzina"),
        json={"rodzina": "Kowalscy", "email": "r@example.com", "nazwa": "Anna"},
        headers=NAGLOWKI,
    )
    assert zalozona.status_code == 201 and zalozona.json()["rodzina"]["moja_rola"] == "rodzic"
    kod = client.post(
        adres(rodzic, "rodzina/zaproszenia"), json={"rola": "dziecko"}, headers=NAGLOWKI
    ).json()["kod"]
    dolaczenie = client.post(
        adres(dziecko, "rodzina/dolacz"), json={"kod": kod, "email": "d@example.com"}, headers=NAGLOWKI
    )
    assert dolaczenie.status_code == 200 and dolaczenie.json()["rodzina"]["moja_rola"] == "dziecko"
    zasady = client.put(
        adres(rodzic, f"rodzina/dzieci/{dziecko}/zasady"), json=USTAWIENIA_DOMYSLNE, headers=NAGLOWKI
    )
    assert zasady.status_code == 200 and zasady.json()["hosty_blokowane"] == [
        "gry.example.com",
        "hazard.example",
    ]
    zly = client.put(
        adres(rodzic, f"rodzina/dzieci/{dziecko}/zasady"),
        json={**USTAWIENIA_DOMYSLNE, "tryb_filtra": "allowlist"},
        headers=NAGLOWKI,
    )
    assert zly.status_code == 422 and "hosty_dozwolone" in zly.json()["pola"]
    assert client.delete(adres(rodzic, f"rodzina/czlonkowie/{dziecko}"), headers=NAGLOWKI).status_code == 204
    assert client.get(adres(dziecko, "rodzina"), headers=NAGLOWKI).json() == {"rodzina": None}


def test_przebieg_organizacji_przez_api(client: TestClient) -> None:
    administrator, pracownik = uuid.uuid4(), uuid.uuid4()
    assert (
        client.post(
            adres(administrator, "organizacja"), json={"organizacja": "Firma"}, headers=NAGLOWKI
        ).status_code
        == 201
    )
    kod = client.post(
        adres(administrator, "organizacja/zaproszenia"), json={"rola": "czlonek"}, headers=NAGLOWKI
    ).json()["kod"]
    assert (
        client.post(adres(pracownik, "organizacja/dolacz"), json={"kod": kod}, headers=NAGLOWKI).status_code
        == 200
    )
    ustawione = client.put(
        adres(administrator, "organizacja/zasady"),
        json={"zasady": {"IncognitoModeAvailability": 1}},
        headers=NAGLOWKI,
    )
    assert ustawione.status_code == 200 and ustawione.json() == {"zasady": {"IncognitoModeAvailability": 1}}
    bledne = client.put(
        adres(administrator, "organizacja/zasady"), json={"zasady": {"Nieznana": 1}}, headers=NAGLOWKI
    )
    assert bledne.status_code == 422 and bledne.json()["kod"] == "bledne_zasady"
    assert (
        client.patch(
            adres(administrator, f"organizacja/czlonkowie/{pracownik}"),
            json={"rola": "administrator"},
            headers=NAGLOWKI,
        ).status_code
        == 204
    )
    assert client.delete(adres(administrator, "organizacja"), headers=NAGLOWKI).status_code == 204
    assert client.get(adres(pracownik, "organizacja"), headers=NAGLOWKI).json() == {"organizacja": None}


def test_zgadywanie_kodu_zostaje_ograniczone(client: TestClient) -> None:
    sub = uuid.uuid4()
    for _ in range(10):
        odpowiedz = client.post(adres(sub, "rodzina/dolacz"), json={"kod": "ZZZZZZZZZZ"}, headers=NAGLOWKI)
        assert odpowiedz.status_code == 404
    assert (
        client.post(adres(sub, "rodzina/dolacz"), json={"kod": "ZZZZZZZZZZ"}, headers=NAGLOWKI).status_code
        == 429
    )


def test_katalog_zasad_jest_publiczny(client: TestClient) -> None:
    odpowiedz = client.get("/api/nexus-one/katalog-zasad")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == katalog_json()


# --- godziny dostępu dziecka (ADR-0060 Nexus One) ---

OKNA = [
    {"days": [5, 1, 3], "from": "15:00", "to": "18:30"},
    {"days": [6, 7], "from": "09:00", "to": "24:00"},
]


async def test_godziny_dostepu_trafiaja_do_zasad_profilu_jako_access_windows(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    wynik = await rodziny.ustaw_zasady_dziecka(
        baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, "godziny_dostepu": OKNA}
    )
    # Dni są posortowane, godziny zostają w zapisie z ADR-0060.
    oczekiwane = [
        {"days": [1, 3, 5], "from": "15:00", "to": "18:30"},
        {"days": [6, 7], "from": "09:00", "to": "24:00"},
    ]
    assert wynik["godziny_dostepu"] == oczekiwane
    odpowiedz = await zasady_profilu(baza, dziecko.konto)
    assert odpowiedz["kind"] == "family" and odpowiedz["access_windows"] == oczekiwane
    # Godziny nie są zasadą Chromium.
    assert "access_windows" not in odpowiedz["policies"]


async def test_bez_godzin_dostepu_odpowiedz_nie_ma_pola(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    await rodziny.ustaw_zasady_dziecka(baza, rodzic.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    assert "access_windows" not in await zasady_profilu(baza, dziecko.konto)


async def test_zmiana_filtra_bez_pola_zostawia_godziny_a_null_zdejmuje_limit(baza: Database) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    await rodziny.ustaw_zasady_dziecka(
        baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, "godziny_dostepu": OKNA}
    )
    # Starszy panel nie zna pola: godziny zostają.
    await rodziny.ustaw_zasady_dziecka(baza, rodzic.konto, dziecko.konto, USTAWIENIA_DOMYSLNE)
    assert len((await zasady_profilu(baza, dziecko.konto))["access_windows"]) == 2
    for zdjecie in (None, []):
        await rodziny.ustaw_zasady_dziecka(
            baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, "godziny_dostepu": OKNA}
        )
        wynik = await rodziny.ustaw_zasady_dziecka(
            baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, "godziny_dostepu": zdjecie}
        )
        assert wynik["godziny_dostepu"] is None
        assert "access_windows" not in await zasady_profilu(baza, dziecko.konto)


@pytest.mark.parametrize(
    "okna",
    [
        "poniedzialek",
        [{"days": [], "from": "15:00", "to": "18:00"}],
        [{"days": [0], "from": "15:00", "to": "18:00"}],
        [{"days": [8], "from": "15:00", "to": "18:00"}],
        [{"days": [1, 1], "from": "15:00", "to": "18:00"}],
        [{"days": [1.5], "from": "15:00", "to": "18:00"}],
        [{"days": ["1"], "from": "15:00", "to": "18:00"}],
        [{"days": [True], "from": "15:00", "to": "18:00"}],
        [{"days": [1], "from": "18:00", "to": "15:00"}],
        [{"days": [1], "from": "15:00", "to": "15:00"}],
        [{"days": [1], "from": "24:00", "to": "24:00"}],
        [{"days": [1], "from": "15:00", "to": "24:01"}],
        [{"days": [1], "from": "9:00", "to": "18:00"}],
        [{"days": [1], "from": "15:60", "to": "18:00"}],
        [{"days": [1], "to": "18:00"}],
        [{"days": [1], "from": "15:00", "to": "18:00"}] * 29,
        ["nie-okno"],
    ],
)
async def test_bledne_godziny_dostepu_sa_odrzucane_i_nie_zmieniaja_zasad(
    baza: Database, okna: object
) -> None:
    rodzic, dziecko = await rodzina_z_dzieckiem(baza)
    with pytest.raises(BladNadzoru) as blad:
        await rodziny.ustaw_zasady_dziecka(
            baza, rodzic.konto, dziecko.konto, {**USTAWIENIA_DOMYSLNE, "godziny_dostepu": okna}
        )
    assert blad.value.status == 422 and "godziny_dostepu" in blad.value.pola
    assert "access_windows" not in await zasady_profilu(baza, dziecko.konto)


def test_dwadziescia_osiem_okien_to_granica() -> None:
    okno = {"days": [1, 2, 3, 4, 5, 6, 7], "from": "00:00", "to": "24:00"}
    assert len(rodziny.sprawdz_godziny_dostepu([okno] * 28) or []) == 28
    with pytest.raises(BladNadzoru):
        rodziny.sprawdz_godziny_dostepu([okno] * 29)


def test_godziny_dostepu_przez_punkt_dla_panelu_home(client: TestClient) -> None:
    rodzic, dziecko = uuid.uuid4(), uuid.uuid4()
    client.post(adres(rodzic, "rodzina"), json={"rodzina": "Kowalscy"}, headers=NAGLOWKI)
    zaproszenie = client.post(
        adres(rodzic, "rodzina/zaproszenia"), json={"rola": "dziecko"}, headers=NAGLOWKI
    )
    kod = zaproszenie.json()["kod"]
    client.post(adres(dziecko, "rodzina/dolacz"), json={"kod": kod}, headers=NAGLOWKI)

    zapisane = client.put(
        adres(rodzic, f"rodzina/dzieci/{dziecko}/zasady"),
        json={**USTAWIENIA_DOMYSLNE, "godziny_dostepu": OKNA},
        headers=NAGLOWKI,
    )
    assert zapisane.status_code == 200 and zapisane.json()["godziny_dostepu"][0]["days"] == [1, 3, 5]
    stan = client.get(adres(rodzic, "rodzina"), headers=NAGLOWKI).json()["rodzina"]
    assert stan["ustawienia_dzieci"][str(dziecko)]["godziny_dostepu"][1]["to"] == "24:00"

    bledne = client.put(
        adres(rodzic, f"rodzina/dzieci/{dziecko}/zasady"),
        json={**USTAWIENIA_DOMYSLNE, "godziny_dostepu": [{"days": [9], "from": "15:00", "to": "18:00"}]},
        headers=NAGLOWKI,
    )
    assert bledne.status_code == 422 and "godziny_dostepu" in bledne.json()["pola"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
