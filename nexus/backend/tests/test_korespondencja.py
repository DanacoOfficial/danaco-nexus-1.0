"""Korespondencja stała: szablony, nadawca, kolejka wysyłki i zdarzenia, które wywołują wiadomości.

Nic nie wychodzi do sieci: nadawcę zastępuje atrapa, a zdarzenia Stripe to ładunki w kształcie
API konta (``parent.subscription_details``, cena w ``pricing.price_details``) podane wprost do
``przyjmij_zdarzenie``. Ceny w przykładach według cennika z 28.09.2026.
"""

from __future__ import annotations

import asyncio
import html
import importlib.util
import re
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from sqlalchemy import select, update

from nexus.api.app import create_app
from nexus.api.auth import set_admin_credentials
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.models.korespondencja import (
    STAN_BLAD,
    STAN_CZEKA,
    STAN_DZIENNIK,
    STAN_WYSLANA,
    UrzadzenieLogowania,
    WiadomoscWKolejce,
)
from nexus.models.portal import PortalUser
from nexus.platnosci import kredyty, powiadomienia
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.model import Faktura, Subskrypcja, ZdarzenieStripe
from nexus.platnosci.zdarzenia import przyjmij_zdarzenie
from nexus.portal import formaty_poczty as formaty
from nexus.portal import kolejka_poczty, korespondencja, logowania, poczta_portalu, zmiana_dokumentow
from nexus.portal.korespondencja import BladSzablonu, Wiadomosc
from nexus.portal.ustawienia import PortalSettings, portal_settings

BACKEND = Path(__file__).resolve().parent.parent
KORZEN = BACKEND.parent
NBSP = formaty.NBSP
HEADERS = {"X-Nexus-Request": "1"}
HASLO = "Haslo-Klienta-2026"
ZMIENNE_PORTALU = (
    "NEXUS_PORTAL_PUBLIC_URL",
    "NEXUS_PORTAL_MAIL_NADAWCA",
    "NEXUS_PORTAL_MAIL_FROM",
    "NEXUS_PORTAL_MAIL_KONTO",
    "NEXUS_PORTAL_MAIL_KONTO_PLIK",
    "NEXUS_PORTAL_MAIL_REPLY_TO",
    "NEXUS_PORTAL_FIRMA_NAZWA",
    "NEXUS_PORTAL_FIRMA_ADRES",
    "NEXUS_PORTAL_FIRMA_REJESTR",
)

