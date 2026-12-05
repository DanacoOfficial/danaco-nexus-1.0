# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_alerts.py
# Responsibility:   Implements test_alerts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Metryki Prometheus, punkt gotowości, identyfikator żądania i alarmy progowe."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from prometheus_client import REGISTRY

from nexus import alerts
from nexus import metrics as metryki
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Conversation, Database, Run, utcnow
from nexus.metrics import StanSystemu
from nexus.models.creative import STAN_OCZEKUJE, ZadanieModulu


def _wartosc(nazwa: str, **etykiety: str) -> float:
    return REGISTRY.get_sample_value(nazwa, etykiety) or 0.0


def _stan(**zmiany: Any) -> StanSystemu:
    domyslne: dict[str, Any] = {
        "kolejka_glebokosc": 0,
        "kolejka_najstarsze_s": 0.0,
        "w_toku": 0,
        "zakonczone_godzina": 0,
        "awarie_godzina": 0,
        "utraty_sesji_godzina": 0,
        "utraty_sesji_doba": 0,
        "zadania_modulow": {},
        "zadania_modulow_najstarsze_s": 0.0,
        "limity_okna": {},
        "limity_odczyt_s": None,
        "uslugi": {"postgres": True, "valkey": True, "qdrant": True},
    }
    return StanSystemu(**{**domyslne, **zmiany})


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )


def test_przebieg_zwieksza_liczniki_statusu_trybu_i_tokenow() -> None:
    przed = _wartosc("nexus_przebiegi_zakonczone_total", status="failed", tryb="chat")
    tokeny = _wartosc("nexus_tokeny_total", rodzaj="wyjscie")

    metryki.zlicz_przebieg("failed", "chat", {"num_turns": 3, "output_tokens": 120}, 42.0)

    assert _wartosc("nexus_przebiegi_zakonczone_total", status="failed", tryb="chat") == przed + 1
    assert _wartosc("nexus_tokeny_total", rodzaj="wyjscie") == tokeny + 120


def test_wywolanie_narzedzia_zlicza_status_czas_i_pliki() -> None:
    przed = _wartosc("nexus_narzedzia_wywolania_total", narzedzie="probne", status="done")
    pliki = _wartosc("nexus_narzedzia_pliki_wynikowe_total", narzedzie="probne")

    metryki.zlicz_narzedzie("probne", "done", 1500, 2)

    assert _wartosc("nexus_narzedzia_wywolania_total", narzedzie="probne", status="done") == przed + 1
    assert _wartosc("nexus_narzedzia_pliki_wynikowe_total", narzedzie="probne") == pliki + 2
    assert _wartosc("nexus_narzedzia_czas_sekundy_sum", narzedzie="probne") >= 1.5


def test_etykieta_narzedzia_spoza_rejestru_to_mcp() -> None:
    from nexus.agent.runner import etykieta_narzedzia
    from nexus.tools import registry

    narzedzie_rejestru = registry.names()[0]
    assert etykieta_narzedzia(narzedzie_rejestru) == narzedzie_rejestru
    assert etykieta_narzedzia("Bash") == "Bash" and etykieta_narzedzia("podagent") == "podagent"
    assert etykieta_narzedzia("mcp__inny_serwer__dowolne") == "mcp"
    assert etykieta_narzedzia("narzedzie_wymyslone_przez_model") == "mcp"


def test_limity_konta_z_zapisu_runnera() -> None:
    teraz = utcnow()
    zapisano = (teraz - timedelta(minutes=2)).isoformat()
    zapis = f'{{"unifiedWindows": {{"five_hour": {{"utilization": 0.95}}}}, "updated_at": "{zapisano}"}}'

    okna, wiek = metryki._limity_konta(zapis, teraz)

    assert okna == {"five_hour": 0.95} and 100 < (wiek or 0) < 140
    assert metryki._limity_konta("", teraz) == ({}, None)
    assert metryki._limity_konta("{nie json", teraz) == ({}, None)


async def test_stan_systemu_czyta_kolejke_utrate_sesji_i_zadania_modulow(
    ustawienia: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    baza = Database(ustawienia.database_url)
    await baza.create_schema()
    rozmowa = uuid.uuid4()
    teraz = utcnow()
    async with baza.session() as sesja:
        sesja.add(Conversation(id=rozmowa))
        sesja.add(Run(conversation_id=rozmowa, status="queued", created_at=teraz - timedelta(seconds=90)))
        sesja.add(Run(conversation_id=rozmowa, status="running", created_at=teraz))
        sesja.add(Run(conversation_id=rozmowa, status="done", finished_at=teraz, created_at=teraz))
        sesja.add(
            Run(
                conversation_id=rozmowa,
                status="failed",
                finished_at=teraz,
                created_at=teraz,
                utrata_sesji=True,
            )
        )
        sesja.add(
            Run(
                conversation_id=rozmowa,
                status="failed",
                finished_at=teraz,
                created_at=teraz,
                powod_konca="kredyty",
            )
        )
        sesja.add(
            ZadanieModulu(owner_id=rozmowa, konto_id=rozmowa, kind="upscale_image", status=STAN_OCZEKUJE)
        )

    async def qdrant_ok(_settings: Settings) -> bool:
        return True

    monkeypatch.setattr(metryki, "_qdrant", qdrant_ok)
    stan = await metryki.zbierz_stan(ustawienia, baza)
    await baza.close()

    assert stan.kolejka_glebokosc == 1 and 80 < stan.kolejka_najstarsze_s < 120
    assert stan.w_toku == 1
    assert (stan.zakonczone_godzina, stan.awarie_godzina) == (3, 1), "brak kredytów nie jest awarią usługi"
    assert stan.utraty_sesji_godzina == stan.utraty_sesji_doba == 1
    assert stan.zadania_modulow == {STAN_OCZEKUJE: 1}
    assert stan.uslugi == {"postgres": True, "valkey": True, "qdrant": True}


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(ustawienia)) as test_client:
        yield test_client


