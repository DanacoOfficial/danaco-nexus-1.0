# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_mailboxes_client.py
# Responsibility:   Implements test_mailboxes_client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klient API zarządzania Stalwarta: kształt wywołań JMAP i obsługa błędów (atrapa HTTP)."""

from __future__ import annotations

from pathlib import Path

import pytest
from stalwart_mock import KLUCZ_API, AtrapaStalwarta

from nexus.mailboxes.client import (
    UPRAWNIENIA_WSTRZYMANEJ,
    BladSerweraPoczty,
    KlientStalwart,
    sciezka_api,
)
from nexus.mailboxes.configuration import UstawieniaSkrzynek

DOMENA = "nexus.mail.pl"


def ustawienia(**zmiany: object) -> UstawieniaSkrzynek:
    wartosci: dict[str, object] = {"stalwart_url": "http://127.0.0.1:8080", "stalwart_klucz": KLUCZ_API}
    wartosci.update(zmiany)
    return UstawieniaSkrzynek(**wartosci)  # type: ignore[arg-type]


@pytest.fixture
def atrapa() -> AtrapaStalwarta:
    return AtrapaStalwarta()


@pytest.fixture
def klient(atrapa: AtrapaStalwarta) -> KlientStalwart:
    return KlientStalwart(ustawienia(), transport=atrapa.transport())


def test_sciezka_api_z_adresu_w_sesji() -> None:
    # Sesja podaje publiczną nazwę serwera, a API słucha tylko na pętli zwrotnej.
    assert sciezka_api("https://mail.danaco-nexus.pl/jmap/") == "/jmap"
    assert sciezka_api("http://127.0.0.1:8080/jmap") == "/jmap"
    assert sciezka_api("/jmap/") == "/jmap"
    assert sciezka_api("") == ""