# Cennik z 28.09.2026: Osobisty 89 zł, Pro 249 zł, Grupa 249 zł + 49 zł za miejsce.
CENY = (
    "osobisty:miesiac=price_osobisty;pro:miesiac=price_pro;pro:rok=price_pro_rok;"
    "zespol:miesiac=price_grupa;miejsca:miesiac=price_miejsce"
)
KWOTY = "osobisty:miesiac=8900;pro:miesiac=24900;pro:rok=249000;zespol:miesiac=24900;miejsca:miesiac=4900"
USTAWIENIA = UstawieniaPlatnosci(stripe_klucz="", ceny=CENY, kwoty=KWOTY)
POCZATEK = datetime(2026, 9, 28, 12, 0, tzinfo=UTC)
KONIEC = datetime(2026, 10, 28, 12, 0, tzinfo=UTC)
KONIEC_PROBNEGO = datetime(2026, 10, 5, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _srodowisko(monkeypatch: pytest.MonkeyPatch) -> None:
    """Testy nie zależą od zmiennych portalu ustawionych na serwerze."""
    for nazwa in ZMIENNE_PORTALU:
        monkeypatch.delenv(nazwa, raising=False)
    monkeypatch.setenv("NEXUS_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


def portal(**zmiany: Any) -> PortalSettings:
    dane: dict[str, Any] = {
        "public_url": "https://danaco-nexus.pl",
        "mail_sender": "dziennik",
        "mail_from": "",
        "mail_konto": "",
        "mail_konto_plik": "",
        "reset_ttl_minutes": 30,
        "session_days": 14,
        "registration_open": True,
        "login_attempts": 8,
        "reset_attempts": 5,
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
    """Katalog ``szablony_poczty`` jest wynikiem ``tools/poczta/build.py`` — ręczna zmiana to rozjazd."""
    spec = importlib.util.spec_from_file_location("budowa_poczty", KORZEN / "tools" / "poczta" / "build.py")
    assert spec is not None and spec.loader is not None
    budowa = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(budowa)
    assert budowa.roznice(budowa.zbuduj()) == []


def test_wdrozone_sa_27_wiadomosci_bez_funkcji_czekajacych() -> None:
    kody = set(korespondencja.kody())
    assert len(kody) == 27
    # Wiadomości, które kod kolejkował, zanim miały szablony (kolejka je pomijała).
    assert {"kontakt-zespol", "kontakt-potwierdzenie", "strony-wycofanie"} <= kody
    assert not kody & {"kod-jednorazowy", "zmiana-adresu-potwierdz", "zmiana-adresu-powiadomienie"}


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
    zmienne = przyklady("plan-aktywny")
    bez_danych = korespondencja.zbuduj("plan-aktywny", portal(), **zmienne)
    assert bez_danych.tekst.rstrip().endswith("\nDanaco Holding Group Sp. z o.o.")
    assert "Danaco Holding Group Sp. z o.o.<br>" not in bez_danych.html
    assert "Danaco Holding Group Sp. z o.o.," not in bez_danych.html

    pelne = portal(firma_adres="ul. Testowa 1, 00-001 Miasto", firma_rejestr="KRS 0000000000 (dane testowe)")
    z_danymi = korespondencja.zbuduj("plan-aktywny", pelne, **zmienne)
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
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_REPLY_TO", "Pomoc <pomoc@danaco-nexus.pl>")
    monkeypatch.setenv("NEXUS_PORTAL_FIRMA_NAZWA", "")
    monkeypatch.setenv("NEXUS_PORTAL_FIRMA_ADRES", "Adres testowy")
    zmienione = portal_settings(settings_portalu)
    assert zmienione.email_pomocy == "pomoc@danaco-nexus.pl"
    # Pusta nazwa firmy wraca do nazwy z dokumentów prawnych: zdanie o umowie jej wymaga.
    assert zmienione.firma_nazwa == "Danaco Holding Group Sp. z o.o."
    assert zmienione.firma_adres == "Adres testowy"


def test_zmienne_brakujace_i_zbedne_to_blad() -> None:
    zmienne = przyklady("reset-hasla")
    with pytest.raises(BladSzablonu, match="brak zmiennych \\['link'\\]"):
        korespondencja.zbuduj("reset-hasla", portal(), **{k: v for k, v in zmienne.items() if k != "link"})
    with pytest.raises(BladSzablonu, match="zbędne \\['kredyty'\\]"):
        korespondencja.zbuduj("reset-hasla", portal(), **zmienne, kredyty=5)
    with pytest.raises(BladSzablonu, match="Nieznana"):
        korespondencja.zbuduj("kod-jednorazowy", portal())


def test_html_ucieka_wartosci_a_tekst_ma_zwykle_spacje() -> None:
    zmienne = {
        **przyklady("haslo-zmienione"),
        "imie": "<b>Anna</b>",
        "czas": f"5{NBSP}października 2026, 14:05",
    }
    wiadomosc = korespondencja.zbuduj("haslo-zmienione", portal(), **zmienne)
    assert "&lt;b&gt;Anna&lt;/b&gt;" in wiadomosc.html and "<b>Anna</b>" not in wiadomosc.html
    assert "5 października 2026, 14:05" in wiadomosc.tekst
    assert NBSP not in wiadomosc.temat


def test_karta_i_nazwa_grupy_moga_byc_puste() -> None:
    """Zdarzenia Stripe nie niosą karty, a grupa nie musi mieć nazwy — bez pustych wierszy i „”."""
    zmienne = {**przyklady("okres-probny-konczy-sie"), "metoda_platnosci": ""}
    wiadomosc = korespondencja.zbuduj("okres-probny-konczy-sie", portal(), **zmienne)
    assert "pobierane z karty. Nic nie musisz robić" in wiadomosc.tekst
    assert "Karta:" not in wiadomosc.tekst and "••••" not in wiadomosc.html
    assert wiadomosc.html.count("Tego dnia karta zostanie obciążona") == 1

    zaproszenie = {**przyklady("zaproszenie-do-grupy"), "nazwa_grupy": ""}
    wiadomosc = korespondencja.zbuduj("zaproszenie-do-grupy", portal(), **zaproszenie)
    assert wiadomosc.tekst.startswith("Zaproszenie do grupy\n")
    assert "zaprasza Cię do swojej grupy" in wiadomosc.html
    assert "„" not in wiadomosc.tekst


def test_zaproszenie_mowi_o_przestrzeni_na_osobe() -> None:
    wiadomosc = korespondencja.zbuduj("zaproszenie-do-grupy", portal(), **przyklady("zaproszenie-do-grupy"))
    assert "Masz własne konto i własne 2 GB przestrzeni na pliki" in wiadomosc.tekst


@pytest.mark.parametrize("limit", [1, 2, 4, 5, 12, 22, 25])
def test_wycofanie_stron_odmienia_limit_jak_odmowa_publikacji(limit: int) -> None:
    """Limit stron w wiadomości brzmi jak w odmowie publikacji (``PublikacjaPonadLimit``)."""
    from nexus.platnosci.publikacja import _liczba_stron

    zmienne = {**przyklady("strony-wycofanie"), "limit": limit}
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne)
    assert f"Plan Osobisty pozwala opublikować naraz {_liczba_stron(limit)}, a na koncie" in wiadomosc.tekst
    assert f"naraz {_liczba_stron(limit).replace(' ', NBSP)}," in html.unescape(wiadomosc.html)
    assert "Zmień plan:\nhttps://danaco-nexus.pl/m/platnosci\n" in wiadomosc.tekst
    assert "wycofasz publikację innej strony" in wiadomosc.tekst
    assert "Wybierz plan" not in wiadomosc.tekst


def test_wycofanie_stron_przy_limicie_zero_bez_nazwy_planu() -> None:
    """Konto bez opłaconego planu ma limity planu domyślnego, więc nazwa „Osobisty” byłaby nieprawdą."""
    zmienne = {**przyklady("strony-wycofanie"), "limit": 0, "plan": "Osobisty"}
    wiadomosc = korespondencja.zbuduj("strony-wycofanie", portal(), **zmienne)
    for tresc in (wiadomosc.temat, wiadomosc.tekst, wiadomosc.html):
        assert "Osobisty" not in tresc
    assert "Obecny zakres konta nie obejmuje publikacji stron" in wiadomosc.tekst
    assert "Wybierz plan:\nhttps://danaco-nexus.pl/m/platnosci\n" in wiadomosc.tekst
    assert "Zmień plan" not in wiadomosc.tekst and "innej strony" not in wiadomosc.tekst
    assert "Strony do wycofania: /s/oferta-lato/, /s/zapisy-na-kurs/" in plasko(wiadomosc.tekst)
    assert "Otwórz moduł Strony: https://danaco-nexus.pl/m/strony" in wiadomosc.tekst


def test_regulamin_w_stopce_zgodny_z_dokumentami_prawnymi() -> None:
    zrodlo = (KORZEN / "frontend" / "src" / "portal" / "tresc-prawna.ts").read_text(encoding="utf-8")
    assert re.search(r'const WERSJA = "([^"]+)"', zrodlo).group(1) == korespondencja.REGULAMIN_WERSJA
    assert re.search(r'const OBOWIAZUJE_OD = "([^"]+)"', zrodlo).group(1) == korespondencja.REGULAMIN_DATA


def test_formaty_wartosci() -> None:
    assert formaty.kwota(199_000) == f"1{NBSP}990,00{NBSP}zł"
    assert formaty.kwota(8_900) == f"89,00{NBSP}zł"
    assert formaty.data(datetime(2026, 10, 4, 23, 30, tzinfo=UTC)) == f"5{NBSP}października 2026"
    assert formaty.data_czas(datetime(2026, 9, 28, 12, 5, tzinfo=UTC)) == f"28{NBSP}września 2026, 14:05"
    assert formaty.liczebnik(3, "miejsce", "miejsca", "miejsc") == f"3{NBSP}miejsca"
    assert formaty.liczebnik(12, "osoba", "osoby", "osób") == f"12{NBSP}osób"
    assert formaty.liczebnik(22, "osoba", "osoby", "osób") == f"22{NBSP}osoby"
    assert formaty.czas_trwania_minut(30) == f"30{NBSP}minut"
    assert formaty.czas_trwania_minut(120) == f"2{NBSP}godziny"
    assert formaty.karta("visa", "4242") == f"Visa{NBSP}••••{NBSP}4242"
    assert formaty.karta("visa", "") == ""
    firefox = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"
    safari = (
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 "
        "Version/18.0 Safari/604.1"
    )
    chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"
    assert formaty.urzadzenie(firefox) == "Firefox na Linuksie"
    assert formaty.urzadzenie(safari) == "Safari na iPhonie"
    assert formaty.urzadzenie(chrome) == "Chrome na Windows"
    assert formaty.siec("203.0.113.42") == formaty.siec("203.0.113.7") == "203.0.113.0/24"
    assert formaty.imie("Anna") == "Anna" and formaty.imie("anna@example.com") == ""


def test_zadania_naraz_slownie_jak_w_katalogu_planow() -> None:
    assert powiadomienia.zadania_naraz(1) == "jedno zadanie naraz"
    assert powiadomienia.zadania_naraz(4) == "cztery zadania naraz"
    assert powiadomienia.zadania_naraz(8) == "osiem zadań naraz"
    assert plasko(powiadomienia.zadania_naraz(12)) == "12 zadań naraz"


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
    wiadomosc = korespondencja.zbuduj("reset-hasla", portal(), **przyklady("reset-hasla"))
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
    assert gotowa["Subject"] == "Ustaw nowe hasło do Danaco Nexus"
    assert gotowa["Content-Language"] == "pl"
    assert gotowa["Auto-Submitted"] == "auto-generated"
    assert gotowa["X-Auto-Response-Suppress"] == "All"
    assert gotowa["Message-ID"].endswith("@danaco-nexus.pl>")
    assert gotowa["Date"]
    assert "List-Unsubscribe" not in gotowa
    tekst = gotowa.get_body(("plain",)).get_content()
    assert "https://danaco-nexus.pl/portal/konto?token=" in tekst
    # Nazwa nadawcy podana w konfiguracji ma pierwszeństwo przed nazwą produktu.
    assert (
        poczta_portalu.naglowek_nadawcy("Nexus <noreply@danaco-nexus.pl>")
        == "Nexus <noreply@danaco-nexus.pl>"
    )


def test_nadawca_dziennika_nie_zapisuje_tresci(caplog: pytest.LogCaptureFixture) -> None:
    wiadomosc = korespondencja.zbuduj("reset-hasla", portal(), **przyklady("reset-hasla"))
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        poczta_portalu.NadawcaDoDziennika().wyslij("anna.kowalska@example.com", wiadomosc)
    assert "a***@example.com" in caplog.text and "reset-hasla" in caplog.text
    assert "anna.kowalska@example.com" not in caplog.text
    assert "token=" not in caplog.text and "Pr2yk4ad" not in caplog.text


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
    zmienne = przyklady("zaproszenie-do-grupy")
    assert await kolejka_poczty.dodaj(baza, "zaproszenie-do-grupy", "ola@example.com", zmienne, "klucz-1")
    assert not await kolejka_poczty.dodaj(baza, "zaproszenie-do-grupy", "ola@example.com", zmienne, "klucz-1")

    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_WYSLANA: 1}
    [(odbiorca, wiadomosc)] = nadawca.wyslane
    assert odbiorca == "ola@example.com" and wiadomosc.kod == "zaproszenie-do-grupy"
    [wiersz] = await wiersze(baza)
    # Po wysyłce w bazie nie zostaje odsyłacz z tokenem zaproszenia ani inne dane zdarzenia.
    assert (wiersz.stan, wiersz.zmienne, wiersz.proby) == (STAN_WYSLANA, {}, 1)
    assert wiersz.wyslana_at is not None
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {}


async def test_kolejka_ponawia_a_potem_konczy_bledem(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    nadawca.awaria = "Serwer poczty nie odpowiada."
    await kolejka_poczty.dodaj(baza, "nowe-logowanie", "anna@example.com", przyklady("nowe-logowanie"), "k")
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
    zmienne = przyklady("zaproszenie-do-grupy")
    await kolejka_poczty.dodaj(baza, "zaproszenie-do-grupy", "ola@example.com", zmienne, "klucz-1")
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_DZIENNIK: 1}
    [wiersz] = await wiersze(baza)
    assert (wiersz.stan, wiersz.zmienne) == (STAN_DZIENNIK, {})
    assert "o***@example.com" in caplog.text and "zaproszenie=" not in caplog.text
    assert "ola@example.com" not in caplog.text


async def test_zle_zmienne_koncza_sie_bledem_bez_ponowien(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    with pytest.raises(BladSzablonu):
        await kolejka_poczty.dodaj(baza, "nowe-logowanie", "anna@example.com", {"email": "x"}, "k1")
    async with baza.session() as session:
        session.add(
            WiadomoscWKolejce(klucz="k2", kod="nowe-logowanie", odbiorca="anna@example.com", zmienne={})
        )
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_BLAD: 1}
    assert nadawca.wyslane == []


async def test_zatrzymanie_procesu_oddaje_niewyslane_do_kolejki(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    zmienne = przyklady("nowe-logowanie")
    for numer in range(3):
        await kolejka_poczty.dodaj(baza, "nowe-logowanie", "a@example.com", zmienne, f"k{numer}")
    zatrzymaj = asyncio.Event()
    zatrzymaj.set()
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza, zatrzymaj=zatrzymaj) == {}
    assert {wiersz.stan for wiersz in await wiersze(baza)} == {STAN_CZEKA}
    assert nadawca.wyslane == []


async def test_zawieszona_wysylka_wraca_do_kolejki(
    baza: Database, settings_portalu: Settings, nadawca: NadawcaZapisujacy
) -> None:
    await kolejka_poczty.dodaj(baza, "nowe-logowanie", "anna@example.com", przyklady("nowe-logowanie"), "k")
    async with baza.session() as session:
        await session.execute(
            update(WiadomoscWKolejce).values(stan="wysylana", podjeta_at=utcnow() - timedelta(hours=1))
        )
    assert await kolejka_poczty.wyslij_oczekujace(settings_portalu, baza) == {STAN_WYSLANA: 1}


# --- zdarzenia Stripe ---------------------------------------------------------------------------


async def konto_klienta(
    database: Database, email: str = "anna.kowalska@example.com", nazwa: str = "Anna"
) -> uuid.UUID:
    async with database.session() as session:
        uzytkownik = PortalUser(email=email, password_hash="-", name=nazwa)
        session.add(uzytkownik)
        await session.flush()
        return uzytkownik.id


def _ts(chwila: datetime) -> int:
    return int(chwila.timestamp())


def zdarzenie(typ: str, obiekt: dict[str, Any], identyfikator: str) -> dict[str, Any]:
    return {"id": identyfikator, "object": "event", "type": typ, "data": {"object": obiekt}}


def subskrypcja(konto: uuid.UUID, status: str, cena: str, plan: str, **zmiany: Any) -> dict[str, Any]:
    return {
        "id": "sub_test_1",
        "object": "subscription",
        "customer": "cus_test_1",
        "status": status,
        "cancel_at": None,
        "cancel_at_period_end": False,
        "metadata": {"uzytkownik": str(konto), "plan": plan, "okres": "miesiac"},
        "items": {
            "object": "list",
            "data": [
                {
                    "id": "si_test_1",
                    "quantity": 1,
                    "price": {"id": cena},
                    "current_period_start": _ts(POCZATEK),
                    "current_period_end": _ts(KONIEC_PROBNEGO if status == "trialing" else KONIEC),
                }
            ],
        },
        **zmiany,
    }


def linia(
    cena: str, kwota: int, ilosc: int = 1, od: datetime = POCZATEK, do: datetime = KONIEC
) -> dict[str, Any]:
    return {
        "id": f"il_{cena}",
        "amount": kwota,
        "quantity": ilosc,
        "period": {"start": _ts(od), "end": _ts(do)},
        "pricing": {"type": "price_details", "price_details": {"price": cena}},
    }


def faktura(
    konto: uuid.UUID,
    identyfikator: str,
    powod: str,
    linie: list[dict[str, Any]],
    status: str = "paid",
    **zmiany: Any,
) -> dict[str, Any]:
    razem = sum(pozycja["amount"] for pozycja in linie)
    return {
        "id": identyfikator,
        "object": "invoice",
        "customer": "cus_test_1",
        "number": f"NX-{identyfikator}",
        "currency": "pln",
        "status": status,
        "billing_reason": powod,
        "amount_due": razem,
        "amount_paid": razem if status == "paid" else 0,
        "total": razem,
        "created": _ts(POCZATEK),
        "hosted_invoice_url": f"https://invoice.stripe.com/i/{identyfikator}",
        "invoice_pdf": f"https://pay.stripe.com/invoice/{identyfikator}/pdf",
        "status_transitions": {"paid_at": _ts(POCZATEK) if status == "paid" else None},
        "parent": {
            "type": "subscription_details",
            "subscription_details": {"subscription": "sub_test_1", "metadata": {"uzytkownik": str(konto)}},
        },
        "lines": {"object": "list", "data": linie},
        **zmiany,
    }


async def przyjmij(database: Database, *zdarzenia: dict[str, Any]) -> None:
    for tresc in zdarzenia:
        await przyjmij_zdarzenie(database, USTAWIENIA, tresc)


async def wiadomosc_z_kolejki(database: Database, kod: str) -> tuple[WiadomoscWKolejce, Wiadomosc]:
    """Wiersz kolejki danej wiadomości i wiadomość złożona z jego zmiennych."""
    [wiersz] = [pozycja for pozycja in await wiersze(database) if pozycja.kod == kod]
    return wiersz, korespondencja.zbuduj(kod, portal(), **wiersz.zmienne)


async def test_okres_probny_start_i_przypomnienie_przed_koncem(baza: Database) -> None:
    konto = await konto_klienta(baza)
    probna = subskrypcja(konto, "trialing", "price_osobisty", "osobisty", trial_end=_ts(KONIEC_PROBNEGO))
    faktura_probna = faktura(
        konto, "in_probna", "subscription_create", [linia("price_osobisty", 0, do=KONIEC_PROBNEGO)]
    )
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.created", probna, "evt_1"),
        zdarzenie("invoice.paid", faktura_probna, "evt_2"),
    )
    wiersz, wiadomosc = await wiadomosc_z_kolejki(baza, "okres-probny-start")
    assert wiersz.odbiorca == "anna.kowalska@example.com" and wiersz.konto == konto
    assert wiadomosc.temat == "Plan Osobisty: okres próbny do 5 października"
    assert "Pierwsza opłata: 89,00 zł brutto, 5 października 2026" in plasko(wiadomosc.tekst)
    assert "100 MB przestrzeni zamiast 1 GB" in wiadomosc.tekst
    assert "Dzień dobry, Anna." in wiadomosc.tekst

    await przyjmij(baza, zdarzenie("customer.subscription.trial_will_end", probna, "evt_3"))
    _, przypomnienie = await wiadomosc_z_kolejki(baza, "okres-probny-konczy-sie")
    assert przypomnienie.temat == "Okres próbny kończy się 5 października"
    assert "89,00 zł co miesiąc" in przypomnienie.tekst
    # Zapowiedź nie zmienia stanu subskrypcji.
    async with baza.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto)))
    assert rekord.status == "probna"


