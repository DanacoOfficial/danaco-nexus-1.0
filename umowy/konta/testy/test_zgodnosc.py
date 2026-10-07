"""Odpowiedzi działającego zaplecza Nexus Home zgodne ze specyfikacją umowy kont."""

from __future__ import annotations

import uuid
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from conftest import (
    KLIENT_OIDC,
    KLIENT_POCZTY,
    KLUCZ_APLIKACJI,
    NAGLOWEK_CSRF,
    POWROT,
    POWROT_POCZTY,
    WYLOGOWANIE_POCZTY,
    WYSTAWCA,
    ZAKRESY_POCZTY,
    odczytaj_token,
    parametry_logowania,
    pkce,
    wydaj_tokeny,
    zaloguj,
    zapisz,
)
from fastapi.testclient import TestClient
from nexus_home.api.app import create_app

WSZYSTKIE = ["nexus", "nexus-one", "nexus-mail"]


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_odkrywanie_i_klucze(klient, odpowiedzi, specyfikacja) -> None:
    metadane = klient.get("/.well-known/openid-configuration")
    odpowiedzi.sprawdz("/.well-known/openid-configuration", "get", metadane)
    dane = metadane.json()
    assert dane["issuer"] == WYSTAWCA
    sciezki = {urlsplit(dane[pole]).path for pole in dane if pole.endswith(("_endpoint", "_uri"))}
    assert sciezki <= set(specyfikacja["paths"]), sciezki - set(specyfikacja["paths"])
    odpowiedzi.sprawdz("/.well-known/jwks.json", "get", klient.get("/.well-known/jwks.json"))


def test_oswiadczenia_ogloszone_w_odkrywaniu_sa_opisane(klient, odpowiedzi, specyfikacja) -> None:
    schematy = specyfikacja["components"]["schemas"]
    opisane = set(schematy["PolaKonta"]["properties"])
    opisane |= set(schematy["TokenId"]["allOf"][1]["properties"])
    ogloszone = set(klient.get("/.well-known/openid-configuration").json()["claims_supported"])
    assert ogloszone <= opisane, ogloszone - opisane


def test_propozycje_nie_sa_jeszcze_w_home(klient) -> None:
    """Gdy Home zacznie ogłaszać back-channel logout, ten test przypomni o zmianie `x-stan` w umowie."""
    dane = klient.get("/.well-known/openid-configuration").json()
    assert not {"backchannel_logout_supported", "backchannel_logout_session_supported"} & set(dane)


def test_logowanie_tokeny_i_roszczenia(klient, odpowiedzi, zaloz_konto) -> None:
    email, konto = zaloz_konto("pro")
    zaloguj(klient, email)
    tokeny = wydaj_tokeny(klient, odpowiedzi)
    assert odpowiedzi.schemat("OdpowiedzTokenu").is_valid(tokeny)

    dostepu = odczytaj_token(klient, tokeny["access_token"], "nexus-api")
    assert odpowiedzi.schemat("TokenDostepu").is_valid(dostepu), dostepu
    assert dostepu["sub"] == str(konto) and dostepu["client_id"] == KLIENT_OIDC
    tozsamosc = odczytaj_token(klient, tokeny["id_token"], KLIENT_OIDC)
    blady = [b.message for b in odpowiedzi.schemat("TokenId").iter_errors(tozsamosc)]
    assert not blady, blady
    assert (tozsamosc["nexus_plan"], tozsamosc["nexus_active"], tozsamosc["nexus_apps"]) == (
        "pro",
        True,
        WSZYSTKIE,
    )

    for metoda in ("get", "post"):
        info = getattr(klient, metoda)("/oauth/userinfo", headers=_bearer(tokeny["access_token"]))
        odpowiedzi.sprawdz("/oauth/userinfo", metoda, info)
        assert info.json()["email"] == email


def test_blad_wymiany_tokenu_ma_ksztalt_oauth(klient, odpowiedzi, zaloz_konto) -> None:
    for dane, status in (
        ({"grant_type": "client_credentials", "client_id": KLIENT_OIDC}, 400),
        ({"grant_type": "refresh_token", "client_id": "obcy"}, 401),
        ({"grant_type": "refresh_token", "client_id": KLIENT_OIDC}, 400),
    ):
        odpowiedz = klient.post("/oauth/token", data=dane)
        assert odpowiedz.status_code == status
        odpowiedzi.sprawdz("/oauth/token", "post", odpowiedz)