async def test_zaklada_konto_w_ksztalcie_stalwarta(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    identyfikator = await klient.zaloz_konto(
        "jan.nowak", DOMENA, "Haslo1234567890abcdef", 2048 * 1024**2, "Jan Nowak"
    )

    konto = atrapa.konta[identyfikator]
    assert konto.adres == "jan.nowak@nexus.mail.pl"
    assert konto.limity == {"maxDiskQuota": 2048 * 1024**2}
    assert konto.uprawnienia == {"@type": "Inherit"}
    assert konto.opis == "Jan Nowak"
    wywolanie = atrapa.zadania[-1]["methodCalls"][0]
    assert wywolanie[0] == "x:Account/set"
    nowe = wywolanie[1]["create"]["n0"]
    # Lista poświadczeń jako obiekt z kluczem „0”, nie tablica JSON; bez accountId.
    assert nowe["credentials"] == {"0": {"@type": "Password", "secret": "Haslo1234567890abcdef"}}
    assert nowe["locale"] == "pl-PL"
    assert "accountId" not in wywolanie[1]


async def test_zajety_adres_to_blad_konfliktu(klient: KlientStalwart) -> None:
    await klient.zaloz_konto("anna", DOMENA, "Haslo1234567890abcdef", 0, "")
    with pytest.raises(BladSerweraPoczty) as blad:
        await klient.zaloz_konto("anna", DOMENA, "InneHaslo1234567890", 0, "")
    assert blad.value.rodzaj == "primaryKeyViolation"
    assert blad.value.status == 409


async def test_szukanie_konta_porownuje_nazwe_dokladnie(klient: KlientStalwart) -> None:
    await klient.zaloz_konto("jan.kowalski", DOMENA, "Haslo1234567890abcdef", 0, "")
    await klient.zaloz_konto("jan", DOMENA, "Haslo1234567890abcdef", 0, "")

    znalezione = await klient.znajdz_konto("jan", DOMENA)

    assert znalezione is not None and znalezione.nazwa == "jan"
    assert await klient.znajdz_konto("ja", DOMENA) is None


async def test_limit_wstrzymanie_i_wznowienie(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    identyfikator = await klient.zaloz_konto("ola", DOMENA, "Haslo1234567890abcdef", 100, "")
    await klient.ustaw_limit(identyfikator, 1024**3)
    assert atrapa.konta[identyfikator].limity == {"maxDiskQuota": 1024**3}

    await klient.wstrzymaj(identyfikator)
    konto = await klient.konto(identyfikator)
    assert konto is not None and konto.wstrzymane
    # Wstrzymana skrzynka odrzuca pocztę przychodzącą, ale pozwala się zalogować (odczyt, eksport).
    assert atrapa.dostarcz("ola@nexus.mail.pl") == 550
    assert atrapa.sprawdz_logowanie("ola@nexus.mail.pl", "Haslo1234567890abcdef")
    wylaczone = atrapa.konta[identyfikator].uprawnienia["disabledPermissions"]
    assert set(wylaczone) == set(UPRAWNIENIA_WSTRZYMANEJ)
    assert "authenticate" not in wylaczone and "imapFetch" not in wylaczone

    await klient.wznow(identyfikator)
    konto = await klient.konto(identyfikator)
    assert konto is not None and not konto.wstrzymane
    assert atrapa.dostarcz("ola@nexus.mail.pl") == 250


async def test_usuniecie_konta_jest_idempotentne(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    identyfikator = await klient.zaloz_konto("ewa", DOMENA, "Haslo1234567890abcdef", 0, "")
    await klient.usun_konto(identyfikator)
    await klient.usun_konto(identyfikator)
    assert await klient.konto(identyfikator) is None
    assert atrapa.dostarcz("ewa@nexus.mail.pl") == 550


async def test_lista_wyszukiwania_bez_powtorzen(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    await klient.dodaj_do_listy("nowe-skrzynki", "jan@nexus.mail.pl")
    await klient.dodaj_do_listy("nowe-skrzynki", "jan@nexus.mail.pl")
    await klient.dodaj_do_listy("nowe-skrzynki-inne", "jan@nexus.mail.pl")
    assert atrapa.klucze_listy("nowe-skrzynki") == ["jan@nexus.mail.pl"]

    await klient.usun_z_listy("nowe-skrzynki", "jan@nexus.mail.pl")
    await klient.usun_z_listy("nowe-skrzynki", "jan@nexus.mail.pl")
    assert atrapa.klucze_listy("nowe-skrzynki") == []
    assert atrapa.klucze_listy("nowe-skrzynki-inne") == ["jan@nexus.mail.pl"]

    await klient.przeladuj_listy()
    assert atrapa.akcje == ["ReloadLookupStores"]


async def test_lista_dziala_po_przeladowaniu_a_limit_konczy_sie_kodem_452(
    atrapa: AtrapaStalwarta, klient: KlientStalwart
) -> None:
    """Stalwart 0.16.24: zapis listy działa dopiero po ReloadLookupStores; przekroczenie → 452."""
    await klient.dodaj_do_listy("nowe-skrzynki", "jan@nexus.mail.pl")
    assert atrapa.wyslij("jan@nexus.mail.pl", 31) == [250] * 31, "przed przeładowaniem bez progu"

    await klient.przeladuj_listy()
    atrapa.wyslane.clear()
    kody = atrapa.wyslij("jan@nexus.mail.pl", 31)
    assert kody[:30] == [250] * 30 and kody[30] == 452


@pytest.mark.parametrize("klucz", ["jan", "jan@", "@nexus.mail.pl", "jan@nexus", " jan@nexus.mail.pl"])
async def test_klucz_listy_to_pelny_adres(
    atrapa: AtrapaStalwarta, klient: KlientStalwart, klucz: str
) -> None:
    """Sama nazwa konta nie trafi w ``authenticated_as`` — limit nowych skrzynek by nie działał."""
    with pytest.raises(ValueError, match="pełnym adresem"):
        await klient.dodaj_do_listy("nowe-skrzynki", klucz)
    assert atrapa.klucze_listy("nowe-skrzynki") == []


async def test_haslo_aplikacji_zaklada_samo_konto(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    await klient.zaloz_konto("piotr", DOMENA, "Haslo1234567890abcdef", 0, "")
    adres = "piotr@nexus.mail.pl"

    nowe = await klient.utworz_haslo_aplikacji(adres, "Haslo1234567890abcdef", "Thunderbird")

    assert atrapa.sprawdz_logowanie(adres, nowe.haslo)
    # Wywołanie poszło z poświadczeniami konta, nie kluczem administratora.
    assert (adres, "x:AppPassword/set") in atrapa.wywolania
    await klient.odwolaj_haslo_aplikacji(adres, "Haslo1234567890abcdef", nowe.id)
    await klient.odwolaj_haslo_aplikacji(adres, "Haslo1234567890abcdef", nowe.id)
    assert not atrapa.sprawdz_logowanie(adres, nowe.haslo)


async def test_zle_haslo_konta_to_blad_uwierzytelnienia(klient: KlientStalwart) -> None:
    await klient.zaloz_konto("marek", DOMENA, "Haslo1234567890abcdef", 0, "")
    with pytest.raises(BladSerweraPoczty) as blad:
        await klient.utworz_haslo_aplikacji("marek@nexus.mail.pl", "zle-haslo", "Telefon")
    assert blad.value.rodzaj == "unauthorized"


async def test_brak_polaczenia_i_zgubiona_odpowiedz(atrapa: AtrapaStalwarta, klient: KlientStalwart) -> None:
    atrapa.zgub_odpowiedz_na = "x:Account/set"
    with pytest.raises(BladSerweraPoczty) as zgubiona:
        await klient.zaloz_konto("kasia", DOMENA, "Haslo1234567890abcdef", 0, "")
    # Zmiana weszła, ale klient tego nie wie — „polaczenie” mówi, że stan jest nieznany.
    assert zgubiona.value.polaczenie
    assert atrapa.konto_adresu("kasia@nexus.mail.pl") is not None

    atrapa.zgub_odpowiedz_na = ""
    atrapa.awaria = "polaczenie"
    with pytest.raises(BladSerweraPoczty) as brak:
        await klient.konto("k1")
    assert brak.value.polaczenie and brak.value.status == 503


async def test_zly_klucz_nieznana_domena_i_brak_ustawien(atrapa: AtrapaStalwarta) -> None:
    obcy = KlientStalwart(ustawienia(stalwart_klucz="inny-klucz"), transport=atrapa.transport())
    with pytest.raises(BladSerweraPoczty) as odmowa:
        await obcy.konto("k1")
    assert odmowa.value.rodzaj == "unauthorized"

    klient = KlientStalwart(ustawienia(), transport=atrapa.transport())
    with pytest.raises(BladSerweraPoczty) as domena:
        await klient.zaloz_konto("jan", "nexus.pl", "Haslo1234567890abcdef", 0, "")
    assert domena.value.rodzaj == "notFound"
    assert atrapa.konta == {}, "obca domena nexus.pl nie może dostać konta"

    zadania = len(atrapa.zadania)
    bez_ustawien = KlientStalwart(UstawieniaSkrzynek(), transport=atrapa.transport())
    with pytest.raises(BladSerweraPoczty) as wylaczony:
        await bez_ustawien.konto("k1")
    assert wylaczony.value.status == 503
    assert len(atrapa.zadania) == zadania, "bez ustawień klient nie łączy się z niczym"


def test_ustawienia_bez_serwera_wylaczaja_modul() -> None:
    assert not UstawieniaSkrzynek().wlaczone
    assert not ustawienia(stalwart_klucz="").wlaczone
    assert not ustawienia(stalwart_url="").wlaczone
    assert ustawienia().wlaczone


def test_klucz_z_pliku_ma_pierwszenstwo(tmp_path: Path) -> None:
    plik = tmp_path / "stalwart-klucz"
    plik.write_text("klucz-z-pliku\n", encoding="utf-8")
    assert ustawienia(stalwart_klucz="z-env", stalwart_klucz_plik=plik).klucz == "klucz-z-pliku"
    assert ustawienia(stalwart_klucz_plik="").klucz == KLUCZ_API
    assert not ustawienia(stalwart_klucz_plik=tmp_path / "brak").wlaczone

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