async def test_przypomnienie_pominiete_po_rezygnacji_w_okresie_probnym(baza: Database) -> None:
    konto = await konto_klienta(baza)
    probna = subskrypcja(konto, "trialing", "price_osobisty", "osobisty", cancel_at_period_end=True)
    await przyjmij(baza, zdarzenie("customer.subscription.trial_will_end", probna, "evt_1"))
    assert await kody_w_kolejce(baza) == []


async def test_zakup_pro_daje_plan_aktywny_z_rachunkiem(baza: Database) -> None:
    konto = await konto_klienta(baza)
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.created", subskrypcja(konto, "active", "price_pro", "pro"), "evt_1"),
        zdarzenie(
            "invoice.paid",
            faktura(konto, "in_pro", "subscription_create", [linia("price_pro", 24_900)]),
            "evt_2",
        ),
    )
    wiersz, wiadomosc = await wiadomosc_z_kolejki(baza, "plan-aktywny")
    assert wiadomosc.temat == "Plan Pro jest aktywny"
    assert wiersz.zmienne["pozycje"] == [
        {
            "opis": "Danaco Nexus — plan Pro",
            "szczegol": f"rozliczenie miesięczne, 28{NBSP}września – 28{NBSP}października 2026",
            "kwota": f"249,00{NBSP}zł",
        }
    ]
    assert "Razem: 249,00 zł brutto" in wiadomosc.tekst
    assert "Kolejna opłata: 249,00 zł brutto" in plasko(wiadomosc.tekst)
    assert "Faktura online: https://invoice.stripe.com/i/in_pro" in wiadomosc.tekst
    assert "Zapłacono: 28 września 2026, 14:00\n" in wiadomosc.tekst
    assert "Wersje plików – powrót do wczorajszej wersji dokumentu" in wiadomosc.tekst


