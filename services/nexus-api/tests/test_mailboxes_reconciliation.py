# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_mailboxes_reconciliation.py
# Responsibility:   Implements test_mailboxes_reconciliation.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Uzgodnienie skrzynek założonych wcześniej przez Nexusa: bez ograniczeń zależnych od planu."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import uuid
from datetime import timedelta

from mailboxes_help import (  # noqa: F401
    DOMENA,
    atrapa,
    database,
    klient,
    konto_portalu,
    nowe_haslo,
    podepnij_w_poczcie,
    serwer_imap,
    settings,
    ustawienia,
    zaloz_skrzynke,
    zmien_subskrypcje,
)
from office_help import MailServer, raw_message
from sqlalchemy import select
from stalwart_mock import AtrapaStalwarta

from nexus.config import Settings
from nexus.db import Database, StoredFile, utcnow
from nexus.mail import load_accounts
from nexus.mailboxes import services as uslugi
from nexus.mailboxes.client import KlientStalwart
from nexus.mailboxes.configuration import UstawieniaSkrzynek
from nexus.mailboxes.model import STAN_CZYNNA, STAN_USUWANA, STAN_WSTRZYMANA, STAN_ZAKLADANA, Skrzynka
from nexus.mailboxes.reconciliation import PracaSkrzynek, uzgodnij, wykonaj_zlecone_eksporty

MB = 1024 * 1024


async def _jedyna(database: Database, owner: uuid.UUID) -> Skrzynka:
    (skrzynka,) = await uslugi.skrzynki_konta(database, owner)
    return skrzynka


async def _pliki(database: Database, owner: uuid.UUID) -> list[StoredFile]:
    async with database.session() as session:
        return list((await session.scalars(select(StoredFile).where(StoredFile.owner_id == owner))).all())


async def test_utrata_planu_niczego_nie_wstrzymuje(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    """Poczta nie ma ograniczeń zależnych od planu: wygasły plan nie wstrzymuje
    skrzynki."""
    owner = await konto_portalu(database)
    await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "jan")
    (wpis,) = load_accounts(settings, owner)
    await zmien_subskrypcje(database, owner, "professional", "anulowana")

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert "wstrzymane" not in wynik and "skasowane" not in wynik
    assert (await _jedyna(database, owner)).stan == STAN_CZYNNA
    assert atrapa.dostarcz("jan@nexus.mail.pl") == 250
    assert atrapa.sprawdz_logowanie(wpis.login, wpis.password)
    # Nawet po miesiącach skrzynka zostaje, a nic nie jest eksportowane ani kasowane.
    assert "skasowane" not in await uzgodnij(
        settings, ustawienia, database, klient, utcnow() + timedelta(days=90)
    )
    assert atrapa.konto_adresu("jan@nexus.mail.pl") is not None


async def test_dawniej_wstrzymana_skrzynka_wraca_do_pracy_i_nie_jest_kasowana(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "jan")
    # Stan zostawiony przez dawne uzgodnienie: wstrzymana 40 dni temu po utracie planu.
    await klient.wstrzymaj(skrzynka.stalwart_id)
    async with database.session() as session:
        rekord = await session.get(Skrzynka, skrzynka.id)
        assert rekord is not None
        rekord.stan, rekord.wstrzymana_at = STAN_WSTRZYMANA, utcnow() - timedelta(days=40)
    assert atrapa.dostarcz("jan@nexus.mail.pl") == 550

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["wznowione"] == 1 and "skasowane" not in wynik and "eksporty" not in wynik
    wznowiona = await _jedyna(database, owner)
    assert wznowiona.stan == STAN_CZYNNA and wznowiona.wstrzymana_at is None
    assert atrapa.dostarcz("jan@nexus.mail.pl") == 250
    assert wznowiona.id == skrzynka.id


