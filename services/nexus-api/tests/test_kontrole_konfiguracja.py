# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola „pliki konfiguracji”: ręczne kopie „*.przed-*” w katalogu konfiguracji dają ostrzeżenie."""

from __future__ import annotations

import re
from pathlib import Path

from product_root import product_root

from nexus.config import KATALOG_PLATFORMY, Settings
from nexus.kontrole import konfiguracja

KORZEN = product_root()


def _etap(tmp_path: Path, etap: str, pliki: list[str]) -> tuple[Settings, Path]:
    katalog = tmp_path / etap / "konfiguracja"
    katalog.mkdir(parents=True)
    for nazwa in pliki:
        (katalog / nazwa).write_text("x", encoding="utf-8")
    return Settings(data_dir=tmp_path / etap / "dane"), katalog


def test_kopia_z_przyrostkiem_daje_ostrzezenie(tmp_path: Path) -> None:
    pliki = ["nexus.env", "nexus.env.przed-x", "home-app-key"]
    ustawienia, katalog = _etap(tmp_path, "produkcja", pliki)
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ok and wynik.ostrzezenie
    assert "spoza wykazu — nexus.env.przed-x" in wynik.detail


def test_czysty_katalog_bez_zgloszen(tmp_path: Path) -> None:
    ustawienia, katalog = _etap(tmp_path, "przedsionek", ["nexus.env", "przedsionek.env", "google-api-key"])
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ok and not wynik.ostrzezenie, wynik.detail


def test_wykaz_etapu_rozni_produkcje_od_przedsionka(tmp_path: Path) -> None:
    """Pliki usług produkcji (``qdrant.env``) w konfiguracji przedsionka są spoza jego wykazu."""
    ustawienia, katalog = _etap(tmp_path, "przedsionek", ["nexus.env", "qdrant.env", "stripe-klucz"])
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ostrzezenie and "qdrant.env" in wynik.detail and "stripe-klucz" in wynik.detail


def test_uklad_projektu_ma_w_config_tylko_pliki_bez_sekretow(tmp_path: Path) -> None:
    """W układzie projektu klucze i pliki *.env należą do katalogu sekretów etapu, nie do config/."""
    config = tmp_path / "environments" / "production" / "nexus" / "config"
    config.mkdir(parents=True)
    for nazwa in ("assetlinks.json", "chmura", "postgres", "qdrant", "valkey"):
        (config / nazwa).write_text("x", encoding="utf-8")
    ustawienia = Settings(data_dir=config.parent / "data")
    assert not konfiguracja.sprawdz(ustawienia, config).ostrzezenie

    (config / "google-api-key").write_text("x", encoding="utf-8")
    wynik = konfiguracja.sprawdz(ustawienia, config)
    assert wynik.ok and wynik.ostrzezenie and "spoza wykazu — google-api-key" in wynik.detail


def test_brak_katalogu_to_blad(tmp_path: Path) -> None:
    wynik = konfiguracja.sprawdz(Settings(data_dir=tmp_path / "produkcja" / "dane"))
    assert not wynik.ok and "FileNotFoundError" in wynik.detail


def test_wykaz_zgodny_z_runbookiem_rotacji() -> None:
    """Każdy plik z wykazu kontroli ma wiersz w platforma/kontrole/ROTACJA-SEKRETOW.md."""
    runbook = (KATALOG_PLATFORMY / "kontrole" / "ROTACJA-SEKRETOW.md").read_text(encoding="utf-8")
    w_tabelach = set(re.findall(r"`([a-z0-9.-]+)/?`", runbook))
    for etap, nazwy in konfiguracja.WYKAZ.items():
        assert nazwy <= w_tabelach, (etap, sorted(nazwy - w_tabelach))


def test_klucz_aplikacji_home_nalezy_do_wykazu_obu_etapow(tmp_path: Path) -> None:
    """Klucz aplikacji Nexusa w Nexus Home (``home-app-key``) nie jest plikiem spoza wykazu."""
    for etap in ("produkcja", "przedsionek"):
        ustawienia, katalog = _etap(tmp_path, etap, ["nexus.env", "home-app-key"])
        wynik = konfiguracja.sprawdz(ustawienia, katalog)
        assert wynik.ok and not wynik.ostrzezenie, (etap, wynik.detail)


def test_pliki_kont_sprzed_home_sa_spoza_wykazu(tmp_path: Path) -> None:
    """Klucze Stripe i dostawcy OIDC, hasło administratora i konto testu dymnego zostały po kontach Nexusa."""
    stare = ["stripe-klucz", "stripe-webhook", "oidc-klucze", "haslo-administratora", "dym-konto.env"]
    ustawienia, katalog = _etap(tmp_path, "produkcja", ["nexus.env", *stare])
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ok and wynik.ostrzezenie
    assert all(nazwa in wynik.detail for nazwa in stare), wynik.detail


def test_konto_poczty_portalu_nalezy_do_wykazu_przedsionka(tmp_path: Path) -> None:
    """Przedsionek wysyła pocztę portalu z własnej kopii konta systemowego, nie z pliku produkcji."""
    ustawienia, katalog = _etap(tmp_path, "przedsionek", ["nexus.env", "system-mail.json"])
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ok and not wynik.ostrzezenie, wynik.detail


def test_konta_sprawdzen_po_wdrozeniu_naleza_do_wykazu_produkcji(tmp_path: Path) -> None:
    """Skrzynki testowe i konto z małym saldem (sprawdzenia kart 03, 56, 58, 61) nie są narośle."""
    pliki = [
        "nexus.env",
        "test-mail.env",
        "test-production-mail.env",
        "test-balance-mail.env",
        "test-balance.env",
    ]
    ustawienia, katalog = _etap(tmp_path, "produkcja", pliki)
    wynik = konfiguracja.sprawdz(ustawienia, katalog)
    assert wynik.ok and not wynik.ostrzezenie, wynik.detail
