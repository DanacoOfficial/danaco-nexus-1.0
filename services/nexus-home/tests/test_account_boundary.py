# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_account_boundary.py
# Responsibility:   Implements test_account_boundary.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Granica importów między kontami a planami i płatnościami (plan wykonawczy, P1 krok 3).

Moduły kont wołają ``nexus_home.account_events``; płatności rejestrują tam obsługę. Plany i płatności
czytają konta przez ``nexus_home.account_directory`` (identyfikator, adres, nazwa, wiadomość), bez modeli
i modułów kont. Formatowanie wiadomości płatności (kody szablonów, daty, kwoty) jest w czystym module
``nexus_home.message_format``; poczta systemowa (``nexus_accounts.mail``) należy do programu kont.
Trasy Home (sesja konta, ``/api/dostep``, rozliczenie aplikacji) też idą przez ``account_directory``
(porcja 4e, część 2b), by w osobnych programach nie czytać tabel kont z bazy Home.
"""

from __future__ import annotations

import ast
import asyncio
from pathlib import Path

import pytest

DANACO_NEXUS_1_HOME = Path(__file__).resolve().parents[1] / "nexus_home"
# Program kont (P1 krok 4): moduły przeniesione z nexus_home, sprawdzane tą samą listą zakazów.
DANACO_NEXUS_1_ACCOUNTS = "../nexus_accounts"
ZAKAZANE = (
    "nexus_home.payments",
    "nexus_home.funnel",
    "nexus_home.plans_manual",
    "nexus_home.move_plans",
    "nexus_home.behavior_data",
    "nexus_home.family_company",
)
MODULY_KONT = (
    "account_events.py",
    "account_directory.py",
    "admin_actions.py",
    DANACO_NEXUS_1_ACCOUNTS,
    "models/accounts.py",
    "models/oidc.py",
    "models/consents.py",
    "models/login_two_step.py",
    "models/log_security.py",
    "models/sso.py",
    "models/known_devices.py",
    "models/logout_backoffice.py",
    "models/events_app.py",
)
DO_ROZCIECIA: frozenset[str] = frozenset()
MODULY_PLATNOSCI = (
    "payments",
    "funnel.py",
    "plans_manual.py",
    "move_plans.py",
    "behavior_data.py",
    "family_company.py",
    "message_format.py",
)
ZAKAZANE_PLATNOSCIOM = (
    "nexus_home.models.accounts",
    "nexus_home.models.oidc",
    "nexus_home.models.login_two_step",
    "nexus_home.models.sso",
    "nexus_home.models.consents",
    "nexus_home.models.events_app",
    "nexus_accounts",
)
MODULY_HOME = (
    "access.py",
    "apps.py",
    "api/access.py",
    "api/payments.py",
    "api/family_company.py",
    "api/administration.py",
)


def _pliki(wpis: str) -> list[Path]:
    sciezka = (DANACO_NEXUS_1_HOME / wpis).resolve()
    return sorted(sciezka.rglob("*.py")) if sciezka.is_dir() else [sciezka]


def _importy(plik: Path) -> set[str]:
    nazwy: set[str] = set()
    for wezel in ast.walk(ast.parse(plik.read_text(encoding="utf-8"))):
        if isinstance(wezel, ast.Import):
            nazwy |= {alias.name for alias in wezel.names}
        elif isinstance(wezel, ast.ImportFrom) and wezel.module:
            nazwy.add(wezel.module)
            nazwy |= {f"{wezel.module}.{alias.name}" for alias in wezel.names}
    return nazwy


def _zakazane(wpis: str, zakazane: tuple[str, ...] = ZAKAZANE) -> set[str]:
    return {
        nazwa
        for plik in _pliki(wpis)
        for nazwa in _importy(plik)
        if any(nazwa == z or nazwa.startswith(z + ".") for z in zakazane)
    }


@pytest.mark.parametrize("wpis", [w for w in MODULY_KONT if w not in DO_ROZCIECIA])
def test_modul_kont_nie_importuje_platnosci(wpis: str) -> None:
    assert _zakazane(wpis) == set()


def test_lista_do_rozciecia_tylko_maleje() -> None:
    nadal = {wpis for wpis in DO_ROZCIECIA if _zakazane(wpis)}
    assert nadal == DO_ROZCIECIA, f"rozcięte — usuń z DO_ROZCIECIA: {sorted(DO_ROZCIECIA - nadal)}"


@pytest.mark.parametrize("wpis", MODULY_PLATNOSCI)
def test_platnosci_nie_importuja_modulow_kont(wpis: str) -> None:
    assert _zakazane(wpis, ZAKAZANE_PLATNOSCIOM) == set()


@pytest.mark.parametrize("wpis", MODULY_HOME)
def test_trasy_home_czytaja_konta_przez_katalog_kont(wpis: str) -> None:
    assert _zakazane(wpis, ZAKAZANE_PLATNOSCIOM) == set()


def test_platnosci_rejestruja_obsluge_zdarzen_konta() -> None:
    import nexus_home.payments  # noqa: F401
    from nexus_home import account_events

    assert account_events._obslugi_usuniecia and account_events._obslugi_aktywacji
    assert set(account_events._sekcje_eksportu) == {"subskrypcja", "faktury", "kredyty"}
    assert account_events._pola_profilu and account_events._sekcje_podsumowania
    assert account_events._obslugi_rejestracji and account_events._przed_usunieciem
    assert account_events._po_zmianie_danych
    assert set(account_events.plany_startowe()) == {"bez_limitu", "pro_goscinny"}
    assert asyncio.run(account_events.plan_do_zakupu("", "")) is None


def test_rodzina_firma_rejestruje_odczyt_organizacji() -> None:
    import nexus_home.family_company  # noqa: F401
    from nexus_home import account_events

    assert "organizacja" in account_events._uslugi

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
