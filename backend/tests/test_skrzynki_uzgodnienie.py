"""Cykl życia skrzynek: wstrzymanie po wygaśnięciu subskrypcji, eksport i skasowanie po 30 dniach."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import io
import uuid
import zipfile
from datetime import timedelta

import pytest
from biuro_pomoc import MailServer, raw_message
from skrzynki_pomoc import (  # noqa: F401
    DOMENA,
    atrapa,
    database,
    klient,
    konto_portalu,
    powitania,
    serwer_imap,
    settings,
    ustawienia,
    ustawienia_skrzynek,
    zmien_subskrypcje,
)
from sqlalchemy import select
from stalwart_atrapa import AtrapaStalwarta

from nexus.config import Settings
from nexus.db import Database, StoredFile, utcnow
from nexus.mail import MailError, load_accounts
from nexus.skrzynki import uslugi
from nexus.skrzynki.klient import KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek
from nexus.skrzynki.model import STAN_CZYNNA, STAN_USUWANA, STAN_WSTRZYMANA, STAN_ZAKLADANA, Skrzynka
from nexus.skrzynki.uzgodnienie import PracaSkrzynek, uzgodnij, wykonaj_zlecone_eksporty
from nexus.storage import DiskFileStorage

MB = 1024 * 1024


async def _jedyna(database: Database, owner: uuid.UUID) -> Skrzynka:
    (skrzynka,) = await uslugi.skrzynki_konta(database, owner)
    return skrzynka


async def _pliki(database: Database, owner: uuid.UUID) -> list[StoredFile]:
    async with database.session() as session:
        return list((await session.scalars(select(StoredFile).where(StoredFile.owner_id == owner))).all())


def _konta_poczty(settings: Settings, owner: uuid.UUID) -> list[str]:
    try:
        return [konto.address for konto in load_accounts(settings, owner)]
    except MailError:
        return []


async def test_wygasla_subskrypcja_wstrzymuje_a_odnowiona_wznawia(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "jan")
    (wpis,) = load_accounts(settings, owner)
    await zmien_subskrypcje(database, owner, "professional", "anulowana")
    teraz = utcnow()

    wynik = await uzgodnij(settings, ustawienia, database, klient, teraz)

    assert wynik["wstrzymane"] == 1
    wstrzymana = await _jedyna(database, owner)
    assert wstrzymana.stan == STAN_WSTRZYMANA and wstrzymana.wstrzymana_at == teraz
    # Poczta przychodząca odrzucana, ale właściciel loguje się i czyta (eksport, odczyt).
    assert atrapa.dostarcz("jan@nexus.mail.pl") == 550
    assert atrapa.sprawdz_logowanie(wpis.login, wpis.password)
    (opis,) = (await uslugi.stan_konta(settings, ustawienia, database, owner))["skrzynki"]
    assert opis["usuniecie_at"] == (teraz + timedelta(days=30)).isoformat()
    # Drugi bieg niczego nie zmienia (idempotencja).
    assert "wstrzymane" not in await uzgodnij(
        settings, ustawienia, database, klient, teraz + timedelta(days=1)
    )

    await zmien_subskrypcje(database, owner, "professional", "aktywna")
    assert (await uzgodnij(settings, ustawienia, database, klient, teraz + timedelta(days=2)))[
        "wznowione"
    ] == 1

    wznowiona = await _jedyna(database, owner)
    assert wznowiona.stan == STAN_CZYNNA and wznowiona.wstrzymana_at is None
    assert atrapa.dostarcz("jan@nexus.mail.pl") == 250
    assert wznowiona.id == skrzynka.id


async def test_po_30_dniach_eksport_do_plikow_i_skasowanie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    serwer_imap: MailServer,
) -> None:
    owner = await konto_portalu(database)
    await uslugi.zaloz(settings, ustawienia, database, klient, owner, "jan")
    serwer_imap.add("INBOX", raw_message("Faktura za wrzesień"))
    serwer_imap.add("INBOX", raw_message("Umowa", message_id="<m2@example.pl>"))
    serwer_imap.add("Wysłane", raw_message("Odpowiedź", message_id="<m3@example.pl>"))
    await zmien_subskrypcje(database, owner, "professional", "anulowana")
    poczatek = utcnow()
    await uzgodnij(settings, ustawienia, database, klient, poczatek)

    # 29. dzień: nic się nie dzieje, treść czeka na odczyt i eksport.
    assert "skasowane" not in await uzgodnij(
        settings, ustawienia, database, klient, poczatek + timedelta(days=29)
    )
    wynik = await uzgodnij(settings, ustawienia, database, klient, poczatek + timedelta(days=30, hours=1))

    assert wynik["eksporty"] == wynik["skasowane"] == 1
    (plik,) = await _pliki(database, owner)
    assert plik.origin == "skrzynka" and plik.mime == "application/zip"
    assert plik.meta == {"skrzynka": "jan@nexus.mail.pl", "wiadomosci": 3}
    sciezka = DiskFileStorage(settings.files_dir).path_of(plik)
    with zipfile.ZipFile(io.BytesIO(sciezka.read_bytes())) as archiwum:
        nazwy = sorted(archiwum.namelist())
        assert nazwy == ["INBOX/00000001.eml", "INBOX/00000002.eml", "Wysłane/00000001.eml"]
        assert b"Subject: Umowa" in archiwum.read("INBOX/00000002.eml")
    assert atrapa.konto_adresu("jan@nexus.mail.pl") is None
    assert await uslugi.skrzynki_konta(database, owner) == []
    assert _konta_poczty(settings, owner) == []
    assert await uslugi.adres_zajety(database, "jan@nexus.mail.pl")


async def test_nieudany_eksport_ponawiany_potem_skasowanie_bez_niego(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    # Bez atrapy IMAP eksport nie połączy się z serwerem poczty (127.0.0.1:1).
    owner = await konto_portalu(database)
    await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ola")
    await zmien_subskrypcje(database, owner, "professional", "brak")
    poczatek = utcnow()
    await uzgodnij(settings, ustawienia, database, klient, poczatek)

    wynik = await uzgodnij(settings, ustawienia, database, klient, poczatek + timedelta(days=31))
    assert wynik["bledy"] == 1 and "skasowane" not in wynik
    zostala = await _jedyna(database, owner)
    assert zostala.stan == STAN_WSTRZYMANA and zostala.blad
    assert atrapa.konto_adresu("ola@nexus.mail.pl") is not None

    wynik = await uzgodnij(settings, ustawienia, database, klient, poczatek + timedelta(days=37, hours=1))
    assert wynik["skasowane"] == 1
    assert atrapa.konto_adresu("ola@nexus.mail.pl") is None
    assert await _pliki(database, owner) == []


async def test_nizszy_plan_wstrzymuje_nadmiarowe_skrzynki_i_zmienia_limit(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database, plan="professional", status="aktywna")
    for nazwa in ("pierwsza", "druga", "trzecia"):
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, nazwa)
    await zmien_subskrypcje(database, owner, "premium", "aktywna")

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["wstrzymane"] == 2 and wynik["limity"] == 1
    stany = {skrzynka.adres: skrzynka.stan for skrzynka in await uslugi.skrzynki_konta(database, owner)}
    assert stany == {
        "pierwsza@nexus.mail.pl": STAN_CZYNNA,
        "druga@nexus.mail.pl": STAN_WSTRZYMANA,
        "trzecia@nexus.mail.pl": STAN_WSTRZYMANA,
    }
    konto = atrapa.konto_adresu("pierwsza@nexus.mail.pl")
    assert konto is not None and konto.limity == {"maxDiskQuota": 1024 * MB}


async def test_uzgodnienie_zapisuje_zajetosc(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ewa")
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
    atrapa.zgub_odpowiedz_na = "x:Account/set"
    try:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "kasia")
    except uslugi.BladSkrzynki:
        pass
    atrapa.zgub_odpowiedz_na = ""
    assert atrapa.konto_adresu("kasia@nexus.mail.pl") is not None

    # Świeża — zakładanie może jeszcze trwać.
    await uzgodnij(settings, ustawienia, database, klient)
    assert (await _jedyna(database, owner)).stan == STAN_ZAKLADANA

    wynik = await uzgodnij(settings, ustawienia, database, klient, utcnow() + timedelta(minutes=20))

    # Konto, do którego hasła nikt nie zna, znika; adres nie był wydany, więc wraca do puli.
    assert wynik["cofniete"] == 1
    assert atrapa.konto_adresu("kasia@nexus.mail.pl") is None
    assert await uslugi.skrzynki_konta(database, owner) == []
    assert (await uslugi.sprawdz_nazwe(ustawienia, database, "kasia"))["wolny"]


async def test_zakladana_z_kontem_i_wpisem_jest_dokonczona(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    haslo = uslugi.nowe_haslo()
    stalwart_id = await klient.zaloz_konto("adam", DOMENA, haslo, 2048 * MB, "")
    uslugi.podepnij_w_poczcie(settings, ustawienia, owner, "adam@nexus.mail.pl", haslo, "Adam")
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
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "igor")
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
    zniknieta = await uslugi.zaloz(settings, ustawienia, database, klient, pierwszy, "znika")
    await uslugi.zaloz(settings, ustawienia, database, klient, drugi, "zostaje")
    del atrapa.konta[zniknieta.stalwart_id]
    await zmien_subskrypcje(database, drugi, "professional", "anulowana")

    wynik = await uzgodnij(settings, ustawienia, database, klient)

    assert wynik["bledy"] == 1 and wynik["wstrzymane"] == 1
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
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ala")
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
    await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ula")
    praca = PracaSkrzynek(settings, database, ustawienia, klient)

    await praca.krok()
    zapytania = len(atrapa.zadania)
    await praca.krok()

    assert zapytania > 0 and len(atrapa.zadania) == zapytania


# --- lista nowych skrzynek (próg 72 h) ---


async def test_nowa_skrzynka_na_liscie_przez_72_godziny(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "nowa")

    assert atrapa.klucze_listy("nowe-skrzynki") == ["nowa@nexus.mail.pl"]
    assert atrapa.akcje == ["ReloadLookupStores"], "po każdej zmianie listy przeładowanie"
    assert (await _jedyna(database, owner)).na_liscie_nowych
    # Próg działa: kluczem jest pełny adres, lista wczytana — 31. adresat w dobie dostaje 452.
    kody = atrapa.wyslij("nowa@nexus.mail.pl", 31)
    assert kody[:30] == [250] * 30 and kody[30] == 452

    await uzgodnij(settings, ustawienia, database, klient, skrzynka.aktywna_od + timedelta(hours=71))
    assert atrapa.klucze_listy("nowe-skrzynki") == ["nowa@nexus.mail.pl"]

    await uzgodnij(settings, ustawienia, database, klient, skrzynka.aktywna_od + timedelta(hours=73))

    assert atrapa.klucze_listy("nowe-skrzynki") == []
    assert not (await _jedyna(database, owner)).na_liscie_nowych
    assert atrapa.akcje.count("ReloadLookupStores") == 3
    atrapa.wyslane.clear()
    assert atrapa.wyslij("nowa@nexus.mail.pl", 31) == [250] * 31, "po 72 h zwykły próg konta"
    # Poza listą — przeładowanie tylko wtedy, gdy coś się zmienia.
    await uzgodnij(settings, ustawienia, database, klient, skrzynka.aktywna_od + timedelta(hours=100))
    assert atrapa.akcje.count("ReloadLookupStores") == 3


async def test_blad_po_zdjeciu_z_listy_i_tak_przeladowuje_listy(
    settings: Settings,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    """Wstrzymanie zdejmuje adres z listy, a nieudany eksport po karencji przerywa skrzynkę.

    Bez przeładowania Stalwart dalej stosowałby do adresu próg nowych skrzynek.
    """
    bez_karencji = ustawienia_skrzynek(karencja_dni=0)
    owner = await konto_portalu(database)
    await uslugi.zaloz(settings, bez_karencji, database, klient, owner, "ewa")
    await zmien_subskrypcje(database, owner, "professional", "anulowana")
    assert ("nowe-skrzynki", "ewa@nexus.mail.pl") in atrapa.klucze_wczytane

    # Eksport łączy się z serwerem poczty atrapy, który od razu odmawia — skrzynka kończy błędem.
    wynik = await uzgodnij(settings, bez_karencji, database, klient)

    assert wynik["wstrzymane"] == 1 and wynik["bledy"] == 1
    assert atrapa.klucze_listy("nowe-skrzynki") == []
    assert atrapa.akcje.count("ReloadLookupStores") == 2
    assert ("nowe-skrzynki", "ewa@nexus.mail.pl") not in atrapa.klucze_wczytane


async def test_nieudany_wpis_na_liste_dopisuje_uzgodnienie(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    atrapa.odrzuc_metode["x:MemoryLookupKey/query"] = "serverFail"

    skrzynka = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "ala")

    assert skrzynka.stan == STAN_CZYNNA, "skrzynka działa mimo braku wpisu na liście"
    assert atrapa.klucze_listy("nowe-skrzynki") == []
    atrapa.odrzuc_metode.clear()

    await uzgodnij(settings, ustawienia, database, klient)

    assert atrapa.klucze_listy("nowe-skrzynki") == ["ala@nexus.mail.pl"]
    assert "ReloadLookupStores" in atrapa.akcje


async def test_usuniecie_i_wstrzymanie_zdejmuja_z_listy(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
) -> None:
    owner = await konto_portalu(database)
    obcy = await konto_portalu(database)
    usuwana = await uslugi.zaloz(settings, ustawienia, database, klient, owner, "raz")
    await uslugi.zaloz(settings, ustawienia, database, klient, obcy, "dwa")
    assert atrapa.klucze_listy("nowe-skrzynki") == ["dwa@nexus.mail.pl", "raz@nexus.mail.pl"]

    await uslugi.usun(settings, ustawienia, database, klient, owner, usuwana.id, "raz@nexus.mail.pl")
    await zmien_subskrypcje(database, obcy, "professional", "anulowana")
    await uzgodnij(settings, ustawienia, database, klient)

    assert atrapa.klucze_listy("nowe-skrzynki") == []


async def test_nieudane_cofniecie_zalozenia_zostawia_wiersz_do_uzgodnienia(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner = await konto_portalu(database)

    def zapis_i_awaria_serwera(*_argumenty: object) -> None:
        # Plik kont Poczty się nie zapisał, a zaraz potem serwer poczty przestał odpowiadać.
        atrapa.awaria = "polaczenie"
        raise OSError("Brak miejsca na dysku")

    monkeypatch.setattr(uslugi, "podepnij_w_poczcie", zapis_i_awaria_serwera)
    with pytest.raises(uslugi.BladSkrzynki) as odmowa:
        await uslugi.zaloz(settings, ustawienia, database, klient, owner, "zenon")

    assert odmowa.value.status == 500
    wiersz = await _jedyna(database, owner)
    assert wiersz.stan == STAN_ZAKLADANA and wiersz.blad.startswith("cofnięcie")
    assert atrapa.konto_adresu("zenon@nexus.mail.pl") is not None, "konto bez znanego hasła zostało"

    atrapa.awaria = ""
    wynik = await uzgodnij(settings, ustawienia, database, klient, utcnow() + timedelta(minutes=20))

    assert wynik["cofniete"] == 1
    assert atrapa.konto_adresu("zenon@nexus.mail.pl") is None
    assert await uslugi.skrzynki_konta(database, owner) == []
