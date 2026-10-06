"""Limit nieudanych logowań na konto (z wielu adresów) i na całą sieć IPv6 /64."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from test_api import HEADERS, PASSWORD, set_password

from nexus.api.app import create_app
from nexus.config import Settings


def _ustawienia(tmp_path: Path, na_adres: int, na_konto: int) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        login_attempts_per_15_min=na_adres,
        login_attempts_per_account_15_min=na_konto,
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def limit_na_konto(tmp_path: Path) -> Iterator[tuple[TestClient, Settings]]:
    ustawienia = _ustawienia(tmp_path, na_adres=50, na_konto=3)
    with TestClient(create_app(ustawienia)) as klient:
        yield klient, ustawienia


@pytest.fixture
def limit_na_adres(tmp_path: Path) -> Iterator[tuple[TestClient, Settings]]:
    ustawienia = _ustawienia(tmp_path, na_adres=2, na_konto=50)
    with TestClient(create_app(ustawienia)) as klient:
        yield klient, ustawienia


def _zaloguj(klient: TestClient, adres: str, login: str, haslo: str, sciezka: str = "/api/auth/login") -> int:
    z_adresu = TestClient(klient.app, client=(adres, 50000))
    pole = "username" if sciezka == "/api/auth/login" else "email"
    return z_adresu.post(sciezka, json={pole: login, "password": haslo}, headers=HEADERS).status_code


def test_zgadywanie_hasla_jednego_konta_z_wielu_adresow_jest_blokowane(
    limit_na_konto: tuple[TestClient, Settings],
) -> None:
    klient, ustawienia = limit_na_konto
    set_password(ustawienia)
    for numer in range(3):
        assert _zaloguj(klient, f"203.0.113.{numer + 10}", "admin", "zle-haslo-123") == 401

    assert _zaloguj(klient, "198.51.100.7", "admin", PASSWORD) == 429
    assert _zaloguj(klient, "198.51.100.7", "ktos@example.com", "zle-haslo-123") == 401


def test_limit_na_konto_liczy_tez_nieistniejace_konta_i_logowanie_portalu(
    limit_na_konto: tuple[TestClient, Settings],
) -> None:
    """Blokada nie zdradza, czy konto istnieje, a portal nie jest drugą furtką do zgadywania."""
    klient, ustawienia = limit_na_konto
    set_password(ustawienia)
    for numer in range(3):
        assert _zaloguj(klient, f"203.0.113.{numer + 20}", "nikt@example.com", "zle-haslo-123") == 401

    assert _zaloguj(klient, "198.51.100.8", "Nikt@Example.com ", "zle-haslo-123") == 429
    portal = "/api/portal/konto/logowanie"
    assert _zaloguj(klient, "198.51.100.9", "nikt@example.com", "zle-haslo-123", portal) == 429


def test_limit_po_adresie_obejmuje_cala_siec_ipv6_64(limit_na_adres: tuple[TestClient, Settings]) -> None:
    klient, ustawienia = limit_na_adres
    set_password(ustawienia)
    assert _zaloguj(klient, "2001:db8:1:2::1", "pierwszy@example.com", "zle-haslo-123") == 401
    assert _zaloguj(klient, "2001:db8:1:2::2", "drugi@example.com", "zle-haslo-123") == 401

    assert _zaloguj(klient, "2001:db8:1:2:ffff::9", "admin", PASSWORD) == 429
    assert _zaloguj(klient, "2001:db8:1:3::1", "admin", PASSWORD) == 200
