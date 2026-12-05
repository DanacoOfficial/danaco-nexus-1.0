# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_dispatch_sample.py
# Responsibility:   Implements test_dispatch_sample.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Próba korespondencji stałej (narzedzia/mail/dispatch_sample.py): kontrola treści, wysyłka lokalna."""

from __future__ import annotations

import importlib.util
import sys
from email.message import EmailMessage

import pytest
from product_root import product_root

from nexus.portal import correspondence as korespondencja
from nexus.portal.correspondence import Wiadomosc

NARZEDZIE = product_root() / "narzedzia" / "mail" / "dispatch_sample.py"
ADRES = "ul. Gen. J. Hallera 81, 43-400 Cieszyn"
REJESTR = "KRS 0000882447, NIP 5482734802, REGON 388115432"


@pytest.fixture(scope="module")
def proba():
    spec = importlib.util.spec_from_file_location("wysylka_probna", NARZEDZIE)
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    sys.modules["wysylka_probna"] = modul
    spec.loader.exec_module(modul)
    return modul


def test_wszystkie_wiadomosci_przechodza_kontrole_z_danymi_firmy(proba) -> None:
    portal = proba.ustawienia(ADRES, REJESTR)
    wyniki = {kod: proba.sprawdz(proba.zbuduj(kod, portal), portal) for kod in korespondencja.kody()}
    assert sorted(wyniki) == ["kontakt-potwierdzenie", "kontakt-zespol", "strony-wycofanie"]
    assert {kod: usterki for kod, usterki in wyniki.items() if usterki} == {}


def test_kontrola_wykrywa_resztki_szablonu_zakazane_zdania_i_brak_danych_firmy(proba) -> None:
    portal = proba.ustawienia(ADRES, REJESTR)
    stopka = f"Danaco Holding Group Sp. z o.o., {ADRES}\n{REJESTR}"
    zla = Wiadomosc(
        kod="proba",
        temat="Temat {{ plan }}",
        tekst=f"Przedłuż dostęp — kwotę wybierasz Ty.\n{stopka}",
        html='<p>Nexus przejdzie na węższy zakres.</p><a href="http://danaco-nexus.pl/">x</a>',
    )
    usterki = " | ".join(proba.sprawdz(zla, portal))
    assert "temat: niewypełniona składnia szablonu" in usterki
    assert "kwotę wybierasz Ty" in usterki
    assert "węższy zakres" in usterki
    assert "odsyłacz bez https" in usterki
    assert "stopka bez firma_adres" in usterki
    # Klamry arkusza stylów to nie resztka szablonu.
    arkusz = "<style>@media x { a { b: c }}</style>"
    css = Wiadomosc(kod="css", temat="T", tekst=stopka, html=f"{arkusz}{stopka}")
    assert proba.sprawdz(css, portal) == []


def test_bez_trybu_portalu_wysyla_tylko_na_petle_zwrotna(proba) -> None:
    assert proba.host_lokalny("127.0.0.1") and proba.host_lokalny("::1") and proba.host_lokalny("localhost")
    assert not proba.host_lokalny("10.0.0.5")
    assert not proba.host_lokalny("smtp.example.com")
    with pytest.raises(SystemExit):
        proba.main(["--do", "proba@example.com", "--host", "smtp.example.com"])


def test_wysylka_do_mailpit_sklada_3_wiadomosci(proba, monkeypatch: pytest.MonkeyPatch) -> None:
    wyslane: list[EmailMessage] = []

    class SerwerTestowy:
        def __init__(self, host: str, port: int, timeout: int) -> None:
            assert (host, port) == ("127.0.0.1", 1025)

        def __enter__(self):
            return self

        def __exit__(self, *_: object) -> None:
            return None

        def send_message(self, wiadomosc: EmailMessage) -> None:
            wyslane.append(wiadomosc)

    monkeypatch.setattr(proba.smtplib, "SMTP", SerwerTestowy)
    assert proba.main(["--do", "proba@example.com"]) == 0
    assert len(wyslane) == 3
    assert all(str(w["Subject"]).startswith("[Próba] ") for w in wyslane)
    assert {str(w["To"]) for w in wyslane} == {"proba@example.com"}
    assert all(w.get_content_type() == "multipart/alternative" for w in wyslane)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