def test_odswiezenie_jest_jednorazowe(klient, odpowiedzi, zaloz_konto) -> None:
    email, _ = zaloz_konto("pro")
    zaloguj(klient, email)
    refresh = wydaj_tokeny(klient, odpowiedzi)["refresh_token"]
    dane = {"grant_type": "refresh_token", "client_id": KLIENT_OIDC, "refresh_token": refresh}
    pierwsze = klient.post("/oauth/token", data=dane)
    odpowiedzi.sprawdz("/oauth/token", "post", pierwsze)
    drugie = klient.post("/oauth/token", data=dane)
    assert drugie.status_code == 400 and drugie.json()["error"] == "invalid_grant"
    odpowiedzi.sprawdz("/oauth/token", "post", drugie)


def test_authorize_bez_sesji_i_zle_zadania(klient, odpowiedzi) -> None:
    _, wyzwanie = pkce()
    bez_sesji = klient.get("/oauth/authorize", params=parametry_logowania(wyzwanie), follow_redirects=False)
    assert bez_sesji.headers["location"].startswith("/zaloguj?next=")
    odpowiedzi.sprawdz("/oauth/authorize", "get", bez_sesji)
    cicho = klient.get(
        "/oauth/authorize", params=parametry_logowania(wyzwanie, prompt="none"), follow_redirects=False
    )
    zapytanie = parse_qs(urlsplit(cicho.headers["location"]).query)
    assert cicho.headers["location"].startswith(POWROT) and zapytanie["error"] == ["login_required"]
    odpowiedzi.sprawdz("/oauth/authorize", "get", cicho)
    obcy = klient.get(
        "/oauth/authorize", params=parametry_logowania(wyzwanie, client_id="obcy"), follow_redirects=False
    )
    assert obcy.status_code == 400
    odpowiedzi.sprawdz("/oauth/authorize", "get", obcy)


@pytest.mark.parametrize(
    ("plan", "status", "dostepne"),
    [("pro", "aktywna", WSZYSTKIE), ("osobisty", "zalegla", WSZYSTKIE), (None, "brak", WSZYSTKIE)],
)
def test_dostep_tokenem_i_kluczem_daja_ta_sama_decyzje(
    klient, odpowiedzi, zaloz_konto, plan, status, dostepne
) -> None:
    email, konto = zaloz_konto(plan, status)
    zaloguj(klient, email)
    token = wydaj_tokeny(klient, odpowiedzi)["access_token"]
    for aplikacja in WSZYSTKIE:
        po_tokenie = klient.get("/api/dostep/ja", params={"aplikacja": aplikacja}, headers=_bearer(token))
        odpowiedzi.sprawdz("/api/dostep/ja", "get", po_tokenie)
        assert po_tokenie.json()["dostep"] is (aplikacja in dostepne)
    po_kluczu = klient.get(f"/api/dostep/konta/{konto}", headers=_bearer(KLUCZ_APLIKACJI))
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}", "get", po_kluczu)
    assert po_kluczu.json()["aplikacje"] == dostepne
    userinfo = klient.get("/oauth/userinfo", headers=_bearer(token)).json()
    assert userinfo["nexus_apps"] == dostepne


def test_grupa_konta_w_oswiadczeniach_i_dostepie(klient, odpowiedzi, ustawienia, zaloz_konto) -> None:
    """Członek opłaconej grupy: `nexus_grupa` i `grupa` z rolą, plan Grupa założyciela; poza grupą `null`."""
    from nexus_home.models.grupy import CzlonekGrupy, Grupa
    from nexus_home.platnosci.model import Subskrypcja

    _, zalozyciel = zaloz_konto()
    email, czlonek = zaloz_konto()
    grupa = Grupa(id=uuid.uuid4(), zalozyciel_id=zalozyciel, nazwa="Biuro")
    zapisz(ustawienia, grupa, Subskrypcja(uzytkownik=str(zalozyciel), plan_kod="zespol", status="aktywna"))
    zapisz(
        ustawienia,
        CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=zalozyciel, rola="zalozyciel"),
        CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=czlonek, rola="czlonek"),
    )
    oczekiwana = {"id": str(grupa.id), "rola": "czlonek"}

    zaloguj(klient, email)
    tokeny = wydaj_tokeny(klient, odpowiedzi)
    tozsamosc = odczytaj_token(klient, tokeny["id_token"], KLIENT_OIDC)
    assert odpowiedzi.schemat("TokenId").is_valid(tozsamosc), tozsamosc
    assert (tozsamosc["nexus_grupa"], tozsamosc["nexus_plan"]) == (oczekiwana, "zespol")
    info = klient.get("/oauth/userinfo", headers=_bearer(tokeny["access_token"]))
    odpowiedzi.sprawdz("/oauth/userinfo", "get", info)
    assert info.json()["nexus_grupa"] == oczekiwana
    po_tokenie = klient.get(
        "/api/dostep/ja", params={"aplikacja": "nexus-one"}, headers=_bearer(tokeny["access_token"])
    )
    odpowiedzi.sprawdz("/api/dostep/ja", "get", po_tokenie)
    assert po_tokenie.json()["grupa"] == oczekiwana
    po_kluczu = klient.get(f"/api/dostep/konta/{zalozyciel}", headers=_bearer(KLUCZ_APLIKACJI))
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}", "get", po_kluczu)
    assert po_kluczu.json()["grupa"] == {"id": str(grupa.id), "rola": "zalozyciel"}

    poza_grupa, _ = zaloz_konto("pro")
    zaloguj(klient, poza_grupa)
    tokeny = wydaj_tokeny(klient, odpowiedzi)
    assert odczytaj_token(klient, tokeny["id_token"], KLIENT_OIDC)["nexus_grupa"] is None


