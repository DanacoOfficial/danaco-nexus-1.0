# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_logs.py
# Responsibility:   Implements test_logs.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dzienniki aplikacji bez pełnych adresów e-mail: skrzynki, poczta portalu i kolejka korespondencji."""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import io
import logging
from typing import Any

import pytest
from mailboxes_help import (  # noqa: F401
    atrapa,
    database,
    klient,
    konto_portalu,
    settings,
    ustawienia,
    zaloz_skrzynke,
)
from stalwart_mock import AtrapaStalwarta

from nexus.config import Settings
from nexus.db import Database
from nexus.logging_setup import LOG_FORMAT, FormatBezAdresow, bez_adresow, maskuj_adres
from nexus.mailboxes import services as uslugi
from nexus.mailboxes.client import KlientStalwart
from nexus.mailboxes.configuration import UstawieniaSkrzynek
from nexus.mailboxes.model import Skrzynka
from nexus.mailboxes.reconciliation import uzgodnij, wykonaj_zlecone_eksporty
from nexus.portal import correspondence as korespondencja
from nexus.portal import mail_portal as poczta_portalu
from nexus.portal import queue_mail as kolejka_poczty
from nexus.portal.correspondence import Wiadomosc
from nexus.portal.settings import portal_settings

WLASCICIEL = "wlasciciel.skrzynek@example.com"
KLIENT = "klient.testowy@example.com"


class NadawcaOdrzuca:
    """Serwer SMTP odrzuca odbiorcę i — jak ``nexus.mail`` — powtarza adres w komunikacie."""

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc, odpowiedz_do: str = "") -> None:
        raise poczta_portalu.BladWysylki(f"Serwer odrzucił odbiorców: {odbiorca}")


def _przyklady(kod: str) -> dict[str, Any]:
    return {nazwa: opis["przyklad"] for nazwa, opis in korespondencja.metadane()[kod]["zmienne"].items()}