async def test_grupa_rachunek_z_miejscami_i_kwota_odnowienia_z_cennika(baza: Database) -> None:
    konto = await konto_klienta(baza)
    linie = [linia("price_grupa", 24_900), linia("price_miejsce", 14_700, ilosc=3)]
    await przyjmij(
        baza, zdarzenie("invoice.paid", faktura(konto, "in_grupa", "subscription_create", linie), "e1")
    )
    wiersz, wiadomosc = await wiadomosc_z_kolejki(baza, "plan-aktywny")
    assert wiadomosc.temat == "Plan Grupa jest aktywny"
    assert [pozycja["opis"] for pozycja in wiersz.zmienne["pozycje"]] == [
        "Danaco Nexus — plan Grupa",
        "Miejsca w planie Grupa",
    ]
    assert f"3{NBSP}miejsca × 49,00{NBSP}zł miesięcznie" in wiersz.zmienne["pozycje"][1]["szczegol"]
    assert "Miejsca w grupie: 3 miejsca" in plasko(wiadomosc.tekst)
    # 249 zł za plan i 3 × 49 zł za miejsca.
    assert "Kolejna opłata: 396,00 zł brutto" in plasko(wiadomosc.tekst)


async def test_pierwsza_oplata_po_okresie_probnym_i_kolejne_odnowienie(baza: Database) -> None:
    konto = await konto_klienta(baza)
    probna = subskrypcja(konto, "trialing", "price_osobisty", "osobisty")
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.created", probna, "evt_1"),
        zdarzenie(
            "invoice.paid",
            faktura(konto, "in_0", "subscription_create", [linia("price_osobisty", 0, do=KONIEC_PROBNEGO)]),
            "evt_2",
        ),
        zdarzenie(
            "customer.subscription.updated", subskrypcja(konto, "active", "price_osobisty", "osobisty"), "e3"
        ),
        zdarzenie(
            "invoice.paid",
            faktura(
                konto, "in_1", "subscription_cycle", [linia("price_osobisty", 8_900, od=KONIEC_PROBNEGO)]
            ),
            "evt_4",
        ),
    )
    _, pierwsza = await wiadomosc_z_kolejki(baza, "platnosc-przyjeta")
    assert pierwsza.temat == "Plan Osobisty opłacony — okres próbny zakończony"
    assert "Opłacony okres: 5 października 2026 – 28 października 2026" in plasko(pierwsza.tekst)

    nastepny = datetime(2026, 11, 28, 12, tzinfo=UTC)
    await przyjmij(
        baza,
        zdarzenie(
            "invoice.paid",
            faktura(
                konto, "in_2", "subscription_cycle", [linia("price_osobisty", 8_900, od=KONIEC, do=nastepny)]
            ),
            "evt_5",
        ),
    )
    tematy = [
        korespondencja.zbuduj(wiersz.kod, portal(), **wiersz.zmienne).temat
        for wiersz in await wiersze(baza)
        if wiersz.kod == "platnosc-przyjeta"
    ]
    assert tematy[1] == "Płatność przyjęta — plan Osobisty odnowiony"