def test_bledy_punktow_dostepu(klient, odpowiedzi, zaloz_konto) -> None:
    email, _ = zaloz_konto("pro")
    zaloguj(klient, email)
    token = wydaj_tokeny(klient, odpowiedzi)["access_token"]
    przypadki: list[tuple[Any, int]] = [
        (klient.get("/api/dostep/ja", params={"aplikacja": "nexus"}), 401),
        (klient.get("/api/dostep/ja", params={"aplikacja": "obca"}, headers=_bearer(token)), 422),
        (klient.get(f"/api/dostep/konta/{uuid.uuid4()}"), 401),
        (klient.get(f"/api/dostep/konta/{uuid.uuid4()}", headers=_bearer("nxa_obcy")), 401),
        (klient.get("/api/dostep/konta/nie-uuid", headers=_bearer(KLUCZ_APLIKACJI)), 422),
    ]
    for odpowiedz, status in przypadki:
        assert odpowiedz.status_code == status
        sciezka = "/api/dostep/ja" if "/ja" in str(odpowiedz.url) else "/api/dostep/konta/{konto_id}"
        odpowiedzi.sprawdz(sciezka, "get", odpowiedz)
    nieznane = klient.get(f"/api/dostep/konta/{uuid.uuid4()}", headers=_bearer(KLUCZ_APLIKACJI))
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}", "get", nieznane)
    assert nieznane.json()["powod"] == "konto_nieznane"
    odpowiedz = klient.get("/oauth/userinfo")
    assert odpowiedz.status_code == 401
    odpowiedzi.sprawdz("/oauth/userinfo", "get", odpowiedz)


def test_wylogowanie_konczy_dostep_wedlug_umowy(klient, odpowiedzi, zaloz_konto) -> None:
    email, _ = zaloz_konto("pro")
    zaloguj(klient, email)
    tokeny = wydaj_tokeny(klient, odpowiedzi)
    sprawdz = {"params": {"aplikacja": "nexus-one"}, "headers": _bearer(tokeny["access_token"])}
    assert klient.get("/api/dostep/ja", **sprawdz).status_code == 200
    unieważnienie = klient.post(
        "/oauth/revoke", data={"token": tokeny["refresh_token"], "client_id": KLIENT_OIDC}
    )
    odpowiedzi.sprawdz("/oauth/revoke", "post", unieważnienie)
    po = klient.get("/api/dostep/ja", **sprawdz)
    assert po.status_code == 401
    odpowiedzi.sprawdz("/api/dostep/ja", "get", po)
    odswiezenie = klient.post(
        "/oauth/token",
        data={
            "grant_type": "refresh_token",
            "client_id": KLIENT_OIDC,
            "refresh_token": tokeny["refresh_token"],
        },
    )
    assert odswiezenie.json()["error"] == "invalid_grant"


def test_zmiana_hasla_i_koniec_sesji(klient, odpowiedzi, zaloz_konto) -> None:
    email, _ = zaloz_konto("pro")
    zaloguj(klient, email)
    token = wydaj_tokeny(klient, odpowiedzi)["access_token"]
    zmiana = klient.post(
        "/api/konto/haslo",
        json={
            "current_password": "Haslo-umowy-2026!",
            "new_password": "Nowe-haslo-umowy-2027!",
            "wyloguj_wszedzie": True,
        },
        headers=NAGLOWEK_CSRF,
    )
    assert zmiana.status_code == 200, zmiana.text
    po = klient.get("/api/dostep/ja", params={"aplikacja": "nexus"}, headers=_bearer(token))
    assert po.status_code == 401
    odpowiedzi.sprawdz("/api/dostep/ja", "get", po)


def test_zablokowane_konto_nie_ma_dostepu_i_nie_ujawnia_danych(klient, odpowiedzi, zaloz_konto) -> None:
    _, konto = zaloz_konto("pro", active=False)
    odpowiedz = klient.get(f"/api/dostep/konta/{konto}", headers=_bearer(KLUCZ_APLIKACJI))
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}", "get", odpowiedz)
    dane = odpowiedz.json()
    assert (dane["dostep"], dane["powod"], dane["email"], dane["name"]) == (
        False,
        "konto_nieaktywne",
        None,
        None,
    )


