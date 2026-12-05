# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_correspondence.py
# Responsibility:   Implements test_correspondence.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Korespondencja stała Nexusa: szablony, nadawca i kolejka wysyłki.

Nic nie wychodzi do sieci: nadawcę zastępuje atrapa. Wiadomości kont, płatności i grup wysyła
Nexus Home — tu zostają wycofanie publikacji stron i zgłoszenia z formularza kontaktowego.
"""

from __future__ import annotations

import asyncio
import html
import importlib.util
import re
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
import pytest_asyncio
from product_root import product_root
from sqlalchemy import select, update

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.correspondence import STAN_BLAD, STAN_CZEKA, STAN_DZIENNIK, STAN_WYSLANA, WiadomoscWKolejce
from nexus.portal import correspondence as korespondencja
from nexus.portal import formats_mail as formaty
from nexus.portal import mail_portal as poczta_portalu
from nexus.portal import queue_mail as kolejka_poczty
from nexus.portal.correspondence import BladSzablonu, Wiadomosc
from nexus.portal.settings import PortalSettings, portal_settings

BACKEND = Path(__file__).resolve().parent.parent
KORZEN = product_root()
NBSP = formaty.NBSP
POTWIERDZENIE = "kontakt-potwierdzenie"
ZMIENNE_PORTALU = (
    "DANACO_NEXUS_1_PORTAL_PUBLIC_URL",
    "DANACO_NEXUS_1_PORTAL_MAIL_SENDER",
    "DANACO_NEXUS_1_PORTAL_MAIL_FROM",
    "DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT",
    "DANACO_NEXUS_1_PORTAL_MAIL_ACCOUNT_FILE",
    "DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO",
    "DANACO_NEXUS_1_PORTAL_COMPANY_NAME",
    "DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS",
    "DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY",
)


@pytest.fixture(autouse=True)
def _srodowisko(monkeypatch: pytest.MonkeyPatch) -> None:
    """Testy nie zależą od zmiennych portalu ustawionych na serwerze."""
    for nazwa in ZMIENNE_PORTALU:
        monkeypatch.delenv(nazwa, raising=False)
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


def portal(**zmiany: Any) -> PortalSettings:
    dane: dict[str, Any] = {
        "public_url": "https://danaco-nexus.pl",
        "mail_sender": "dziennik",
        "mail_from": "",
        "mail_konto": "",
        "mail_konto_plik": "",
        "contact_attempts": 5,
    }
    return PortalSettings(**{**dane, **zmiany})


def plasko(tekst: str) -> str:
    """Tekst bez wyrównania kolumn — do porównań wierszy pola szczegółów."""
    return " ".join(tekst.split())


def przyklady(kod: str) -> dict[str, Any]:
    return {nazwa: opis["przyklad"] for nazwa, opis in korespondencja.metadane()[kod]["zmienne"].items()}


# --- szablony -----------------------------------------------------------------------------------


def test_szablony_w_pakiecie_zgodne_z_generatorem() -> None:
    """Katalog ``mail_templates`` jest wynikiem ``narzedzia/mail/build.py`` — ręczna zmiana to rozjazd."""
    generator = KORZEN / "narzedzia" / "mail" / "build.py"
    spec = importlib.util.spec_from_file_location("budowa_poczty", generator)
    assert spec is not None and spec.loader is not None
    budowa = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(budowa)
    assert budowa.roznice(budowa.zbuduj()) == []


def test_wdrozone_sa_tylko_wiadomosci_wysylane_przez_nexusa() -> None:
    """Konta, płatności i grupy prowadzi Nexus Home — ich wiadomości nie trafiają do pakietu Nexusa."""
    assert set(korespondencja.kody()) == {"kontakt-zespol", POTWIERDZENIE, "strony-wycofanie"}


@pytest.mark.parametrize("kod", korespondencja.kody())
def test_kazdy_szablon_renderuje_sie_z_przykladami(kod: str) -> None:
    """StrictUndefined, temat do 50 znaków, HTML poniżej progu obcinania Gmaila (102 KB)."""
    wiadomosc = korespondencja.zbuduj(kod, portal(), **przyklady(kod))
    assert 0 < len(wiadomosc.temat) <= 50
    assert len(wiadomosc.html.encode("utf-8")) < 102 * 1024
    for tresc in (wiadomosc.temat, wiadomosc.tekst, wiadomosc.html):
        assert "{{" not in tresc and "{%" not in tresc
        assert "do uzupełnienia" not in tresc
        assert "„”" not in tresc
    # Zasada produktu: użytkownik nie kupuje kredytów; ton bez wykrzykników i emoji.
    assert "kredyt" not in wiadomosc.tekst.lower()
    assert "!" not in wiadomosc.tekst
    assert not re.search("[\U0001f300-\U0001faff☀-➿]", wiadomosc.tekst)
    assert wiadomosc.tekst.rstrip().endswith("Danaco Holding Group Sp. z o.o.")


@pytest.mark.parametrize("kod", korespondencja.kody())
def test_wersja_tekstowa_zawiera_adres_kazdego_przycisku(kod: str) -> None:
    wiadomosc = korespondencja.zbuduj(kod, portal(), **przyklady(kod))
    przyciski = re.findall(r'<a href="([^"]+)" class="nx-przycisk"', wiadomosc.html)
    for adres in przyciski:
        assert html.unescape(adres) in wiadomosc.tekst


def test_dane_spolki_z_konfiguracji_a_puste_wiersze_znikaja() -> None:
    zmienne = przyklady("strony-wycofanie")
    bez_danych = korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne)
    assert bez_danych.tekst.rstrip().endswith("\nDanaco Holding Group Sp. z o.o.")
    assert "Danaco Holding Group Sp. z o.o.<br>" not in bez_danych.html
    assert "Danaco Holding Group Sp. z o.o.," not in bez_danych.html

    pelne = portal(firma_adres="ul. Testowa 1, 00-001 Miasto", firma_rejestr="KRS 0000000000 (dane testowe)")
    z_danymi = korespondencja.zbuduj("strony-wycofanie", pelne, **zmienne)
    assert "Danaco Holding Group Sp. z o.o., ul. Testowa 1, 00-001 Miasto\nKRS 0000000000" in z_danymi.tekst
    assert "KRS 0000000000 (dane testowe)" in z_danymi.html


def test_ustawienia_firmy_i_pomocy_ze_srodowiska(
    settings_portalu: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    domyslne = portal_settings(settings_portalu)
    assert domyslne.mail_reply_to == "Pomoc Danaco Nexus <support@danaco-nexus.pl>"
    assert domyslne.email_pomocy == "support@danaco-nexus.pl"
    assert (domyslne.firma_nazwa, domyslne.firma_adres, domyslne.firma_rejestr) == (
        "Danaco Holding Group Sp. z o.o.",
        "",
        "",
    )
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO", "Pomoc <pomoc@danaco-nexus.pl>")
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_COMPANY_NAME", "")
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS", "Adres testowy")
    zmienione = portal_settings(settings_portalu)
    assert zmienione.email_pomocy == "pomoc@danaco-nexus.pl"
    # Pusta nazwa firmy wraca do nazwy z dokumentów prawnych: zdanie o umowie jej wymaga.
    assert zmienione.firma_nazwa == "Danaco Holding Group Sp. z o.o."
    assert zmienione.firma_adres == "Adres testowy"


def test_zmienne_brakujace_i_zbedne_to_blad() -> None:
    zmienne = przyklady("strony-wycofanie")
    with pytest.raises(BladSzablonu, match="brak zmiennych \\['limit'\\]"):
        korespondencja.zbuduj(
            "strony-wycofanie", portal(), **{k: v for k, v in zmienne.items() if k != "limit"}
        )
    with pytest.raises(BladSzablonu, match="zbędne \\['kredyty'\\]"):
        korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne, kredyty=5)
    with pytest.raises(BladSzablonu, match="Nieznana"):
        korespondencja.zbuduj("kod-jednorazowy", portal())


def test_html_ucieka_wartosci_a_tekst_ma_zwykle_spacje() -> None:
    zmienne = {
        **przyklady("kontakt-zespol"),
        "nadawca_imie": "<b>Anna</b>",
        "kiedy": f"5{NBSP}października 2026, 14:05",
    }
    wiadomosc = korespondencja.zbuduj("kontakt-zespol", portal(), **zmienne)
    assert "&lt;b&gt;Anna&lt;/b&gt;" in wiadomosc.html and "<b>Anna</b>" not in wiadomosc.html
    assert "5 października 2026, 14:05" in wiadomosc.tekst
    assert NBSP not in wiadomosc.temat


@pytest.mark.parametrize("limit", [1, 2, 4, 5, 12, 22, 25])
def test_wycofanie_stron_odmienia_limit_jak_odmowa_publikacji(limit: int) -> None:
    """Limit stron w wiadomości brzmi jak w odmowie publikacji (``PublikacjaPonadLimit``)."""
    from nexus.payments.publishing import _liczba_stron

    zmienne = {**przyklady("strony-wycofanie"), "limit": limit}
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne)
    assert f"Plan Osobisty pozwala opublikować naraz {_liczba_stron(limit)}, a na koncie" in wiadomosc.tekst
    assert f"naraz {_liczba_stron(limit).replace(' ', NBSP)}," in html.unescape(wiadomosc.html)
    assert "Zmień plan:\nhttps://app.danaco-nexus.pl/m/platnosci\n" in wiadomosc.tekst
    assert "wycofasz publikację innej strony" in wiadomosc.tekst
    assert "Wybierz plan" not in wiadomosc.tekst


def test_wycofanie_stron_przy_limicie_zero_bez_nazwy_planu() -> None:
    """Konto bez opłaconego planu ma limity planu domyślnego, więc nazwa „Osobisty” byłaby nieprawdą."""
    zmienne = {**przyklady("strony-wycofanie"), "limit": 0, "plan": "Osobisty"}
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne)
    for tresc in (wiadomosc.temat, wiadomosc.tekst, wiadomosc.html):
        assert "Osobisty" not in tresc
    assert "Obecny zakres konta nie obejmuje publikacji stron" in wiadomosc.tekst
    assert "Wybierz plan:\nhttps://app.danaco-nexus.pl/m/platnosci\n" in wiadomosc.tekst
    assert "Zmień plan" not in wiadomosc.tekst and "innej strony" not in wiadomosc.tekst
    assert "Strony do wycofania: /s/oferta-lato/, /s/zapisy-na-kurs/" in plasko(wiadomosc.tekst)
    assert "Otwórz moduł Strony: https://app.danaco-nexus.pl/m/strony" in wiadomosc.tekst


def test_formaty_wartosci() -> None:
    assert formaty.data(datetime(2026, 10, 4, 23, 30, tzinfo=UTC)) == f"5{NBSP}października 2026"
    assert formaty.data_czas(datetime(2026, 9, 28, 12, 5, tzinfo=UTC)) == f"28{NBSP}września 2026, 14:05"
    assert formaty.imie("Anna") == "Anna" and formaty.imie("anna@example.com") == ""
    assert formaty.imie("x" * 41) == ""


# --- nadawca ------------------------------------------------------------------------------------


@pytest.fixture
def settings_portalu(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'poczta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )


def test_wiadomosc_smtp_to_multipart_z_naglowkami_poczty_automatycznej() -> None:
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **przyklady("strony-wycofanie"))
    gotowa = poczta_portalu.zloz_wiadomosc(
        wiadomosc,
        "anna.kowalska@example.com",
        poczta_portalu.naglowek_nadawcy("noreply@danaco-nexus.pl"),
        "Pomoc Danaco Nexus <support@danaco-nexus.pl>",
    )
    assert gotowa.get_content_type() == "multipart/alternative"
    czesci = [czesc.get_content_type() for czesc in gotowa.iter_parts()]
    assert czesci == ["text/plain", "text/html"]
    assert gotowa["From"] == "Danaco Nexus <noreply@danaco-nexus.pl>"
    assert gotowa["Reply-To"] == "Pomoc Danaco Nexus <support@danaco-nexus.pl>"
    assert gotowa["To"] == "anna.kowalska@example.com"
    assert gotowa["Subject"] == "Wycofanie publikacji stron 13 października 2026"
    assert gotowa["Content-Language"] == "pl"
    assert gotowa["Auto-Submitted"] == "auto-generated"
    assert gotowa["X-Auto-Response-Suppress"] == "All"
    assert gotowa["Message-ID"].endswith("@danaco-nexus.pl>")
    assert gotowa["Date"]
    assert "List-Unsubscribe" not in gotowa
    tekst = gotowa.get_body(("plain",)).get_content()
    assert "https://app.danaco-nexus.pl/m/strony" in tekst
    # Nazwa nadawcy podana w konfiguracji ma pierwszeństwo przed nazwą produktu.
    assert (
        poczta_portalu.naglowek_nadawcy("Nexus <noreply@danaco-nexus.pl>")
        == "Nexus <noreply@danaco-nexus.pl>"
    )


def test_nadawca_dziennika_nie_zapisuje_tresci(caplog: pytest.LogCaptureFixture) -> None:
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **przyklady("strony-wycofanie"))
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        poczta_portalu.NadawcaDoDziennika().wyslij("anna.kowalska@example.com", wiadomosc)
    assert "a***@example.com" in caplog.text and "strony-wycofanie" in caplog.text
    assert "anna.kowalska@example.com" not in caplog.text
    assert "/s/oferta-lato/" not in caplog.text


# --- kolejka ------------------------------------------------------------------------------------


class NadawcaZapisujacy:
    """Atrapa nadawcy SMTP: zapamiętuje wiadomości; ``awaria`` ustawia wyjątek wysyłki."""

    def __init__(self) -> None:
        self.wyslane: list[tuple[str, Wiadomosc]] = []
        self.awaria = ""

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc) -> None:
        if self.awaria:
            raise poczta_portalu.BladWysylki(self.awaria)
        self.wyslane.append((odbiorca, wiadomosc))


@pytest.fixture
def nadawca(monkeypatch: pytest.MonkeyPatch) -> NadawcaZapisujacy:
    atrapa = NadawcaZapisujacy()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: atrapa)
    return atrapa


@pytest_asyncio.fixture
async def baza(settings_portalu: Settings) -> Iterator[Database]:
    database = Database(settings_portalu.database_url)
    await database.create_schema()
    yield database
    await database.close()


async def wiersze(database: Database) -> list[WiadomoscWKolejce]:
    async with database.session() as session:
        return list(
            (await session.scalars(select(WiadomoscWKolejce).order_by(WiadomoscWKolejce.utworzona_at))).all()
        )


async def kody_w_kolejce(database: Database) -> list[str]:
    return [wiersz.kod for wiersz in await wiersze(database)]


async def test_kolejka_wysyla_i_usuwa_zmienne(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    zmienne = przyklady("strony-wycofanie")
    assert await kolejka_poczty.dodaj(baza, "strony-wycofanie", "ola@example.com", zmienne, "klucz-1")
    assert not await kolejka_poczty.dodaj(baza, "strony-wycofanie", "ola@example.com", zmienne, "klucz-1")

    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_WYSLANA: 1}
    [(odbiorca, wiadomosc)] = nadawca.wyslane
    assert odbiorca == "ola@example.com" and wiadomosc.kod == "strony-wycofanie"
    [wiersz] = await wiersze(baza)
    # Po wysyłce w bazie nie zostają dane zdarzenia (adresy stron, imię).
    assert (wiersz.stan, wiersz.zmienne, wiersz.proby) == (STAN_WYSLANA, {}, 1)
    assert wiersz.wyslana_at is not None
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {}


async def test_kolejka_ponawia_a_potem_konczy_bledem(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    nadawca.awaria = "Serwer poczty nie odpowiada."
    await kolejka_poczty.dodaj(baza, POTWIERDZENIE, "anna@example.com", przyklady(POTWIERDZENIE), "k")
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {"ponowienie": 1}
    [wiersz] = await wiersze(baza)
    assert wiersz.stan == STAN_CZEKA and wiersz.nastepna_proba_at > utcnow()
    assert wiersz.zmienne and "nie odpowiada" in wiersz.blad
    # Bez upływu przerwy nikt nie próbuje ponownie.
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {}

    for _ in range(kolejka_poczty.PROBY_MAX - 1):
        async with baza.session() as session:
            await session.execute(
                update(WiadomoscWKolejce).values(nastepna_proba_at=utcnow() - timedelta(seconds=1))
            )
        await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza)
    [wiersz] = await wiersze(baza)
    assert (wiersz.stan, wiersz.proby, wiersz.zmienne) == (STAN_BLAD, kolejka_poczty.PROBY_MAX, {})
    assert nadawca.wyslane == []


async def test_kolejka_bez_poczty_trafia_do_dziennika_bez_tresci(
    baza: Database, settings_portalu: Settings, caplog: pytest.LogCaptureFixture
) -> None:
    """Bez skonfigurowanej poczty wiadomość nie czeka na włączenie wysyłki za kilka miesięcy."""
    zmienne = przyklady("strony-wycofanie")
    await kolejka_poczty.dodaj(baza, "strony-wycofanie", "ola@example.com", zmienne, "klucz-1")
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_DZIENNIK: 1}
    [wiersz] = await wiersze(baza)
    assert (wiersz.stan, wiersz.zmienne) == (STAN_DZIENNIK, {})
    assert "o***@example.com" in caplog.text and "/s/oferta-lato/" not in caplog.text
    assert "ola@example.com" not in caplog.text


async def test_zle_zmienne_koncza_sie_bledem_bez_ponowien(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    with pytest.raises(BladSzablonu):
        await kolejka_poczty.dodaj(baza, POTWIERDZENIE, "anna@example.com", {"email": "x"}, "k1")
    async with baza.session() as session:
        session.add(WiadomoscWKolejce(klucz="k2", kod=POTWIERDZENIE, odbiorca="anna@example.com", zmienne={}))
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_BLAD: 1}
    assert nadawca.wyslane == []


async def test_zatrzymanie_procesu_oddaje_niewyslane_do_kolejki(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    zmienne = przyklady(POTWIERDZENIE)
    for numer in range(3):
        await kolejka_poczty.dodaj(baza, POTWIERDZENIE, "a@example.com", zmienne, f"k{numer}")
    zatrzymaj = asyncio.Event()
    zatrzymaj.set()
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza, zatrzymaj=zatrzymaj) == {}
    assert {wiersz.stan for wiersz in await wiersze(baza)} == {STAN_CZEKA}
    assert nadawca.wyslane == []


async def test_zawieszona_wysylka_wraca_do_kolejki(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    await kolejka_poczty.dodaj(baza, POTWIERDZENIE, "anna@example.com", przyklady(POTWIERDZENIE), "k")
    async with baza.session() as session:
        await session.execute(
            update(WiadomoscWKolejce).values(stan="wysylana", podjeta_at=utcnow() - timedelta(hours=1))
        )
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_WYSLANA: 1}


# --- diagnostyka --------------------------------------------------------------------------------


async def test_diagnostyka_ostrzega_o_pustych_danych_spolki(
    settings_portalu: Settings, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus.doctor import check_korespondencja

    wynik = await check_korespondencja(settings_portalu)
    assert (wynik.ok, wynik.ostrzezenie) == (True, True)
    assert (
        "DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS" in wynik.detail
        and "DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY" in wynik.detail
    )

    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS", "Adres testowy")
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY", "Rejestr testowy")
    wynik = await check_korespondencja(settings_portalu)
    assert (wynik.ok, wynik.ostrzezenie) == (True, False)

    async with baza.session() as session:
        session.add(
            WiadomoscWKolejce(
                klucz="stara",
                kod=POTWIERDZENIE,
                odbiorca="a@example.com",
                utworzona_at=utcnow() - timedelta(hours=2),
            )
        )
    wynik = await check_korespondencja(settings_portalu)
    assert wynik.ostrzezenie is True and "czeka w kolejce" in wynik.detail


async def test_usuniecie_konta_zabiera_kolejke(settings_portalu: Settings, baza: Database) -> None:
    from nexus.deletion_accounts import usun_dane_konta

    konto = uuid.uuid4()
    await kolejka_poczty.dodaj(baza, POTWIERDZENIE, "anna@example.com", przyklady(POTWIERDZENIE), "k", konto)
    await kolejka_poczty.dodaj(
        baza,
        POTWIERDZENIE,
        "jan@example.com",
        przyklady(POTWIERDZENIE),
        "k2",
        uuid.uuid4(),
    )
    await usun_dane_konta(settings_portalu, baza, konto)
    assert [wiersz.odbiorca for wiersz in await wiersze(baza)] == ["jan@example.com"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
