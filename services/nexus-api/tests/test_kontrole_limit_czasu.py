# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola „limit czasu zadania”: różnica wobec wartości domyślnej musi mieć zapisaną decyzję."""

from __future__ import annotations

from pathlib import Path

from nexus.config import Settings
from nexus.kontrole import limit_czasu


def _wartosci(katalog: Path, wpis: str, serwer: str = Settings().serwer) -> Path:
    (katalog / f"wartosci-{serwer}.env").write_text(
        f"NEXUS_UZYTKOWNIK=danaco-nexus\n{wpis}\n", encoding="utf-8"
    )
    return katalog


def test_wartosc_domyslna_bez_decyzji_przechodzi(tmp_path: Path) -> None:
    wynik = limit_czasu.sprawdz(Settings(), _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN="))
    assert wynik.ok and not wynik.ostrzezenie, wynik.detail
    assert "1440 min" in wynik.detail


def test_inna_wartosc_bez_decyzji_ostrzega(tmp_path: Path) -> None:
    """Stan z audytu: 120 min w nexus.env obu etapów, bez zapisu, czy to wybór."""
    wartosci = _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN=")
    wynik = limit_czasu.sprawdz(Settings(run_timeout_minutes=120), wartosci)
    assert wynik.ok and wynik.ostrzezenie
    assert "120 min (tryb badawczy 360 min)" in wynik.detail and "decyzji nie zapisano" in wynik.detail


def test_wartosc_zgodna_z_decyzja(tmp_path: Path) -> None:
    wartosci = _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN=120")
    wynik = limit_czasu.sprawdz(Settings(run_timeout_minutes=120), wartosci)
    assert wynik.ok and not wynik.ostrzezenie and "zgodny z decyzją" in wynik.detail


def test_rozjazd_z_decyzja_ostrzega(tmp_path: Path) -> None:
    wartosci = _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN=1440")
    wynik = limit_czasu.sprawdz(Settings(run_timeout_minutes=120), wartosci)
    assert wynik.ok and wynik.ostrzezenie and "decyzja w platforma/kontrole: 1440 min" in wynik.detail


def test_plik_wartosci_ns341156_ma_miejsce_na_decyzje() -> None:
    """Kontrola czyta plik wartości z kodu wersji; wpis istnieje (pusty do decyzji właściciela)."""
    tresc = (limit_czasu.KATALOG_WARTOSCI / "wartosci-ns341156.env").read_text(encoding="utf-8")
    assert "\nLIMIT_CZASU_ZADANIA_MIN=" in tresc


def test_kontrola_czyta_plik_wartosci_biezacego_serwera(tmp_path: Path) -> None:
    """Decyzja innego serwera z tego samego katalogu nie obowiązuje bieżącego."""
    _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN=120", serwer="aaa-inny")
    _wartosci(tmp_path, "LIMIT_CZASU_ZADANIA_MIN=", serwer="ns341156")
    wynik = limit_czasu.sprawdz(Settings(serwer="ns341156"), tmp_path)
    assert wynik.ok and not wynik.ostrzezenie and "wartość domyślna" in wynik.detail, wynik.detail
