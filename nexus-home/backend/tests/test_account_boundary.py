# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Granica importów: moduły kont nie importują planów i płatności (plan wykonawczy, P1 krok 3).

Moduły kont wołają ``nexus_home.account_events``; płatności rejestrują tam obsługę. ``DO_ROZCIECIA`` to
moduły kont, które jeszcze importują płatności (kolejna porcja kroku 3) — lista może tylko maleć.
"""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

NEXUS_HOME = Path(__file__).resolve().parents[1] / "nexus_home"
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
    "captcha.py",
    "dziennik_bezpieczenstwa.py",
    "eksport_danych.py",
    "konta.py",
    "konta_startowe.py",
    "administracja_kont.py",
    "limity_prob.py",
    "przeniesienie_kont.py",
    "saml.py",
    "sesje_przegladarki.py",
    "skrzynki_kont.py",
    "sso.py",
    "sync_usuwanie.py",
    "wylogowanie_zaplecza.py",
    "zdarzenia_aplikacji.py",
    "zdarzenia_logowania.py",
    "zgody.py",
    "dwuetapowe",
    "oidc",
    "poczta",
    "api/auth.py",
    "api/konto.py",
    "api/oidc.py",
    "api/sso.py",
    "api/saml.py",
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
DO_ROZCIECIA = frozenset(
    {
        "administracja_kont.py",
        "konta_startowe.py",
        "api/konto.py",
        "api/sso.py",
        "api/saml.py",
    }
)


def _pliki(wpis: str) -> list[Path]:
    sciezka = NEXUS_HOME / wpis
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


def _zakazane(wpis: str) -> set[str]:
    return {
        nazwa
        for plik in _pliki(wpis)
        for nazwa in _importy(plik)
        if any(nazwa == z or nazwa.startswith(z + ".") for z in ZAKAZANE)
    }


@pytest.mark.parametrize("wpis", [w for w in MODULY_KONT if w not in DO_ROZCIECIA])
def test_modul_kont_nie_importuje_platnosci(wpis: str) -> None:
    assert _zakazane(wpis) == set()


def test_lista_do_rozciecia_tylko_maleje() -> None:
    nadal = {wpis for wpis in DO_ROZCIECIA if _zakazane(wpis)}
    assert nadal == DO_ROZCIECIA, f"rozcięte — usuń z DO_ROZCIECIA: {sorted(DO_ROZCIECIA - nadal)}"


def test_platnosci_rejestruja_obsluge_zdarzen_konta() -> None:
    import nexus_home.platnosci  # noqa: F401
    from nexus_home import account_events

    assert account_events._obslugi_usuniecia and account_events._obslugi_aktywacji
    assert set(account_events._sekcje_eksportu) == {"subskrypcja", "faktury", "kredyty"}