async def test_zmiana_planu_rezygnacja_i_wznowienie(baza: Database) -> None:
    konto = await konto_klienta(baza)
    await przyjmij(
        baza,
        zdarzenie(
            "customer.subscription.created", subskrypcja(konto, "active", "price_osobisty", "osobisty"), "e1"
        ),
        zdarzenie("customer.subscription.updated", subskrypcja(konto, "active", "price_pro", "pro"), "e2"),
    )
    _, zmiana = await wiadomosc_z_kolejki(baza, "plan-zmieniony")
    assert zmiana.temat == "Plan zmieniony na Pro"
    assert "Poprzednio: Osobisty, 89,00 zł miesięcznie" in plasko(zmiana.tekst)
    assert "Teraz: Pro, 249,00 zł miesięcznie" in plasko(zmiana.tekst)

    rezygnacja = subskrypcja(konto, "active", "price_pro", "pro", cancel_at_period_end=True)
    await przyjmij(baza, zdarzenie("customer.subscription.updated", rezygnacja, "e3"))
    _, potwierdzenie = await wiadomosc_z_kolejki(baza, "rezygnacja-przyjeta")
    assert potwierdzenie.temat == "Rezygnacja z planu Pro przyjęta"
    assert "Plan Pro działa do 28 października 2026 i nie odnowi się" in potwierdzenie.tekst
    # Zakres bez planu wynika z limitów planu domyślnego (dziś 100 MB i cztery zadania naraz).
    bez_planu = plasko(powiadomienia.zakres_bez_planu())
    assert bez_planu.startswith("100 MB przestrzeni, ")
    assert bez_planu in plasko(potwierdzenie.tekst)

    # Ponowne doręczenie tego samego zdarzenia nie daje drugiej wiadomości.
    await przyjmij(baza, zdarzenie("customer.subscription.updated", rezygnacja, "e3"))
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.updated", subskrypcja(konto, "active", "price_pro", "pro"), "e4"),
    )
    _, wznowienie = await wiadomosc_z_kolejki(baza, "plan-wznowiony")
    assert wznowienie.temat == "Plan Pro wznowiony"
    assert await kody_w_kolejce(baza) == ["plan-zmieniony", "rezygnacja-przyjeta", "plan-wznowiony"]


async def test_koniec_planu_po_nieudanych_platnosciach(baza: Database) -> None:
    konto = await konto_klienta(baza)
    aktywna = subskrypcja(konto, "active", "price_pro", "pro")
    koniec = {
        **aktywna,
        "status": "canceled",
        "ended_at": _ts(KONIEC),
        "cancellation_details": {"reason": "payment_failed"},
    }
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.created", aktywna, "e1"),
        zdarzenie("customer.subscription.deleted", koniec, "e2"),
    )
    _, wiadomosc = await wiadomosc_z_kolejki(baza, "plan-zakonczony")
    assert wiadomosc.temat == "Plan Pro się zakończył"
    assert "bo płatność za kolejny okres nie przeszła" in wiadomosc.tekst


async def test_nieudana_platnosc_i_potwierdzenie_w_banku(baza: Database) -> None:
    konto = await konto_klienta(baza)
    nieudana = faktura(
        konto,
        "in_zla",
        "subscription_cycle",
        [linia("price_pro", 24_900)],
        status="open",
        attempt_count=1,
        next_payment_attempt=_ts(datetime(2026, 10, 31, 9, tzinfo=UTC)),
    )
    await przyjmij(baza, zdarzenie("invoice.payment_failed", nieudana, "e1"))
    _, wiadomosc = await wiadomosc_z_kolejki(baza, "platnosc-nieudana")
    assert wiadomosc.temat == "Płatność za plan Pro nie przeszła"
    assert "Zapłać fakturę:\nhttps://invoice.stripe.com/i/in_zla" in wiadomosc.tekst
    assert "Kolejna próba: 31 października 2026" in plasko(wiadomosc.tekst)

    await przyjmij(baza, zdarzenie("invoice.payment_action_required", {**nieudana, "id": "in_3ds"}, "e2"))
    _, potwierdz = await wiadomosc_z_kolejki(baza, "platnosc-wymaga-potwierdzenia")
    assert potwierdz.temat == "Potwierdź płatność za plan Pro"
    async with baza.session() as session:
        statusy = {f.stripe_invoice_id: f.status for f in (await session.scalars(select(Faktura))).all()}
    assert statusy == {"in_zla": "open", "in_3ds": "open"}


async def test_zapowiedz_odnowienia_tylko_dla_planu_rocznego(baza: Database) -> None:
    konto = await konto_klienta(baza)
    miesieczna = {**faktura(konto, "", "upcoming", [linia("price_pro", 24_900)], status="draft"), "id": None}
    await przyjmij(baza, zdarzenie("invoice.upcoming", miesieczna, "e1"))
    assert await kody_w_kolejce(baza) == []

    roczna = {
        **faktura(konto, "", "upcoming", [linia("price_pro_rok", 249_000)], status="draft"),
        "id": None,
        "next_payment_attempt": _ts(KONIEC),
    }
    await przyjmij(baza, zdarzenie("invoice.upcoming", roczna, "e2"))
    _, wiadomosc = await wiadomosc_z_kolejki(baza, "odnowienie-wkrotce")
    assert wiadomosc.temat == "Plan Pro odnowi się 28 października"
    assert "Roczny plan Pro" in wiadomosc.tekst and "2 490,00 zł" in wiadomosc.tekst
    # Podgląd faktury nie jest fakturą — nie trafia na listę faktur.
    async with baza.session() as session:
        assert (await session.scalars(select(Faktura))).all() == []


