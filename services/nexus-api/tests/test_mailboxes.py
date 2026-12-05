# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_mailboxes.py
# Responsibility:   Implements test_mailboxes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduł skrzynek: odesłanie do skrzynki konta Home, limit miejsca, hasła aplikacji, usuwanie (atrapa
Stalwarta).

Nexus nie zakłada skrzynek: skrzynkę ma konto od rejestracji w Nexus Home. Testy skrzynek założonych
wcześniej korzystają z ``zaloz_skrzynke`` z ``skrzynki_pomoc`` (stan sprzed rejestracji w Home).
"""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import pytest
from mailboxes_help import (  # noqa: F401
    PORT_ATRAPY,
    SERWER_ATRAPY,
    atrapa,
    database,
    klient,
    konto_portalu,
    serwer_imap,
    settings,
    ustawienia,
    ustawienia_skrzynek,
    zaloz_skrzynke,
)
from office_help import MailServer
from sqlalchemy import select
from stalwart_mock import AtrapaStalwarta

from nexus import mail
from nexus.api.files import zajete_miejsce
from nexus.config import Settings
from nexus.db import Database
from nexus.mail import MailConfig, MailError, load_accounts
from nexus.mailboxes import services as uslugi
from nexus.mailboxes.client import KlientStalwart
from nexus.mailboxes.configuration import UstawieniaSkrzynek
from nexus.mailboxes.model import STAN_USUWANA, NagrobekAdresu, Skrzynka

MB = 1024 * 1024


def load_accounts_or_empty(settings: Settings, owner: object) -> list[MailConfig]:
    try:
        return load_accounts(settings, owner)  # type: ignore[arg-type]
    except MailError:
        return []


# --- odesłanie do skrzynki konta ---


def test_nexus_nie_zaklada_skrzynek() -> None:
    """Nie ma usługi zakładania ani sprawdzania nazw; skrzynkę zakłada rejestracja w Nexus Home."""
    for nazwa in ("zaloz", "sprawdz_nazwe", "powod_odmowy", "podepnij_w_poczcie"):
        assert not hasattr(uslugi, nazwa), nazwa
    assert not hasattr(UstawieniaSkrzynek(), "konta"), "ustawienie otwierające zakładanie skrzynek zniknęło"


async def test_stan_odsyla_do_skrzynki_konta_home(
    settings: Settings, ustawienia: UstawieniaSkrzynek, database: Database
) -> None:
    owner = await konto_portalu(database, email="jan.nowak@nexus.mail.pl")
    ustawienia_nexusa = settings.model_copy(update={"home_url": "https://home.example/"})

    stan = await uslugi.stan_konta(ustawienia_nexusa, ustawienia, database, owner)

    assert stan["skrzynka_konta"] == {
        "adres": "jan.nowak@nexus.mail.pl",
        "w_domenie_nexusa": True,
        "panel_url": "https://home.example/account",
    }
    assert stan["domena"] == "nexus.mail.pl" and stan["skrzynki"] == []
    # Żadnego śladu zakładania: ani możliwości, ani limitu planu, ani propozycji adresu.
    assert not {"mozna_zalozyc", "powod", "limit", "plan", "propozycja", "przestrzen_bajtow"} & set(stan)


async def test_konto_z_innym_adresem_niz_domena_nexusa_tez_dostaje_odeslanie(
    settings: Settings, ustawienia: UstawieniaSkrzynek, database: Database
) -> None:
    owner = await konto_portalu(database, email="jan@example.com")

    stan = await uslugi.stan_konta(settings, ustawienia, database, owner)

    assert stan["skrzynka_konta"]["adres"] == "jan@example.com"
    assert stan["skrzynka_konta"]["w_domenie_nexusa"] is False


async def test_modul_bez_ustawien_niczego_nie_wola(
    settings: Settings, database: Database, atrapa: AtrapaStalwarta
) -> None:
    wylaczone = UstawieniaSkrzynek()
    owner = await konto_portalu(database)

    stan = await uslugi.stan_konta(settings, wylaczone, database, owner)

    assert not stan["wlaczone"] and not stan["dostepne"]
    assert atrapa.zadania == [], "bez ustawień moduł nie łączy się z serwerem poczty"


# --- miejsce: poczta bez przydziału ---


async def test_skrzynka_nie_ma_limitu_miejsca(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database, plan="premium", status="aktywna")
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ola")
    assert atrapa.konta[skrzynka.stalwart_id].limity == {}
    assert not hasattr(uslugi, "limit_planu"), "limit miejsca skrzynki nie wynika z planu"


async def test_zajetosc_skrzynki_jest_mierzona_ale_nie_liczy_sie_do_przestrzeni_na_pliki(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ola")
    cudza = await zaloz_skrzynke(settings, ustawienia, database, klient, obcy, "obcy")
    atrapa.konta[skrzynka.stalwart_id].uzyte_bajty = 5 * MB
    atrapa.konta[cudza.stalwart_id].uzyte_bajty = 7 * MB

    await uslugi.odswiez_uzycie(database, klient, owner)

    (opisana,) = (await uslugi.stan_konta(settings, ustawienia, database, owner))["skrzynki"]
    assert opisana["uzyte_bajty"] == 5 * MB and opisana["pomiar_at"]
    # Poczta nie zmniejsza miejsca na pliki.
    assert await zajete_miejsce(database, owner) == 0
    assert await zajete_miejsce(database, obcy) == 0
    # Pomiar dotyczy wyłącznie skrzynek konta, które pytało.
    (cudza_opis,) = (await uslugi.stan_konta(settings, ustawienia, database, obcy))["skrzynki"]
    assert cudza_opis["uzyte_bajty"] == 0

    # Serwer nie odpowiada: zostaje poprzedni pomiar, ekran działa.
    atrapa.awaria = "polaczenie"
    await uslugi.odswiez_uzycie(database, klient, owner)
    (po_awarii,) = (await uslugi.stan_konta(settings, ustawienia, database, owner))["skrzynki"]
    assert po_awarii["uzyte_bajty"] == 5 * MB


# --- hasła aplikacji ---


async def test_hasla_aplikacji_zakladanie_limit_i_odwolanie(
    settings: Settings, database: Database, klient: KlientStalwart, atrapa: AtrapaStalwarta
) -> None:
    ustawienia = ustawienia_skrzynek(hasla_aplikacji=2)
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "piotr")

    telefon, tajne = await uslugi.utworz_haslo_aplikacji(
        settings, ustawienia, database, klient, owner, skrzynka.id, "  Telefon  "
    )
    await uslugi.utworz_haslo_aplikacji(settings, ustawienia, database, klient, owner, skrzynka.id, "")

    assert telefon.etykieta == "Telefon"
    assert atrapa.sprawdz_logowanie("piotr@nexus.mail.pl", tajne)
    (opisana,) = (await uslugi.stan_konta(settings, ustawienia, database, owner))["skrzynki"]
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
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, anna, "anna")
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


# --- usunięcie i nagrobki ---


async def test_usuniety_adres_nie_wraca_do_puli(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "jan")
    await uslugi.utworz_haslo_aplikacji(settings, ustawienia, database, klient, owner, skrzynka.id, "Telefon")

    with pytest.raises(uslugi.BladSkrzynki, match="wpisz jej pełny adres") as bez_potwierdzenia:
        await uslugi.usun(settings, ustawienia, database, klient, owner, skrzynka.id, "jan")
    assert bez_potwierdzenia.value.status == 400
    assert await uslugi.usun(settings, ustawienia, database, klient, owner, skrzynka.id, "Jan@nexus.mail.pl")

    assert atrapa.konto_adresu("jan@nexus.mail.pl") is None
    assert load_accounts_or_empty(settings, owner) == []
    assert await uslugi.skrzynki_konta(database, owner) == []
    assert await uslugi.hasla_konta(database, owner) == []
    # Adres nie wraca do puli — ani dla tego samego konta, ani dla innego.
    assert await uslugi.adres_zajety(database, "jan@nexus.mail.pl")
    # Nagrobek trzyma skrót, nie adres usuniętego konta.
    async with database.session() as session:
        (nagrobek,) = (await session.scalars(select(NagrobekAdresu))).all()
    assert nagrobek.skrot == uslugi.skrot_adresu("jan@nexus.mail.pl") and "jan" not in nagrobek.skrot


async def test_usuwanie_przy_awarii_serwera_czeka_na_uzgodnienie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database, plan="premium", status="aktywna")
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ola")
    atrapa.awaria = "polaczenie"

    assert not await uslugi.usun(
        settings, ustawienia, database, klient, owner, skrzynka.id, "ola@nexus.mail.pl"
    )

    (usuwana,) = await uslugi.skrzynki_konta(database, owner)
    assert usuwana.stan == STAN_USUWANA and usuwana.blad
    assert await uslugi.adres_zajety(database, "ola@nexus.mail.pl")


async def test_usuniecie_konta_portalu_kasuje_skrzynki_od_razu(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from nexus import deletion_accounts as usuwanie_konta
    from nexus.mailboxes import client as modul_klienta
    from nexus.mailboxes import configuration as konfiguracja

    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "anna")
    await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "anna.firma")
    await zaloz_skrzynke(settings, ustawienia, database, klient, obcy, "obcy")
    monkeypatch.setattr(konfiguracja, "ustawienia_skrzynek", lambda: ustawienia)
    monkeypatch.setattr(modul_klienta, "KlientStalwart", lambda _ustawienia: klient)

    await usuwanie_konta._usun_skrzynki(settings, database, owner)

    assert atrapa.konto_adresu("anna@nexus.mail.pl") is None
    assert atrapa.konto_adresu("anna.firma@nexus.mail.pl") is None
    assert atrapa.konto_adresu("obcy@nexus.mail.pl") is not None
    assert await uslugi.skrzynki_konta(database, owner) == []
    assert len(await uslugi.skrzynki_konta(database, obcy)) == 1
    assert await uslugi.adres_zajety(database, "anna.firma@nexus.mail.pl")


async def test_usuniecie_konta_bez_modulu_skrzynek_niczego_nie_wola(
    settings: Settings, database: Database, atrapa: AtrapaStalwarta, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus import deletion_accounts as usuwanie_konta
    from nexus.mailboxes import configuration as konfiguracja
    from nexus.mailboxes.model import STAN_CZYNNA

    monkeypatch.setattr(konfiguracja, "ustawienia_skrzynek", UstawieniaSkrzynek)
    owner = await konto_portalu(database)
    async with database.session() as session:
        session.add(Skrzynka(owner_id=owner, adres="ola@nexus.mail.pl", stan=STAN_CZYNNA, stalwart_id="k9"))

    await usuwanie_konta._usun_skrzynki(settings, database, owner)

    # Bez ustawień serwera poczty: nagrobek i stan „usuwana” w bazie, żadnego połączenia —
    # resztę dokończy uzgodnienie, gdy moduł zostanie włączony.
    (skrzynka,) = await uslugi.skrzynki_konta(database, owner)
    assert skrzynka.stan == STAN_USUWANA
    assert await uslugi.adres_zajety(database, "ola@nexus.mail.pl")
    assert atrapa.zadania == []


def test_atrapa_serwera_nie_otwiera_kontroli_dla_innych_adresow(serwer_imap: MailServer) -> None:
    """Atrapa przepuszcza wyłącznie własny adres i port; sieć lokalna i zły port nadal odpadają."""
    mail.sprawdz_serwer(SERWER_ATRAPY, PORT_ATRAPY)
    for host, port in ((SERWER_ATRAPY, 993), ("10.0.0.1", PORT_ATRAPY), ("localhost", 465)):
        with pytest.raises(MailError):
            mail.sprawdz_serwer(host, port)
    assert serwer_imap.logins == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
