"""Komunikat odmowy przy pełnym limicie zadań naraz (audyt 7.15, karta 4.16).

Komunikat mówi, ile zadań trwa, gdzie je zobaczyć, i odsyła do wyższego planu tylko wtedy,
gdy taki plan jest w sprzedaży: między Pro a Grupą limit jest ten sam, a przed startem
sprzedaży żaden plan nie jest do kupienia.
"""

from __future__ import annotations

from fastapi.testclient import TestClient
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.plany import wyzszy_plan_w_sprzedazy
from test_api import HEADERS, client, login, przygotuj_baze, settings  # noqa: F401

from nexus.api.conversations import komunikat_limitu_zadan
from nexus.platnosci.uprawnienia import limity_planu

SPRZEDAZ = UstawieniaPlatnosci(
    stripe_klucz="sk_test_x",
    ceny="osobisty:miesiac=price_o;pro:miesiac=price_p;zespol:miesiac=price_z;miejsca:miesiac=price_m",
    kwoty="osobisty:miesiac=8900;pro:miesiac=19900;zespol:miesiac=19900;miejsca:miesiac=4900",
)
BEZ_SPRZEDAZY = UstawieniaPlatnosci(stripe_klucz="", ceny="", kwoty="")


def test_komunikat_podaje_liczbe_zadan_w_toku_i_panel() -> None:
    limity = limity_planu("osobisty", "aktywna")

    tekst = komunikat_limitu_zadan(4, limity, w_grupie=False, wyzszy_plan=True)

    assert "Plan Osobisty pozwala na 4 zadania naraz" in tekst
    assert "w toku jest już 4" in tekst
    assert "panelu „Zadania w toku”" in tekst
    assert tekst.endswith("(lista jest w panelu „Zadania w toku”), albo przejdź na wyższy plan.")


def test_wyzszy_plan_tylko_gdy_jest_w_sprzedazy() -> None:
    assert wyzszy_plan_w_sprzedazy(4, SPRZEDAZ) is True  # Osobisty -> Pro
    assert wyzszy_plan_w_sprzedazy(8, SPRZEDAZ) is False  # Pro i Grupa: ten sam limit
    assert wyzszy_plan_w_sprzedazy(4, BEZ_SPRZEDAZY) is False  # sprzedaż niekonfigurowana


def test_komunikat_bez_wyzszego_planu_nie_odsyla_do_niego() -> None:
    limity = limity_planu("pro", "aktywna")

    tekst = komunikat_limitu_zadan(8, limity, w_grupie=True, wyzszy_plan=False)

    assert "wyższy plan" not in tekst
    assert "8 zadań naraz w całej grupie" in tekst
    assert tekst.endswith("„Zadania w toku”.")


def test_api_odmawia_z_komunikatem_o_liczbie_zadan(client: TestClient, settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    login(client)
    limit = limity_planu("osobisty", "brak").zadania_rownolegle
    for numer in range(limit):
        rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
        wyslana = client.post(
            f"/api/conversations/{rozmowa['id']}/messages", json={"text": f"Zadanie {numer}"}, headers=HEADERS
        )
        assert wyslana.status_code == 202, wyslana.text

    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
    odmowa = client.post(
        f"/api/conversations/{rozmowa['id']}/messages", json={"text": "Jeszcze jedno"}, headers=HEADERS
    )

    assert odmowa.status_code == 409
    szczegol = odmowa.json()["detail"]
    assert f"w toku jest już {limit}" in szczegol
    assert "Zadania w toku" in szczegol