async def test_przedluzenie_dostepu_tylko_z_galezi_doladowania(baza: Database) -> None:
    konto = await konto_klienta(baza)
    sesja = {
        "id": "cs_doladowanie",
        "object": "checkout.session",
        "mode": "payment",
        "payment_status": "paid",
        "customer": "cus_test_1",
        "client_reference_id": str(konto),
        "amount_total": 5_000,
        "amount_subtotal": 5_000,
        "currency": "pln",
        "created": _ts(POCZATEK),
        "metadata": {"uzytkownik": str(konto), "doladowanie": "1", "kwota_gr": "5000"},
    }
    await przyjmij(baza, zdarzenie("checkout.session.completed", sesja, "e1"))
    _, wiadomosc = await wiadomosc_z_kolejki(baza, "dostep-przedluzony")
    assert wiadomosc.temat == "Dostęp przedłużony — 50,00 zł"
    assert "Danaco Nexus — przedłużenie dostępu (płatność jednorazowa): 50,00 zł" in wiadomosc.tekst

    nieoplacona = {**sesja, "id": "cs_2", "payment_status": "unpaid"}
    await przyjmij(baza, zdarzenie("checkout.session.completed", nieoplacona, "e2"))
    assert await kody_w_kolejce(baza) == ["dostep-przedluzony"]


async def test_wlasciciel_instalacji_i_obce_zdarzenia_bez_wiadomosci(baza: Database) -> None:
    administrator = {**subskrypcja(ADMIN_OWNER, "active", "price_pro", "pro"), "customer": "cus_admin"}
    await przyjmij(
        baza,
        zdarzenie("customer.subscription.created", administrator, "e1"),
        zdarzenie(
            "invoice.paid",
            faktura(ADMIN_OWNER, "in_a", "subscription_create", [linia("price_pro", 24_900)]),
            "e2",
        ),
        zdarzenie(
            "invoice.paid", faktura(uuid.uuid4(), "in_obca", "subscription_create", [linia("x", 100)]), "e3"
        ),
    )
    assert await kody_w_kolejce(baza) == []


async def test_to_samo_zdarzenie_i_dwa_zdarzenia_o_jednej_fakturze_daja_jedna_wiadomosc(
    baza: Database,
) -> None:
    konto = await konto_klienta(baza)
    oplacona = faktura(konto, "in_pro", "subscription_create", [linia("price_pro", 24_900)])
    await przyjmij(
        baza,
        zdarzenie("invoice.paid", oplacona, "e1"),
        zdarzenie("invoice.paid", oplacona, "e1"),
        zdarzenie("invoice.paid", oplacona, "e2"),
    )
    assert await kody_w_kolejce(baza) == ["plan-aktywny"]


async def test_blad_kolejki_nie_cofa_zdarzenia(baza: Database, monkeypatch: pytest.MonkeyPatch) -> None:
    """Webhook z wyjątkiem oznacza zdarzenie jako błędne, a ponowienie Stripe odrzuca jako duplikat."""
    konto = await konto_klienta(baza)

    async def awaria(*_argumenty: Any, **_nazwane: Any) -> bool:
        raise RuntimeError("baza kolejki niedostępna")

    monkeypatch.setattr(kolejka_poczty, "dodaj", awaria)
    oplacona = faktura(konto, "in_pro", "subscription_create", [linia("price_pro", 24_900)])
    wynik = await przyjmij_zdarzenie(baza, USTAWIENIA, zdarzenie("invoice.paid", oplacona, "e1"))
    assert wynik["obsluzone"] is True
    async with baza.session() as session:
        assert (await session.get(ZdarzenieStripe, "e1")).status == "przetworzone"
    assert (await kredyty.stan(baza, konto)).saldo > 0


# --- dostęp w okresie ---------------------------------------------------------------------------


async def test_dostep_konczy_sie_i_wyczerpany_najwyzej_raz_na_okres(baza: Database) -> None:
    konto = await konto_klienta(baza)
    async with baza.session() as session:
        session.add(
            Subskrypcja(
                uzytkownik=str(konto), plan_kod="osobisty", status="aktywna", okres="miesiac", okres_do=KONIEC
            )
        )
    await kredyty.przydziel(baza, konto, 1_000, "odnowienie", "Plan Osobisty")
    await kredyty.obciaz(baza, konto, 800, uuid.uuid4())
    assert await kody_w_kolejce(baza) == []
    await kredyty.obciaz(baza, konto, 70, uuid.uuid4())
    await kredyty.obciaz(baza, konto, 50, uuid.uuid4())
    wiersz, wiadomosc = await wiadomosc_z_kolejki(baza, "dostep-konczy-sie")
    assert wiersz.zmienne["procent"] == 87
    assert "Wykorzystano 87 %" in wiadomosc.tekst and "od 20,00 zł" in wiadomosc.tekst

    await kredyty.obciaz(baza, konto, 500, uuid.uuid4())
    with pytest.raises(kredyty.BrakKredytow):
        await kredyty.sprawdz_przed_zleceniem(baza, konto)
    assert await kody_w_kolejce(baza) == ["dostep-konczy-sie", "dostep-wyczerpany"]
    _, wyczerpany = await wiadomosc_z_kolejki(baza, "dostep-wyczerpany")
    assert wyczerpany.temat == "Dostęp w tym okresie się wyczerpał"

    # Nowy okres rozliczeniowy: przypomnienie znów możliwe.
    async with baza.session() as session:
        await session.execute(
            update(Subskrypcja)
            .values(okres_do=KONIEC + timedelta(days=30))
            .where(Subskrypcja.uzytkownik == str(konto))
        )
    await kredyty.obciaz(baza, konto, 1, uuid.uuid4())
    assert (await kody_w_kolejce(baza)).count("dostep-wyczerpany") == 2


async def test_bez_oplaconego_planu_nie_ma_wiadomosci_o_dostepie(baza: Database) -> None:
    konto = await konto_klienta(baza)
    await kredyty.przydziel(baza, konto, 100, "start", "Przydział startowy")
    await kredyty.obciaz(baza, konto, 100, uuid.uuid4())
    assert await kody_w_kolejce(baza) == []


# --- grupa --------------------------------------------------------------------------------------


@pytest.fixture
def client(settings_portalu: Settings) -> Iterator[TestClient]:
    async def haslo_administratora(baza: Database) -> None:
        # Logowanie w aplikacji odmawia (503), dopóki instalacja nie ma hasła administratora.
        await set_admin_credentials(baza, "admin", "Haslo-Administratora-2026")

    w_bazie(settings_portalu, haslo_administratora)
    with TestClient(create_app(settings_portalu)) as test_client:
        yield test_client


