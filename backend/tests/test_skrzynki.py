"""Moduł skrzynek: założenie przy opłaconym planie, nazwy i kolizje, wyłączony moduł (atrapa Stalwarta)."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import pytest
from skrzynki_pomoc import (  # noqa: F401
    DOMENA,
    atrapa,
    database,
    klient,
    konto_portalu,
    powitania,
    settings,
    ustawienia,
    ustawienia_skrzynek,
)
from sqlalchemy import select
from stalwart_atrapa import AtrapaStalwarta

from nexus.api.files import zajete_miejsce
from nexus.config import Settings
from nexus.db import Database
from nexus.mail import load_accounts
from nexus.platnosci.uprawnienia import limity_planu
from nexus.skrzynki import uslugi
from nexus.skrzynki.adresy import BladNazwy, nazwa_skrzynki, propozycja
from nexus.skrzynki.klient import KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek
from nexus.skrzynki.model import STAN_CZYNNA, STAN_ZAKLADANA, Skrzynka

MB = 1024 * 1024


# --- nazwy ---


@pytest.mark.parametrize(
    ("wpis", "nazwa"),
    [
        ("jan.nowak", "jan.nowak"),
        ("  Jan.Nowak ", "jan.nowak"),
        ("jan.nowak@nexus.mail.pl", "jan.nowak"),
        ("a-b.c9", "a-b.c9"),
    ],
)
def test_poprawne_nazwy(wpis: str, nazwa: str) -> None:
    assert nazwa_skrzynki(wpis, DOMENA) == nazwa


@pytest.mark.parametrize(
    ("wpis", "powod"),
    [
        ("jan@nexus.pl", "domena innej firmy"),
        ("jan@gmail.com", "zawsze kończy się na @nexus.mail.pl"),
        ("ab", "od 3 do 30"),
        ("x" * 31, "od 3 do 30"),
        ("józef", "bez polskich znaków"),
        (".jan", "zaczynać się"),
        ("jan-", "zaczynać się"),
        ("jan..nowak", "dwóch kropek"),
        ("postmaster", "zastrzeżona"),
        ("pomoc.nexus", "zastrzeżona"),
        ("danaco.biuro", "zastrzeżona"),
    ],
)
def test_odrzucone_nazwy(wpis: str, powod: str) -> None:
    with pytest.raises(BladNazwy, match=powod):
        nazwa_skrzynki(wpis, DOMENA)


def test_propozycja_z_imienia_i_nazwiska() -> None:
    assert propozycja("Łukasz Żółć", "", DOMENA) == "lukasz.zolc"
    assert propozycja("", "Anna.Kowalska@example.com", DOMENA) == "anna.kowalska"
    assert propozycja("", "", DOMENA) == ""


# --- założenie ---


async def test_zaklada_skrzynke_przy_oplaconym_planie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database, plan="pro", status="aktywna")

    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "Jan.Nowak")

    assert skrzynka.adres == "jan.nowak@nexus.mail.pl"
    assert skrzynka.stan == STAN_CZYNNA and skrzynka.stalwart_id
    konto = atrapa.konto_adresu("jan.nowak@nexus.mail.pl")
    assert konto is not None
    # Limit miejsca skrzynki to przestrzeń planu Pro.
    assert konto.limity == {"maxDiskQuota": 2048 * MB}
    # Moduł Poczta widzi skrzynkę bez ręcznej konfiguracji IMAP/SMTP.
    (wpis,) = load_accounts(settings, owner)
    assert wpis.address == wpis.login == "jan.nowak@nexus.mail.pl"
    assert wpis.imap_host == ustawienia.serwer_poczty and wpis.smtp_security == "ssl"
    assert atrapa.sprawdz_logowanie(wpis.login, wpis.password)


@pytest.mark.parametrize(
    ("plan", "status", "powod"),
    [
        ("pro", "brak", "okresie próbnym"),
        ("osobisty", "probna", "okresie próbnym"),
        ("pro", "anulowana", "okresie próbnym"),
    ],
)
async def test_bez_oplaconego_planu_nie_ma_skrzynki(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    plan: str,
    status: str,
    powod: str,
) -> None:
    owner = await konto_portalu(database, plan=plan, status=status)

    with pytest.raises(uslugi.BladSkrzynki, match=powod) as odmowa:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "jan.nowak")

    assert odmowa.value.status == 402
    assert atrapa.konta == {}
    stan = await uslugi.stan_konta(ustawienia, database, owner)
    assert not stan["mozna_zalozyc"] and "okresie próbnym" in stan["powod"]


async def test_limit_liczby_skrzynek_planu(
    settings: Settings, ustawienia: UstawieniaSkrzynek, database: Database, klient: KlientStalwart
) -> None:
    owner = await konto_portalu(database, plan="osobisty", status="aktywna")
    await uslugi.zaloz(settings, ustawienia, database, klient, owner, "anna")

    with pytest.raises(uslugi.BladSkrzynki, match="obejmuje 1 skrzynkę") as odmowa:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "anna2")

    assert odmowa.value.status == 402
    stan = await uslugi.stan_konta(ustawienia, database, owner)
    assert stan["limit"] == 1 and not stan["mozna_zalozyc"]
    assert [skrzynka["adres"] for skrzynka in stan["skrzynki"]] == ["anna@nexus.mail.pl"]


async def test_zajety_adres_i_propozycje(
    settings: Settings, ustawienia: UstawieniaSkrzynek, database: Database, klient: KlientStalwart
) -> None:
    pierwszy = await konto_portalu(database)
    drugi = await konto_portalu(database)
    await uslugi.zaloz(settings, ustawienia, database, klient, pierwszy, "jan.nowak")
    await uslugi.zaloz(settings, ustawienia, database, klient, pierwszy, "jan.nowak2")

    with pytest.raises(uslugi.BladSkrzynki, match="jest już zajęty") as kolizja:
        await uslugi.zaloz(settings, ustawienia, database, klient, drugi, "jan.nowak")
    assert kolizja.value.status == 409

    sprawdzenie = await uslugi.sprawdz_nazwe(ustawienia, database, "jan.nowak")
    assert not sprawdzenie["wolny"]
    assert sprawdzenie["propozycje"] == ["jan.nowak3", "jan.nowak4", "jan.nowak5"]
    wolna = await uslugi.sprawdz_nazwe(ustawienia, database, "ewa.nowak")
    assert wolna["wolny"] and wolna["adres"] == "ewa.nowak@nexus.mail.pl"


async def test_serwer_zna_adres_ktorego_nie_ma_w_bazie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    await klient.zaloz_konto("ewa", DOMENA, "HasloZInnegoMiejsca123", 0, "")
    owner = await konto_portalu(database)

    with pytest.raises(uslugi.BladSkrzynki, match="zajęty") as kolizja:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ewa")

    assert kolizja.value.status == 409
    async with database.session() as session:
        assert (await session.scalars(select(Skrzynka))).all() == []


async def test_zgubiona_odpowiedz_zostawia_skrzynke_do_uzgodnienia(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    atrapa.zgub_odpowiedz_na = "x:Account/set"

    with pytest.raises(uslugi.BladSkrzynki) as odmowa:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "kasia")

    assert odmowa.value.status == 503
    (skrzynka,) = await uslugi.skrzynki_konta(database, owner)
    assert skrzynka.stan == STAN_ZAKLADANA and skrzynka.blad


async def test_bramka_otwarcia_uslugi(
    settings: Settings, database: Database, klient: KlientStalwart, atrapa: AtrapaStalwarta
) -> None:
    owner = await konto_portalu(database, email="tester@example.com")
    obcy = await konto_portalu(database)
    ustawienia = ustawienia_skrzynek(konta="tester@example.com")

    with pytest.raises(uslugi.BladSkrzynki, match="zamknięte") as zamkniete:
        await uslugi.zaloz(settings, ustawienia, database, klient, obcy, "obcy")
    assert zamkniete.value.status == 403

    await uslugi.zaloz(settings, ustawienia, database, klient, owner, "tester")
    assert atrapa.konto_adresu("tester@nexus.mail.pl") is not None


async def test_modul_bez_ustawien_niczego_nie_zaklada(
    settings: Settings, database: Database, atrapa: AtrapaStalwarta
) -> None:
    wylaczone = UstawieniaSkrzynek()
    klient = KlientStalwart(wylaczone, transport=atrapa.transport())
    owner = await konto_portalu(database)

    stan = await uslugi.stan_konta(wylaczone, database, owner)
    with pytest.raises(uslugi.BladSkrzynki) as odmowa:
        await uslugi.zaloz(settings, wylaczone, database, klient, owner, "jan")

    assert not stan["wlaczone"] and not stan["dostepne"] and not stan["mozna_zalozyc"]
    assert odmowa.value.status == 503
    assert atrapa.zadania == [], "bez ustawień moduł nie łączy się z serwerem poczty"


# --- limit miejsca ---


async def test_limit_skrzynki_to_przestrzen_planu(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database, plan="osobisty", status="aktywna")
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ola")
    assert atrapa.konta[skrzynka.stalwart_id].limity == {"maxDiskQuota": 1024 * MB}

    # Zmiana planu: uzgodnienie ustawia limit nowego planu, a ponowne wywołanie nic nie zmienia.
    assert await uslugi.wyrownaj_limit(
        database, klient, skrzynka, uslugi.limit_planu(limity_planu("pro", "aktywna"))
    )
    assert atrapa.konta[skrzynka.stalwart_id].limity == {"maxDiskQuota": 2048 * MB}
    zapytania = len(atrapa.zadania)
    assert not await uslugi.wyrownaj_limit(database, klient, skrzynka, 2048 * MB)
    assert len(atrapa.zadania) == zapytania


async def test_zajetosc_skrzynki_liczy_sie_do_przestrzeni_konta(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ola")
    cudza = await uslugi.zaloz(settings, ustawienia, database, klient, obcy, "obcy")
    atrapa.konta[skrzynka.stalwart_id].uzyte_bajty = 5 * MB
    atrapa.konta[cudza.stalwart_id].uzyte_bajty = 7 * MB

    await uslugi.odswiez_uzycie(database, klient, owner)

    assert await zajete_miejsce(database, owner) == 5 * MB
    # Pomiar dotyczy wyłącznie skrzynek konta, które pytało.
    assert await zajete_miejsce(database, obcy) == 0
    (opisana,) = (await uslugi.stan_konta(ustawienia, database, owner))["skrzynki"]
    assert opisana["uzyte_bajty"] == 5 * MB and opisana["pomiar_at"]

    # Serwer nie odpowiada: zostaje poprzedni pomiar, ekran działa.
    atrapa.awaria = "polaczenie"
    await uslugi.odswiez_uzycie(database, klient, owner)
    assert await zajete_miejsce(database, owner) == 5 * MB


# --- hasła aplikacji ---


async def test_hasla_aplikacji_zakladanie_limit_i_odwolanie(
    settings: Settings, database: Database, klient: KlientStalwart, atrapa: AtrapaStalwarta
) -> None:
    ustawienia = ustawienia_skrzynek(hasla_aplikacji=2)
    owner = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "piotr")

    telefon, tajne = await uslugi.utworz_haslo_aplikacji(
        settings, ustawienia, database, klient, owner, skrzynka.id, "  Telefon  "
    )
    await uslugi.utworz_haslo_aplikacji(settings, ustawienia, database, klient, owner, skrzynka.id, "")

    assert telefon.etykieta == "Telefon"
    assert atrapa.sprawdz_logowanie("piotr@nexus.mail.pl", tajne)
    (opisana,) = (await uslugi.stan_konta(ustawienia, database, owner))["skrzynki"]
    assert [haslo["etykieta"] for haslo in opisana["hasla_aplikacji"]] == ["Telefon", "Program pocztowy"]
    assert tajne not in str(opisana), "treść hasła nie wraca w stanie skrzynki"
    with pytest.raises(uslugi.BladSkrzynki, match="najwyżej 2") as limit:
        await uslugi.utworz_haslo_aplikacji(
            settings, ustawienia, database, klient, owner, skrzynka.id, "Trzeci"
        )
    assert limit.value.status == 409

    await uslugi.odwolaj_haslo_aplikacji(settings, database, klient, owner, skrzynka.id, telefon.id)

    assert not atrapa.sprawdz_logowanie("piotr@nexus.mail.pl", tajne)
    assert len(await uslugi.hasla_konta(database, owner)) == 1
    # Hasło skrzynki, którego używa moduł Poczta, działa dalej.
    (wpis,) = load_accounts(settings, owner)
    assert atrapa.sprawdz_logowanie(wpis.login, wpis.password)


async def test_hasla_aplikacji_cudzej_skrzynki(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    anna = await konto_portalu(database)
    obcy = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, anna, "anna")
    haslo, tajne = await uslugi.utworz_haslo_aplikacji(
        settings, ustawienia, database, klient, anna, skrzynka.id, "Telefon"
    )

    with pytest.raises(uslugi.BladSkrzynki) as zalozenie:
        await uslugi.utworz_haslo_aplikacji(settings, ustawienia, database, klient, obcy, skrzynka.id, "x")
    with pytest.raises(uslugi.BladSkrzynki) as odwolanie:
        await uslugi.odwolaj_haslo_aplikacji(settings, database, klient, obcy, skrzynka.id, haslo.id)

    assert zalozenie.value.status == odwolanie.value.status == 404
    assert atrapa.sprawdz_logowanie("anna@nexus.mail.pl", tajne)
    assert await uslugi.hasla_konta(database, obcy) == []