def test_gotowosc_sprawdza_baze_a_zdrowie_nie_ma_zaleznosci(klient: TestClient) -> None:
    gotowosc = klient.get("/api/ready")

    assert gotowosc.status_code == 200
    assert gotowosc.json()["sprawdzenia"] == {"postgres": True, "valkey": None}
    assert klient.get("/api/health").json()["status"] == "ok"
    assert klient.head("/api/ready").status_code == 200


def test_gotowosc_zwraca_503_gdy_baza_nie_odpowiada(
    klient: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def baza_nie_odpowiada(_database: Database) -> bool:
        return False

    monkeypatch.setattr(metryki, "sprawdz_baze", baza_nie_odpowiada)

    odpowiedz = klient.get("/api/ready")

    assert odpowiedz.status_code == 503 and odpowiedz.json()["status"] == "niegotowy"


def test_identyfikator_zadania_z_caddy_wraca_w_odpowiedzi_a_obcy_jest_zastapiony(klient: TestClient) -> None:
    przyjety = klient.get("/api/health", headers={"X-Request-ID": "caddy-12345678"})
    obcy = "zły identyfikator\nz nową linią".encode()
    zastapiony = klient.get("/api/health", headers={"X-Request-ID": obcy})
    nadany = klient.get("/api/health")

    assert przyjety.headers["x-request-id"] == "caddy-12345678"
    assert len(zastapiony.headers["x-request-id"]) == 32
    assert len(nadany.headers["x-request-id"]) == 32


def test_metryki_nie_sa_wystawione_na_publicznym_porcie_api(klient: TestClient) -> None:
    assert klient.get("/metrics").status_code == 404
    assert klient.get("/api/metrics").status_code == 404


def test_zadania_http_sa_liczone_po_wzorcu_trasy_a_nie_adresie() -> None:
    from nexus.api.observability import _trasa

    class Trasa:
        path = "/api/runs/{run_id}"

    assert _trasa({"route": Trasa()}) == "/api/runs/{run_id}"
    assert _trasa({}) == "nieznana"


def test_alarm_kolejki_glebokosc_i_wiek(ustawienia: Settings) -> None:
    spokojny = {w.nazwa: w for w in (r.ocen(_stan(), ustawienia) for r in alerts.REGULY)}
    zatkany = _stan(kolejka_glebokosc=ustawienia.alarm_kolejka_glebokosc + 1, kolejka_najstarsze_s=900.0)
    wyniki = {w.nazwa: w for w in (r.ocen(zatkany, ustawienia) for r in alerts.REGULY)}

    assert not any(wynik.alarm for wynik in spokojny.values())
    assert wyniki["głębokość kolejki"].alarm and wyniki["wiek najstarszego zadania"].alarm


def test_alarm_udzialu_bledow_wymaga_prob(ustawienia: Settings) -> None:
    za_malo = _stan(zakonczone_godzina=2, awarie_godzina=2)
    wystarczajaco = _stan(zakonczone_godzina=10, awarie_godzina=5)

    assert not alerts._udzial_awarii(za_malo, ustawienia).alarm
    assert alerts._udzial_awarii(wystarczajaco, ustawienia).alarm


def test_alarm_niedostepnej_uslugi_nazywa_usluge(ustawienia: Settings) -> None:
    wynik = alerts._uslugi(_stan(uslugi={"postgres": True, "valkey": True, "qdrant": False}), ustawienia)

    assert wynik.alarm and "qdrant" in wynik.opis and "postgres" not in wynik.opis


def test_alarm_limitu_konta_ignoruje_stary_zapis(ustawienia: Settings) -> None:
    swiezy = _stan(limity_okna={"five_hour": 0.93}, limity_odczyt_s=60.0)
    stary = _stan(limity_okna={"five_hour": 0.93}, limity_odczyt_s=alerts.LIMIT_KONTA_WAZNY_S + 1)

    assert alerts._limit_konta(swiezy, ustawienia).alarm
    assert not alerts._limit_konta(stary, ustawienia).alarm
    assert not alerts._limit_konta(_stan(), ustawienia).alarm


def test_alarm_utraty_sesji_reaguje_na_pojedynczy_przypadek(ustawienia: Settings) -> None:
    assert alerts._utrata_sesji(_stan(utraty_sesji_godzina=1), ustawienia).alarm
    assert not alerts._utrata_sesji(_stan(utraty_sesji_doba=4), ustawienia).alarm


def test_report_counts_active_alerts_and_returns_onfailure_code(ustawienia: Settings) -> None:
    wyniki = [r.ocen(_stan(kolejka_glebokosc=999), ustawienia) for r in alerts.REGULY]

    tekst, alarm = alerts.raport(wyniki)

    assert alarm is True
    assert "ALARM  głębokość kolejki" in tekst and "Alarmy aktywne: 1 z 8." in tekst
    assert alerts.raport([r.ocen(_stan(), ustawienia) for r in alerts.REGULY])[1] is False

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