def w_bazie(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            await database.create_schema()
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


async def konto_z_haslem(database: Database, email: str, nazwa: str, plan: str = "osobisty") -> uuid.UUID:
    from nexus.portal.konta import utworz_konto

    async with database.session() as session:
        uzytkownik = await utworz_konto(session, email=email, haslo=HASLO, name=nazwa)
        uzytkownik.plan = plan
        await session.flush()
        return uzytkownik.id


def zaloguj(klient: TestClient, email: str, przegladarka: str = "testowa") -> Any:
    klient.cookies.clear()
    return klient.post(
        "/api/auth/login",
        json={"username": email, "password": HASLO},
        headers={**HEADERS, "User-Agent": przegladarka},
    )


def test_grupa_zaproszenie_odlaczenie_przekazanie_i_rozwiazanie(
    client: TestClient, settings_portalu: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    import nexus.api.modules.grupy as api_grupy

    async def bez_chmury(*_argumenty: Any) -> None:
        return None

    monkeypatch.setattr(api_grupy, "uzgodnij_limit_po_zmianie_planu", bez_chmury)

    async def przygotuj(baza: Database) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID]:
        szef = await konto_z_haslem(baza, "szef@example.com", "Marek Kowalski", plan="zespol")
        ola = await konto_z_haslem(baza, "ola@example.com", "Ola")
        piotr = await konto_z_haslem(baza, "piotr@example.com", "Piotr")
        async with baza.session() as session:
            for konto in (szef, ola):
                session.add(
                    Subskrypcja(
                        uzytkownik=str(konto), plan_kod="zespol", status="aktywna", okres_do=KONIEC, miejsca=4
                    )
                )
        return szef, ola, piotr

    szef, ola, piotr = w_bazie(settings_portalu, przygotuj)
    assert zaloguj(client, "szef@example.com").status_code == 200
    assert client.post("/api/grupa", json={"nazwa": "Rodzina Kowalskich"}, headers=HEADERS).status_code == 201

    odpowiedz = client.post("/api/grupa/zaproszenia", json={"email": "Ola@Example.com"}, headers=HEADERS)
    assert odpowiedz.status_code == 201, odpowiedz.text
    odsylacz = odpowiedz.json()["odsylacz"]
    zaproszenie = w_bazie(settings_portalu, lambda baza: wiadomosc_z_kolejki(baza, "zaproszenie-do-grupy"))
    wiersz, wiadomosc = zaproszenie
    assert wiersz.odbiorca == "ola@example.com"
    # Wiadomość niesie ten sam odsyłacz, który usługa zwraca interfejsowi — z adresem bazowym.
    assert f"Przyjmij zaproszenie:\nhttps://danaco-nexus.pl{odsylacz}\n" in wiadomosc.tekst
    assert "Marek Kowalski (szef@example.com) zaprasza Cię" in wiadomosc.tekst
    assert wiadomosc.temat == "Zaproszenie do grupy w Danaco Nexus"
    assert "„Rodzina Kowalskich”" in wiadomosc.tekst

    token = odsylacz.split("zaproszenie=")[1]
    for email, kto in (("ola@example.com", ola), ("piotr@example.com", piotr)):
        if kto == piotr:
            zaloguj(client, "szef@example.com")
            nowy = client.post("/api/grupa/zaproszenia", json={"email": email}, headers=HEADERS).json()[
                "odsylacz"
            ]
            token = nowy.split("zaproszenie=")[1]
        assert zaloguj(client, email).status_code == 200
        assert client.post("/api/grupa/przyjmij", json={"token": token}, headers=HEADERS).status_code == 200

    # Własne wyjście nie daje wiadomości; odłączenie przez założyciela — tak.
    assert zaloguj(client, "szef@example.com").status_code == 200
    assert client.delete(f"/api/grupa/czlonkowie/{piotr}", headers=HEADERS).status_code == 200
    _, odlaczony = w_bazie(settings_portalu, lambda baza: wiadomosc_z_kolejki(baza, "grupa-opuszczona"))
    assert "Twoje konto odłączono od grupy „Rodzina Kowalskich”" in odlaczony.tekst

    assert (
        client.post("/api/grupa/zalozyciel", json={"uzytkownik_id": str(ola)}, headers=HEADERS).status_code
        == 200
    )
    wiersz, przejecie = w_bazie(
        settings_portalu, lambda baza: wiadomosc_z_kolejki(baza, "grupa-nowy-zalozyciel")
    )
    assert wiersz.odbiorca == "ola@example.com"
    assert "Przekazanie od: Marek Kowalski (szef@example.com)" in plasko(przejecie.tekst)
    assert "Członkowie: 2 osoby" in plasko(przejecie.tekst)

    assert zaloguj(client, "ola@example.com").status_code == 200
    assert client.delete("/api/grupa", headers=HEADERS).status_code == 200
    odbiorcy = w_bazie(
        settings_portalu,
        lambda baza: _odbiorcy_kodu(baza, "grupa-opuszczona"),
    )
    assert odbiorcy == ["piotr@example.com", "szef@example.com"]


async def _odbiorcy_kodu(database: Database, kod: str) -> list[str]:
    return [wiersz.odbiorca for wiersz in await wiersze(database) if wiersz.kod == kod]


# --- nowe logowanie i hasło w aplikacji ---------------------------------------------------------

FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"
CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"


def test_nowe_logowanie_tylko_z_nieznanego_urzadzenia(client: TestClient, settings_portalu: Settings) -> None:
    rejestracja = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "anna@example.com", "password": HASLO, "name": "Anna"},
        headers={**HEADERS, "User-Agent": CHROME},
    )
    assert rejestracja.status_code == 201, rejestracja.text
    for przegladarka in (CHROME, CHROME):
        assert zaloguj(client, "anna@example.com", przegladarka).status_code == 200
    assert w_bazie(settings_portalu, kody_w_kolejce) == []

    client.cookies.clear()
    portalowe = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "anna@example.com", "password": HASLO},
        headers={**HEADERS, "User-Agent": FIREFOX},
    )
    assert portalowe.status_code == 200
    assert zaloguj(client, "anna@example.com", FIREFOX).status_code == 200
    wiersz, wiadomosc = w_bazie(settings_portalu, lambda baza: wiadomosc_z_kolejki(baza, "nowe-logowanie"))
    assert wiersz.odbiorca == "anna@example.com"
    assert "Urządzenie: Firefox na Linuksie" in plasko(wiadomosc.tekst)
    # W bazie tylko skróty urządzeń — bez adresu IP i nagłówka User-Agent.
    odciski = w_bazie(
        settings_portalu,
        lambda baza: _odciski(baza),
    )
    assert len(odciski) == 2 and all(re.fullmatch(r"[0-9a-f]{64}", odcisk) for odcisk in odciski)


async def _odciski(database: Database) -> list[str]:
    async with database.session() as session:
        return list((await session.scalars(select(UrzadzenieLogowania.odcisk))).all())


async def test_pierwsze_logowanie_bez_znanych_urzadzen_nie_alarmuje(baza: Database) -> None:
    konto = await konto_klienta(baza)
    assert await logowania.zapamietaj(baza, konto, FIREFOX, "198.51.100.23") is False
    assert await logowania.zapamietaj(baza, konto, FIREFOX, "198.51.100.99") is False
    assert await logowania.zapamietaj(baza, konto, CHROME, "198.51.100.23") is True