async def test_dzienniki_bez_adresow(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    atrapa: AtrapaStalwarta,
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Założenie, usunięcie i uzgodnienie skrzynki oraz błędy poczty portalu — w dzienniku ani jednego adresu.

    Wpis mówi, której skrzynki dotyczy (identyfikator rekordu wystarcza do jej odnalezienia),
    a adres podaje w postaci ``j***@domena``. Komunikaty błędów, które powtarzają adres
    (serwer SMTP, brak wpisu w module Poczta, zmienne szablonu), też są maskowane.
    """
    # Poziom jak w usługach (``configure_logging``: INFO) — komunikaty DEBUG bibliotek (na przykład aiosqlite
    # z parametrami zapytań) na produkcji nie powstają.
    caplog.set_level(logging.INFO)
    owner = await konto_portalu(database, plan="professional", status="aktywna", email=WLASCICIEL)

    jan = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "Jan.Nowak")
    ola = await zaloz_skrzynke(settings, ustawienia, database, klient, owner, "Ola.Kowalska")

    # Usunięcie przy awarii serwera, dokończone przez uzgodnienie.
    atrapa.awaria = "polaczenie"
    assert not await uslugi.usun(settings, ustawienia, database, klient, owner, jan.id, jan.adres)
    atrapa.awaria = ""
    await uzgodnij(settings, ustawienia, database, klient)

    # Uzgodnienie zleconego eksportu: skrzynka bez wpisu w module Poczta (błąd z adresem).
    uslugi.odepnij_z_poczty(settings, owner, ola.adres)
    async with database.session() as session:
        rekord = await session.get(Skrzynka, ola.id)
        assert rekord is not None
        rekord.eksport_zlecony_at = rekord.utworzona_at
    assert await wykonaj_zlecone_eksporty(settings, database) == 0

    # Poczta portalu: serwer SMTP odrzuca odbiorcę przy wysyłce od razu i z kolejki.
    portal = portal_settings(settings)
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: NadawcaOdrzuca())
    wiadomosc = korespondencja.zbuduj("kontakt-potwierdzenie", portal, **_przyklady("kontakt-potwierdzenie"))
    poczta_portalu.wyslij(settings, portal, KLIENT, wiadomosc)
    zmienne = {**_przyklady("kontakt-potwierdzenie"), "email": KLIENT}
    assert await kolejka_poczty.dodaj(database, "kontakt-potwierdzenie", KLIENT, zmienne, "z35", owner)
    assert await kolejka_poczty.wyslij_oczekujace(settings, database) == {"ponowienie": 1}

    tekst = caplog.text
    for adres in (jan.adres, ola.adres, WLASCICIEL, KLIENT):
        assert adres not in tekst, f"pełny adres {adres} w dzienniku"
    # Wpisy są na miejscu: identyfikator skrzynki i adres zamaskowany.
    assert f"Usuwanie skrzynki {jan.id} (j***@nexus.mail.pl) dokończy uzgodnienie" in tekst
    assert f"Usunięto skrzynkę {jan.id} (j***@nexus.mail.pl) konta {owner}" in tekst
    assert (
        f"Zlecony eksport skrzynki {ola.id} (o***@nexus.mail.pl) nie powiódł się: "
        "Skrzynka o***@nexus.mail.pl nie ma wpisu w module Poczta."
    ) in tekst
    assert "Wysyłka poczty portalu nie powiodła się (Serwer odrzucił odbiorców: k***@example.com)" in tekst
    assert "Poczta portalu (tylko dziennik, bez treści) do k***@example.com" in tekst
    assert f"Wiadomość kontakt-potwierdzenie do konto {owner} (k***@example.com) nie wyszła (próba" in tekst


def test_maskowanie_adresow() -> None:
    assert maskuj_adres("Jan.Kowalski@Firma.pl") == "J***@Firma.pl"
    assert maskuj_adres("") == maskuj_adres("bez-malpy") == maskuj_adres("@firma.pl") == "***"
    assert bez_adresow("?email=jan@firma.pl&x=1") == "?email=j***@firma.pl&x=1"
    idn = "do <anna@żółw.pl>, ola@xn--w-uga1v8h.pl"
    assert bez_adresow(idn) == "do <a***@żółw.pl>, o***@xn--w-uga1v8h.pl"
    # Nie wszystko z „@” to adres: wersje pakietów zostają bez zmian, zamaskowany adres też.
    assert bez_adresow("react@18.2.0 i j***@firma.pl") == "react@18.2.0 i j***@firma.pl"


def test_format_dziennika_maskuje_slad_wyjatku() -> None:
    """Pliki dziennika i journald: adres z komunikatu wyjątku (wpis wieloliniowy) też jest maskowany."""
    strumien = io.StringIO()
    obsluga = logging.StreamHandler(strumien)
    obsluga.setFormatter(FormatBezAdresow(LOG_FORMAT))
    dziennik = logging.getLogger("nexus.test.dzienniki")
    dziennik.addHandler(obsluga)
    dziennik.propagate = False
    try:
        try:
            raise RuntimeError("[parameters: ('kod', 'anna.nowak@example.com')]")
        except RuntimeError:
            dziennik.exception("Zapis do kolejki dla %s nie powiódł się", "jan.kowalski@firma.pl")
    finally:
        dziennik.removeHandler(obsluga)
        dziennik.propagate = True
    wynik = strumien.getvalue()
    assert "Traceback" in wynik and "RuntimeError" in wynik
    assert "anna.nowak@example.com" not in wynik and "jan.kowalski@firma.pl" not in wynik
    assert "a***@example.com" in wynik and "j***@firma.pl" in wynik


def test_format_tekstowy_maskuje_poswiadczenia_w_adresach() -> None:
    format_tekstowy = FormatBezAdresow(LOG_FORMAT)
    komunikat = "Powrót: /home/return?code=tajny&state=x&access_token=inny"
    rekord = logging.LogRecord("nexus.test", logging.INFO, __file__, 1, komunikat, None, None)
    wynik = format_tekstowy.format(rekord)
    assert "tajny" not in wynik and "inny" not in wynik
    assert "code=***&state=x&access_token=***" in wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