def test_wylogowanie_end_session(klient, odpowiedzi, zaloz_konto) -> None:
    email, _ = zaloz_konto("pro")
    zaloguj(klient, email)
    tokeny = wydaj_tokeny(klient, odpowiedzi)
    parametry = {
        "id_token_hint": tokeny["id_token"],
        "client_id": KLIENT_OIDC,
        "post_logout_redirect_uri": POWROT,
    }
    przekierowanie = klient.get("/oauth/end-session", params=parametry, follow_redirects=False)
    assert przekierowanie.status_code == 302
    odpowiedzi.sprawdz("/oauth/end-session", "get", przekierowanie)
    zly = klient.post("/oauth/end-session", data={"id_token_hint": "eyJ.zly.x"})
    assert zly.status_code == 400
    odpowiedzi.sprawdz("/oauth/end-session", "post", zly)
    strona = klient.get("/oauth/end-session")
    assert strona.status_code == 200
    odpowiedzi.sprawdz("/oauth/end-session", "get", strona)


def test_bez_wystawcy_home_odpowiada_503_z_umowy(ustawienia, odpowiedzi) -> None:
    bez = ustawienia.model_copy(update={"public_url": "", "oidc_wystawca": ""})
    with TestClient(create_app(bez, dzienniki=False)) as testowy:
        odpowiedz = testowy.get("/.well-known/openid-configuration")
        assert odpowiedz.status_code == 503
        odpowiedzi.sprawdz("/.well-known/openid-configuration", "get", odpowiedz)


def test_logowanie_nexus_mail_wedlug_umowy(klient, odpowiedzi, zaloz_konto) -> None:
    """Klient Nexus Mail: adres powrotu z konfiguracji etapu, token `nexus-mail`, odświeżenie, wylogowanie."""
    email, konto = zaloz_konto()
    zaloguj(klient, email)
    poczta = {"client_id": KLIENT_POCZTY, "redirect_uri": POWROT_POCZTY, "scope": ZAKRESY_POCZTY}
    tokeny = wydaj_tokeny(klient, odpowiedzi, **poczta)
    dostepu = odczytaj_token(klient, tokeny["access_token"], "nexus-mail")
    assert odpowiedzi.schemat("TokenDostepu").is_valid(dostepu), dostepu
    assert (dostepu["aud"], dostepu["client_id"], dostepu["sub"]) == ("nexus-mail", KLIENT_POCZTY, str(konto))
    assert odpowiedzi.schemat("TokenId").is_valid(odczytaj_token(klient, tokeny["id_token"], KLIENT_POCZTY))

    po_tokenie = klient.get(
        "/api/dostep/ja", params={"aplikacja": "nexus-mail"}, headers=_bearer(tokeny["access_token"])
    )
    odpowiedzi.sprawdz("/api/dostep/ja", "get", po_tokenie)
    assert po_tokenie.json()["dostep"] is True and po_tokenie.json()["email"] == email

    odswiezenie = klient.post(
        "/oauth/token",
        data={
            "grant_type": "refresh_token",
            "client_id": KLIENT_POCZTY,
            "refresh_token": tokeny["refresh_token"],
        },
    )
    odpowiedzi.sprawdz("/oauth/token", "post", odswiezenie)
    assert odczytaj_token(klient, odswiezenie.json()["access_token"], "nexus-mail")["aud"] == "nexus-mail"

    _, wyzwanie = pkce()
    obcy_powrot = klient.get(
        "/oauth/authorize",
        params=parametry_logowania(wyzwanie, **poczta) | {"redirect_uri": POWROT},
        follow_redirects=False,
    )
    assert obcy_powrot.status_code == 400
    odpowiedzi.sprawdz("/oauth/authorize", "get", obcy_powrot)

    wylogowanie = klient.get(
        "/oauth/end-session",
        params={
            "id_token_hint": odswiezenie.json()["id_token"],
            "client_id": KLIENT_POCZTY,
            "post_logout_redirect_uri": WYLOGOWANIE_POCZTY,
            "state": "po-wylogowaniu",
        },
        follow_redirects=False,
    )
    odpowiedzi.sprawdz("/oauth/end-session", "get", wylogowanie)
    assert wylogowanie.headers["location"] == f"{WYLOGOWANIE_POCZTY}?state=po-wylogowaniu"
    po = klient.get(
        "/api/dostep/ja", params={"aplikacja": "nexus-mail"}, headers=_bearer(tokeny["access_token"])
    )
    assert po.status_code == 401
    odpowiedzi.sprawdz("/api/dostep/ja", "get", po)