def test_zmiana_hasla_w_aplikacji_wysyla_powiadomienie(
    client: TestClient, settings_portalu: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapis = NadawcaZapisujacy()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: zapis)
    w_bazie(settings_portalu, lambda baza: konto_z_haslem(baza, "anna@example.com", "Anna"))
    assert zaloguj(client, "anna@example.com", FIREFOX).status_code == 200
    zmiana = client.post(
        "/api/konto/haslo",
        json={"current_password": HASLO, "new_password": "Nowe-Haslo-Klienta-2026", "wyloguj_wszedzie": True},
        headers={**HEADERS, "User-Agent": FIREFOX},
    )
    assert zmiana.status_code == 200, zmiana.text
    [(odbiorca, wiadomosc)] = zapis.wyslane
    assert odbiorca == "anna@example.com" and wiadomosc.kod == "haslo-zmienione"
    assert "Okno aplikacji, w którym to zrobiono, zostaje zalogowane" in wiadomosc.tekst
    # Bez wylogowania wiadomość mówi, że urządzenia działają dalej i jak je wylogować.
    druga = client.post(
        "/api/konto/haslo",
        json={"current_password": "Nowe-Haslo-Klienta-2026", "new_password": "Trzecie-Haslo-Klienta-2026"},
        headers={**HEADERS, "User-Agent": FIREFOX},
    )
    assert druga.status_code == 200, druga.text
    assert "Zalogowane urządzenia działają dalej" in zapis.wyslane[-1][1].tekst
    assert "Urządzenie: Firefox na Linuksie" in plasko(wiadomosc.tekst)


# --- zmiana dokumentów --------------------------------------------------------------------------


async def test_zmiana_dokumentow_z_wyprzedzeniem_do_aktywnych_kont(baza: Database) -> None:
    dzis = date(2026, 9, 28)
    za_wczesnie = zmiana_dokumentow.Zapowiedz(date(2026, 10, 11), {"regulamin": "1.4"}, ["Nowy rozdział."])
    with pytest.raises(zmiana_dokumentow.BladZapowiedzi, match="najwcześniej 2026-10-12"):
        zmiana_dokumentow.sprawdz(za_wczesnie, dzis)
    zapowiedz = zmiana_dokumentow.Zapowiedz(
        date(2026, 10, 12),
        {"prywatnosc": "1.4", "regulamin": "1.4"},
        ["Nowy dostawca poczty.", "Nowe limity."],
    )
    zmiana_dokumentow.sprawdz(zapowiedz, dzis)

    await konto_klienta(baza, "anna@example.com", "Anna")
    await konto_klienta(baza, "jan@example.com", "Jan")
    await konto_klienta(baza, "probny-1@goscie.danaco-nexus.local", "Konto próbne")
    nieaktywne = await konto_klienta(baza, "stare@example.com", "Stare")
    async with baza.session() as session:
        (await session.get(PortalUser, nieaktywne)).active = False

    assert await zmiana_dokumentow.zakolejkuj(baza, zapowiedz, "https://danaco-nexus.pl") == (2, 2)
    assert await zmiana_dokumentow.zakolejkuj(baza, zapowiedz, "https://danaco-nexus.pl") == (2, 0)
    wiersz = (await wiersze(baza))[0]
    wiadomosc = korespondencja.zbuduj("zmiana-dokumentow", portal(), **wiersz.zmienne)
    assert wiadomosc.temat == "Zmiany w dokumentach Nexusa od 12 października"
    assert "Zmiany w regulaminie i polityce prywatności od 12 października" in wiadomosc.tekst
    assert "obowiązują nowe wersje: regulamin 1.4 i polityka prywatności 1.4" in wiadomosc.tekst
    assert "https://danaco-nexus.pl/portal/regulamin" in wiadomosc.tekst


# --- diagnostyka --------------------------------------------------------------------------------


async def test_diagnostyka_ostrzega_o_pustych_danych_spolki(
    settings_portalu: Settings, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus.doctor import check_korespondencja

    wynik = await check_korespondencja(settings_portalu)
    assert (wynik.ok, wynik.ostrzezenie) == (True, True)
    assert "NEXUS_PORTAL_FIRMA_ADRES" in wynik.detail and "NEXUS_PORTAL_FIRMA_REJESTR" in wynik.detail

    monkeypatch.setenv("NEXUS_PORTAL_FIRMA_ADRES", "Adres testowy")
    monkeypatch.setenv("NEXUS_PORTAL_FIRMA_REJESTR", "Rejestr testowy")
    wynik = await check_korespondencja(settings_portalu)
    assert (wynik.ok, wynik.ostrzezenie) == (True, False)

    async with baza.session() as session:
        session.add(
            WiadomoscWKolejce(
                klucz="stara",
                kod="nowe-logowanie",
                odbiorca="a@example.com",
                utworzona_at=utcnow() - timedelta(hours=2),
            )
        )
    wynik = await check_korespondencja(settings_portalu)
    assert wynik.ostrzezenie is True and "czeka w kolejce" in wynik.detail


async def test_usuniecie_konta_zabiera_kolejke_i_urzadzenia(
    settings_portalu: Settings, baza: Database
) -> None:
    from nexus.usuwanie_konta import usun_dane_konta

    konto = await konto_klienta(baza)
    await logowania.zapamietaj(baza, konto, FIREFOX, "198.51.100.23")
    await kolejka_poczty.dodaj(
        baza, "nowe-logowanie", "anna@example.com", przyklady("nowe-logowanie"), "k", konto
    )
    await usun_dane_konta(settings_portalu, baza, konto)
    assert await wiersze(baza) == []
    assert await _odciski(baza) == []


def test_polecenie_zmiana_dokumentow_najpierw_liczy_potem_kolejkuje(
    settings_portalu: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    import nexus.cli as cli

    monkeypatch.setattr(cli, "get_settings", lambda: settings_portalu)
    w_bazie(settings_portalu, lambda baza: konto_klienta(baza, "anna@example.com", "Anna"))
    od = (utcnow() + timedelta(days=20)).date().isoformat()
    polecenie = ["zmiana-dokumentow", "--od", od, "--dokument", "regulamin=1.4", "--zmiana", "Nowy rozdział."]

    assert cli.main(polecenie) == 0
    wyjscie = capsys.readouterr().out
    assert f"dla 1{NBSP}konto" in wyjscie
    # Bez SMTP kolejka odda wiadomości do dziennika — administrator musi to zobaczyć od razu.
    assert wyjscie.startswith("UWAGA: poczta nie wychodzi")
    assert w_bazie(settings_portalu, kody_w_kolejce) == []

    assert cli.main([*polecenie, "--wyslij"]) == 0
    assert "dodano 1" in capsys.readouterr().out
    assert w_bazie(settings_portalu, kody_w_kolejce) == ["zmiana-dokumentow"]

    za_wczesnie = ["zmiana-dokumentow", "--od", utcnow().date().isoformat(), "--dokument", "regulamin=1.4"]
    assert cli.main([*za_wczesnie, "--zmiana", "Nowy rozdział."]) == 1
    assert "najwcześniej" in capsys.readouterr().err