async def test_limit_miejsca_z_dawnego_uzgodnienia_jest_zdejmowany(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ola")
    await klient.ustaw_limit(skrzynka.stalwart_id, 2048 * MB)

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["limity"] == 1
    assert atrapa.konta[skrzynka.stalwart_id].limity == {"maxDiskQuota": 0}
    assert (await _jedyna(database, owner)).limit_bajtow == 0
    assert "limity" not in await uzgodnij(settings, ustawienia, database, klient)


async def test_uzgodnienie_zapisuje_zajetosc(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ewa")
    atrapa.konta[skrzynka.stalwart_id].uzyte_bajty = 3 * MB

    await uzgodnij(settings, ustawienia, database, klient)

    zmierzona = await _jedyna(database, owner)
    assert zmierzona.uzyte_bajty == 3 * MB and zmierzona.pomiar_at is not None


async def test_zakladana_bez_wpisu_w_poczcie_jest_cofana(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    # Stan po przerwanym zakładaniu (sprzed rejestracji w Home): konto na serwerze, wiersz „zakladana”, brak
    # wpisu w Poczcie.
    await klient.zaloz_konto("kasia", DOMENA, nowe_haslo(), 0, "")
    async with database.session() as session:
        session.add(Skrzynka(owner_id=owner, adres="kasia@nexus.mail.pl", stan=STAN_ZAKLADANA))
    assert atrapa.konto_adresu("kasia@nexus.mail.pl") is not None

    # Świeża — zakładanie może jeszcze trwać.
    await uzgodnij(settings, ustawienia, database, klient)
    assert (await _jedyna(database, owner)).stan == STAN_ZAKLADANA

    wynik = await uzgodnij(settings, ustawienia, database, klient, utcnow() + timedelta(minutes=20))

    # Konto, do którego hasła nikt nie zna, znika; adres nie był wydany, więc wraca do puli.
    assert wynik["cofniete"] == 1
    assert atrapa.konto_adresu("kasia@nexus.mail.pl") is None
    assert await uslugi.skrzynki_konta(database, owner) == []
    assert not await uslugi.adres_zajety(database, "kasia@nexus.mail.pl")


async def test_zakladana_z_kontem_i_wpisem_jest_dokonczona(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    haslo = nowe_haslo()
    stalwart_id = await klient.zaloz_konto("adam", DOMENA, haslo, 2048 * MB, "")
    podepnij_w_poczcie(settings, ustawienia, owner, "adam@nexus.mail.pl", haslo, "Adam")
    async with database.session() as session:
        session.add(
            Skrzynka(
                owner_id=owner,
                adres="adam@nexus.mail.pl",
                stan=STAN_ZAKLADANA,
                utworzona_at=utcnow() - timedelta(hours=1),
            )
        )

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["dokonczone"] == 1
    skrzynka = await _jedyna(database, owner)
    assert skrzynka.stan == STAN_CZYNNA and skrzynka.stalwart_id == stalwart_id


async def test_uzgodnienie_konczy_przerwane_usuwanie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "igor")
    atrapa.awaria = "polaczenie"
    await uslugi.usun(settings, ustawienia, database, klient, owner, skrzynka.id, "igor@nexus.mail.pl")
    assert (await _jedyna(database, owner)).stan == STAN_USUWANA
    atrapa.awaria = ""

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["usuniete"] == 1
    assert atrapa.konto_adresu("igor@nexus.mail.pl") is None
    assert await uslugi.skrzynki_konta(database, owner) == []


async def test_blad_jednej_skrzynki_nie_zatrzymuje_pozostalych(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    pierwszy = await konto_portalu(database)
    drugi = await konto_portalu(database)
    zniknieta = await zaloz_skrzynke(settings, ustawienia, database, klient, pierwszy, "znika")
    await zaloz_skrzynke(settings, ustawienia, database, klient, drugi, "zostaje")
    del atrapa.konta[zniknieta.stalwart_id]

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["bledy"] == 1 and "wstrzymane" not in wynik
    # Brak konta na serwerze nie kasuje niczego — zostaje opis błędu do decyzji człowieka.
    zostawiona = await _jedyna(database, pierwszy)
    assert zostawiona.stan == STAN_CZYNNA and "nie ma na serwerze" in zostawiona.blad


async def test_zlecony_eksport_bez_skasowania(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    serwer_imap: MailServer,
) -> None:
    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ala")
    serwer_imap.add("INBOX", raw_message("Zdjęcia z wakacji"))

    try:
        await uslugi.zlec_eksport(ustawienia, database, obcy, skrzynka.id)
    except uslugi.BladSkrzynki as blad:
        assert blad.status == 404
    else:
        raise AssertionError("cudza skrzynka nie może zlecić eksportu")
    zlecona = await uslugi.zlec_eksport(ustawienia, database, owner, skrzynka.id)
    assert zlecona.eksport_zlecony_at is not None

    assert await wykonaj_zlecone_eksporty(settings, database) == 1

    (plik,) = await _pliki(database, owner)
    assert plik.meta["wiadomosci"] == 1
    po_eksporcie = await _jedyna(database, owner)
    assert po_eksporcie.stan == STAN_CZYNNA and po_eksporcie.eksport_zlecony_at is None
    assert po_eksporcie.eksport_plik_id == plik.id
    assert await _pliki(database, obcy) == []
    assert await wykonaj_zlecone_eksporty(settings, database) == 0


async def test_bez_ustawien_uzgodnienie_nic_nie_robi(
    settings: Settings, database: Database, atrapa: AtrapaStalwarta
) -> None:
    wylaczone = UstawieniaSkrzynek()
    klient = KlientStalwart(wylaczone, transport=atrapa.transport())
    owner = await konto_portalu(database)
    async with database.session() as session:
        session.add(Skrzynka(owner_id=owner, adres="x@nexus.mail.pl", stan=STAN_USUWANA, stalwart_id="k1"))

    assert await uzgodnij(settings, wylaczone, database, klient) == {}
    await PracaSkrzynek(settings, database, wylaczone, klient).krok()

    assert atrapa.zadania == []
    assert (await _jedyna(database, owner)).stan == STAN_USUWANA


async def test_praca_okresowa_uzgadnia_raz_na_dobe(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "ula")
    praca = PracaSkrzynek(settings, database, ustawienia, klient)

    await praca.krok()
    zapytania = len(atrapa.zadania)
    await praca.krok()

    assert zapytania > 0 and len(atrapa.zadania) == zapytania


# --- dawna lista nowych skrzynek (próg stażu zniesiony) ---


async def _na_dawnej_liscie(
    database: Database, klient: KlientStalwart, skrzynka: Skrzynka, atrapa: AtrapaStalwarta
) -> None:
    """Stan zostawiony przez dawne uzgodnienie: adres na liście ``nowe-skrzynki`` z niższym progiem
    wysyłki."""
    await klient.dodaj_do_listy("nowe-skrzynki", skrzynka.adres)
    await klient.przeladuj_listy()
    async with database.session() as session:
        rekord = await session.get(Skrzynka, skrzynka.id)
        assert rekord is not None
        rekord.na_liscie_nowych = True
    atrapa.akcje.clear()


async def test_uzgodnienie_zdejmuje_skrzynke_z_dawnej_listy_nowych(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "nowa")
    # Nowa skrzynka nie trafia już na listę: zwykły próg od pierwszej wiadomości.
    assert atrapa.klucze_listy("nowe-skrzynki") == []
    assert atrapa.wyslij("nowa@nexus.mail.pl", 31) == [250] * 31
    atrapa.wyslane.clear()
    await _na_dawnej_liscie(database, klient, skrzynka, atrapa)
    assert atrapa.klucze_listy("nowe-skrzynki") == ["nowa@nexus.mail.pl"]

    await uzgodnij(settings, ustawienia, database, klient)

    assert atrapa.klucze_listy("nowe-skrzynki") == []
    assert not (await _jedyna(database, owner)).na_liscie_nowych
    assert atrapa.akcje.count("ReloadLookupStores") == 1
    # Drugi bieg przy pustej liście niczego nie przeładowuje.
    await uzgodnij(settings, ustawienia, database, klient)
    assert atrapa.akcje.count("ReloadLookupStores") == 1


async def test_usuniecie_skrzynki_zdejmuje_ja_z_dawnej_listy(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    usuwana = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "raz")
    inna = await zaloz_skrzynke(settings, ustawienia, database, klient, obcy, "dwa")
    await _na_dawnej_liscie(database, klient, usuwana, atrapa)
    await _na_dawnej_liscie(database, klient, inna, atrapa)
    assert atrapa.klucze_listy("nowe-skrzynki") == ["dwa@nexus.mail.pl", "raz@nexus.mail.pl"]

    await uslugi.usun(settings, ustawienia, database, klient, owner, usuwana.id, "raz@nexus.mail.pl")
    await uzgodnij(settings, ustawienia, database, klient)

    assert atrapa.klucze_listy("nowe-skrzynki") == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
