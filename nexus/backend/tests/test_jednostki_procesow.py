# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Szablony jednostek procesów Nexusa (media, powiadomienia, alarmy) z katalogu szablonów platformy.

Szablony leżą w ``platforma/jednostki/szablony`` i renderuje je renderer platformy z pliku wartości serwera.
Test sprawdza, że procesy Nexusa renderują się bez nierozpoznanych symboli i że opisują istniejące moduły.
Szablony trafiają do platformy razem z instalacją platformy; do tego czasu test jest pomijany.
"""

from __future__ import annotations

import importlib.util
import re
from pathlib import Path
from types import ModuleType

import pytest

from nexus.config import KATALOG_PLATFORMY

KORZEN = Path(__file__).resolve().parents[2]
SZABLONY = KATALOG_PLATFORMY / "jednostki" / "szablony"
RENDERER = KATALOG_PLATFORMY / "jednostki" / "renderuj.py"
WARTOSCI = KATALOG_PLATFORMY / "kontrole" / "wartosci-ns341156.env"
#: Szablon procesu Nexusa: API, proces roboczy, ``nexus.proces_*`` albo polecenie alarmów.
PROCES_NEXUSA = re.compile(r"-m nexus\.(?:proces_|worker)|nexus\.api\.app|nexus-cli\.sh alarmy")

pytestmark = pytest.mark.skipif(
    not RENDERER.is_file() or not (SZABLONY / "danaco-nexus-media.service.szablon").is_file(),
    reason="Platforma repozytorium głównego nie ma jeszcze szablonów procesów Nexusa",
)


def _renderer() -> ModuleType:
    spec = importlib.util.spec_from_file_location("renderuj_jednostki", RENDERER)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def _szablony() -> list[Path]:
    return sorted(
        plik
        for plik in SZABLONY.glob("*.szablon")
        if PROCES_NEXUSA.search(plik.read_text(encoding="utf-8"))
        or plik.name.startswith("danaco-nexus-alerts.")
    )


def _wyrenderowane() -> dict[str, str]:
    renderer = _renderer()
    wartosci = renderer.wczytaj_wartosci(WARTOSCI)
    return {
        plik.name: renderer.renderuj(plik.read_text(encoding="utf-8"), wartosci, plik.name)
        for plik in _szablony()
    }


def test_szablony_istnieja_i_renderuja_sie_wartosciami_serwera() -> None:
    nazwy = {plik.name for plik in _szablony()}
    assert {
        "danaco-nexus-media.service.szablon",
        "danaco-nexus-media-staging.service.szablon",
        "danaco-nexus-notify.service.szablon",
        "danaco-nexus-notify-staging.service.szablon",
        "danaco-nexus-alerts.service.szablon",
        "danaco-nexus-alerts.timer.szablon",
        "danaco-nexus-api-replika.service.szablon",
        "danaco-nexus-worker-2.service.szablon",
        "danaco-nexus-speech.service.szablon",
        "danaco-nexus-indexer.service.szablon",
        "danaco-nexus-cleanup.service.szablon",
        "danaco-nexus-cleanup-staging.service.szablon",
    } <= nazwy
    for nazwa, tresc in _wyrenderowane().items():
        assert not re.search(r"@\??[A-Z_]+@", tresc), nazwa


def test_kazda_usluga_zglasza_upadek_przez_powiadom() -> None:
    for nazwa, tresc in _wyrenderowane().items():
        if nazwa.endswith(".service.szablon"):
            assert "OnFailure=danaco-notify@%n.service" in tresc, nazwa


def test_procesy_uruchamiaja_istniejace_moduly() -> None:
    for nazwa, tresc in _wyrenderowane().items():
        for modul in re.findall(r"-m (nexus\.[a-z_]+)", tresc):
            sciezka = KORZEN / "backend" / (modul.replace(".", "/") + ".py")
            assert sciezka.is_file(), f"{nazwa}: {modul} nie istnieje"


#: Procesy bez portu metryk w jednostce: szablony wyrównano do jednostek serwera, które go nie mają, a plik
#: środowiska etapu też go nie ustawia, więc metryki API i procesu roboczego są wyłączone. Powrót portów
#: 8960, 8961, 8970 i 8971 (potrzebnych też ``deploy/wdrozenie-kroczace.sh``) to prośba P3 do P2.
BEZ_PORTU_METRYK = frozenset(
    f"danaco-nexus-{nazwa}.service.szablon" for nazwa in ("api", "worker", "staging", "worker-staging")
)


def test_porty_metryk_sa_wewnetrzne_i_niepowtarzalne() -> None:
    porty = [
        (nazwa, int(port))
        for nazwa, tresc in _wyrenderowane().items()
        for port in re.findall(r"NEXUS_METRYKI_PORT=(\d+)", tresc)
    ]
    procesy = {
        nazwa for nazwa in _wyrenderowane() if nazwa.endswith(".service.szablon") and "alerts" not in nazwa
    }
    assert BEZ_PORTU_METRYK <= procesy
    assert sorted(nazwa for nazwa, _ in porty) == sorted(procesy - BEZ_PORTU_METRYK)
    assert len({port for _, port in porty}) == len(porty), porty
    assert all(8960 <= port <= 8979 for _, port in porty)


def test_alerts_checked_more_often_than_every_five_minutes() -> None:
    tresc = _wyrenderowane()["danaco-nexus-alerts.timer.szablon"]
    interwal = re.search(r"OnUnitActiveSec=(\d+)min", tresc)
    assert interwal is not None and int(interwal.group(1)) < 5
