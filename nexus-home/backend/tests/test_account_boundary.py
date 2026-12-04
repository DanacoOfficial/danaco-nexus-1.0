# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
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

NEXUS_HOME = Path(__file__).resolve().parents[1] / "nexus_home"
# Program kont (P1 krok 4): moduły przeniesione z nexus_home, sprawdzane tą samą listą zakazów.
NEXUS_ACCOUNTS = "../nexus_accounts"
ZAKAZANE = (
    "nexus_home.platnosci",
    "nexus_home.lejek",
    "nexus_home.plany_reczne",
    "nexus_home.przeniesienie_planow",
    "nexus_home.zachowanie_danych",
    "nexus_home.rodzina_firma",
)
MODULY_KONT = (
    "account_events.py",
    "account_directory.py",
    "admin_actions.py",
    NEXUS_ACCOUNTS,
    "models/konta.py",
    "models/oidc.py",
    "models/zgody.py",
    "models/logowanie_dwuetapowe.py",
    "models/dziennik_bezpieczenstwa.py",
    "models/sso.py",
    "models/znane_urzadzenia.py",
    "models/wylogowanie_zaplecza.py",
    "models/zdarzenia_aplikacji.py",
)
DO_ROZCIECIA: frozenset[str] = frozenset()
MODULY_PLATNOSCI = (
    "platnosci",
    "lejek.py",
    "plany_reczne.py",
    "przeniesienie_planow.py",
    "zachowanie_danych.py",
    "rodzina_firma.py",
    "message_format.py",
)
ZAKAZANE_PLATNOSCIOM = (
    "nexus_home.models.konta",
    "nexus_home.models.oidc",
    "nexus_home.models.logowanie_dwuetapowe",
    "nexus_home.models.sso",
    "nexus_home.models.zgody",
    "nexus_home.models.zdarzenia_aplikacji",
    "nexus_accounts",
)
MODULY_HOME = (
    "dostep.py",
    "aplikacje.py",
    "api/dostep.py",
    "api/platnosci.py",
    "api/rodzina_firma.py",
    "api/administracja.py",
)


def _pliki(wpis: str) -> list[Path]:
    sciezka = (NEXUS_HOME / wpis).resolve()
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
    import nexus_home.platnosci  # noqa: F401
    from nexus_home import account_events

    assert account_events._obslugi_usuniecia and account_events._obslugi_aktywacji
    assert set(account_events._sekcje_eksportu) == {"subskrypcja", "faktury", "kredyty"}
    assert account_events._pola_profilu and account_events._sekcje_podsumowania
    assert account_events._obslugi_rejestracji and account_events._przed_usunieciem
    assert account_events._po_zmianie_danych
    assert set(account_events.plany_startowe()) == {"bez_limitu", "pro_goscinny"}
    assert asyncio.run(account_events.plan_do_zakupu("", "")) is None


def test_rodzina_firma_rejestruje_odczyt_organizacji() -> None:
    import nexus_home.rodzina_firma  # noqa: F401
    from nexus_home import account_events

    assert "organizacja" in account_events._uslugi
