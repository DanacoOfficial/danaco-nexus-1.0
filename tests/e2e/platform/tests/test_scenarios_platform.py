# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/platform/tests/test_scenarios_platform.py
# Responsibility:   Implements test_scenarios_platform.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Scenariusze platformy (scenarios_platform.py) na mocku klienta HTTP, bez sieci i przeglądarki."""

from __future__ import annotations

import base64
import hashlib
import hmac
import importlib.util
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

SKRYPT = Path(__file__).resolve().parents[1] / "e2e_platform.py"
_spec = importlib.util.spec_from_file_location("e2e_platformy", SKRYPT)
assert _spec is not None and _spec.loader is not None
e2e = importlib.util.module_from_spec(_spec)
sys.modules["e2e_platformy"] = e2e
_spec.loader.exec_module(e2e)
sc = e2e.scenariusze


@dataclass
class Odp:
    status: int = 200
    naglowki: dict[str, str] = field(default_factory=dict)
    tresc: bytes = b""

    def json(self) -> dict:
        try:
            return json.loads(self.tresc)
        except ValueError:
            return {}


class Mock:
    """Klient HTTP: odpowiedzi z tabeli (metoda, adres bez zapytania) → Odp; reszta 404."""

    def __init__(self, tabela: dict[tuple, Odp]) -> None:
        self.tabela = tabela
        self.zadania: list[tuple[str, str, dict]] = []

    def zadanie(self, metoda: str, adres: str, *, naglowki=None, json_=None, **_: object) -> Odp:
        self.zadania.append((metoda, adres, dict(naglowki or {})))
        if naglowki and naglowki.get("authorization") and (metoda, adres, "haslo") in self.tabela:
            return self.tabela[(metoda, adres, "haslo")]
        return self.tabela.get((metoda, adres), Odp(404))


def kontekst(klient: Mock, nazwa: str = "staging", **dodatki: object) -> object:
    produkcja = nazwa == "production"
    return sc.Kontekst(
        nazwa_etapu=nazwa,
        home="https://danaco-nexus.pl" if produkcja else "https://test.danaco-nexus.pl",
        nexus="https://app.danaco-nexus.pl" if produkcja else "https://test-app.danaco-nexus.pl",
        strona_nexus="https://nexus.danaco-nexus.pl" if produkcja else "https://test-nexus.danaco-nexus.pl",
        srodowisko={},
        nowy_klient=lambda: klient,
        naglowki_stagingu={} if produkcja else {"authorization": "Basic x"},
        polecenie_node=("node",),
        **dodatki,
    )


def cennik_umowy() -> dict:
    plany = []
    for plan in sc.PLANY_UMOWY:
        plany.append(
            {
                "kod": plan.kod,
                "nazwa": plan.nazwa,
                "bezplatny": plan.netto_miesiac_gr == 0,
                "cena_miesiac_gr": plan.netto_miesiac_gr,
                "cena_rok_gr": plan.netto_rok_gr,
                "cena_miesiac_brutto_gr": round(plan.netto_miesiac_gr * 1.23),
                "cena_rok_brutto_gr": round(plan.netto_rok_gr * 1.23),
                "stawka_vat": 23,
                "krotnosc_agenta": plan.krotnosc_agenta,
                "uslugi": ["agent"] if plan.asystent else [],
                "aplikacje": list(sc.APLIKACJE_W_KAZDYM_PLANIE),
            }
        )
    return {"waluta": "PLN", "plany": plany}


def test_kwoty_na_stronie_w_polskich_zapisach() -> None:
    assert sc.warianty_kwoty(850) == sc.warianty_kwoty(850) and "8,50" in sc.warianty_kwoty(850)
    assert sc.kwota_na_stronie("Personal Standard 8,50 zł / miesiąc", 850)
    assert sc.kwota_na_stronie("od 1 099,00 zł", 109900) and sc.kwota_na_stronie("1099 zł", 109900)
    assert sc.kwota_na_stronie("89 zł", 8900) and sc.kwota_na_stronie("89,00 PLN", 8900)
    assert not sc.kwota_na_stronie("189 zł", 8900)
    assert not sc.kwota_na_stronie("89 godzin", 8900)


def test_cennik_home_zgodny_z_umowa_i_odrzuca_stare_pola() -> None:
    wynik = sc.Rezultat("cennik")
    sc.sprawdz_cennik_home(wynik, cennik_umowy())
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]

    stary = cennik_umowy()
    stary["plany"][2]["okres_probny_dni"] = 7
    stary["plany"].pop()
    wynik = sc.Rezultat("cennik")
    sc.sprawdz_cennik_home(wynik, stary)
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert (
        wynik.stan == "BŁĄD"
        and any("kolejność" in o for o in zle)
        and any("okresu próbnego" in o for o in zle)
    )


def test_strona_cennika_musi_miec_plany_i_kwoty_z_home() -> None:
    plany = cennik_umowy()["plany"]
    tekst = " ".join(
        f"{p['nazwa']} {p['cena_miesiac_brutto_gr'] / 100:.2f} zł".replace(".", ",")
        + f" netto {p['cena_miesiac_gr'] / 100:.2f} zł rocznie {p['cena_rok_brutto_gr'] / 100:.2f} zł"
        f" netto {p['cena_rok_gr'] / 100:.2f} zł".replace(".", ",")
        for p in plany
        if not p["bezplatny"]
    )
    tekst = "Nexus Free bezpłatny " + tekst
    wynik = sc.Rezultat("cennik")
    sc.sprawdz_strone_cennika(wynik, "strona", {"tekst": tekst}, plany)
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]

    wynik = sc.Rezultat("cennik")
    sc.sprawdz_strone_cennika(
        wynik, "strona", {"tekst": tekst.replace("Ultra AI", "Pro") + " Wypróbuj za darmo"}, plany
    )
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert any("Ultra AI" in o for o in zle) and any("sprzed zmiany" in o for o in zle)


def test_strona_cennika_wymaga_ceny_netto_za_miesiac() -> None:
    """Strona Nexusa podaje tylko kwoty netto: wystarczy cena netto/miesiąc z Home, jej brak psuje wynik."""
    plany = cennik_umowy()["plany"]
    platne = [p for p in plany if not p["bezplatny"]]
    tekst = "Nexus Free " + " ".join(
        f"{p['nazwa']} {p['cena_miesiac_gr'] / 100:.2f} zł netto".replace(".", ",") for p in platne
    )
    wynik = sc.Rezultat("cennik")
    sc.sprawdz_strone_cennika(wynik, "strona Nexusa", {"tekst": tekst}, plany)
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]

    bez_netto = "Nexus Free " + " ".join(p["nazwa"] for p in platne)
    wynik = sc.Rezultat("cennik")
    sc.sprawdz_strone_cennika(wynik, "strona Nexusa", {"tekst": bez_netto}, plany)
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert len(zle) == len(platne) and all("netto/miesiąc" in o for o in zle)


def test_oczekujace_domyslnie_nie_uruchamiaja_sie_i_maja_powod() -> None:
    wywolania: list[str] = []

    def ok(_: object) -> object:
        wywolania.append("ok")
        return sc.Rezultat("a", kroki=[(True, "krok")])

    rejestr = (
        sc.Scenariusz("a", ok, "opis"),
        sc.Scenariusz("b", ok, "opis", oczekuje="czeka na wydanie B"),
    )
    wyniki = sc.uruchom(kontekst(Mock({})), rejestr=rejestr)
    assert [(w.nazwa, w.stan) for w in wyniki] == [("a", "OK"), ("b", "OCZEKUJE")]
    assert wyniki[1].powod == "czeka na wydanie B" and wywolania == ["ok"]
    sc.uruchom(kontekst(Mock({})), rejestr=rejestr, oczekujace=True)
    assert wywolania == ["ok", "ok", "ok"]
    assert [w.nazwa for w in sc.uruchom(kontekst(Mock({})), rejestr=rejestr, wybrane=("b",))] == ["b"]


def test_kazdy_scenariusz_zalezny_od_wydania_ma_czytelny_powod() -> None:
    nazwy = {s.nazwa: s for s in sc.SCENARIUSZE}
    assert set(nazwy) == {
        "create-account-z-nexusa",
        "cennik",
        "konto-bez-asystenta",
        "wyprobuj-zamkniete",
        "linki-prawne",
        "platnosc-plan",
        "usuniecie-konta",
        "chmura-sso",
        "nexus-mail",
        "tabela-domen",
    }
    # Stan wydań stagingu 2026-11-18 (Nexus nr-27, Home nr-18, Nexus One nr-9): czekają płatność planu
    # i scenariusze integracji przeniesione z gałęzi realizacja-caddy (przebiegi S8 i T8).
    oczekujace = {nazwa for nazwa, scenariusz in nazwy.items() if scenariusz.oczekuje}
    assert oczekujace == {"platnosc-plan", "usuniecie-konta", "chmura-sso", "nexus-mail"}
    for nazwa in oczekujace:
        assert nazwy[nazwa].oczekuje.startswith("czeka na wydanie"), nazwa


def tabela_zgodna() -> dict[tuple, Odp]:
    tabela: dict[tuple, Odp] = {}
    for w in sc.tabela_domen():
        adres = f"https://{w.host}{w.sciezka}"
        naglowki = {"Location": w.cel} if w.cel else {}
        if w.naglowek[0]:
            naglowki[w.naglowek[0]] = w.naglowek[1]
        klucz = ("GET", adres, "haslo") if w.haslo_stagingu else ("GET", adres)
        tabela[klucz] = Odp(w.statusy[0], naglowki)
    return tabela


def test_tabela_domen_zgodna_przechodzi_a_odchylenie_psuje() -> None:
    klient = Mock(tabela_zgodna())
    wynik = sc.scenariusz_domeny(kontekst(klient))
    assert wynik.stan == "OK" and len(wynik.kroki) == len(sc.tabela_domen())
    hasla = [z for z in klient.zadania if z[2].get("authorization")]
    assert hasla and all("test" in z[1] for z in hasla)

    tabela = tabela_zgodna()
    tabela[("GET", "https://one.danaco-nexus.pl/")] = Odp(302, {"Location": "https://inny.example/"})
    tabela[("GET", "https://app.danaco-nexus.pl/portal/blog")] = Odp(200)
    wynik = sc.scenariusz_domeny(kontekst(Mock(tabela)))
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD" and any("one.danaco-nexus.pl" in o for o in zle)
    assert any("app.danaco-nexus.pl" in o and "noindex" in o for o in zle)


def test_tabela_domen_na_produkcji_bez_hasla_pomija_wiersze_z_haslem() -> None:
    wynik = sc.scenariusz_domeny(kontekst(Mock(tabela_zgodna()), "production"))
    pominiete = [w for w in sc.tabela_domen() if w.haslo_stagingu]
    assert wynik.stan == "OK" and len(wynik.kroki) == len(sc.tabela_domen()) - len(pominiete)


def test_wyprobuj_zamkniete() -> None:
    app, nexus = "https://test-app.danaco-nexus.pl", "https://test-nexus.danaco-nexus.pl"
    dobra = {
        ("GET", f"{app}/wyprobuj"): Odp(302, {"Location": "https://test.danaco-nexus.pl/login"}),
        ("GET", f"{app}/api/demo"): Odp(404),
        ("GET", f"{app}/api/demo/session"): Odp(404),
        ("GET", f"{app}/api/auth/me"): Odp(401),
        ("GET", f"{nexus}/wyprobuj"): Odp(404),
    }
    assert sc.scenariusz_wyprobuj(kontekst(Mock(dobra))).stan == "OK"
    otwarta = {**dobra, ("GET", f"{app}/wyprobuj"): Odp(200, {"Set-Cookie": "nexus_session=abc"})}
    wynik = sc.scenariusz_wyprobuj(kontekst(Mock(otwarta)))
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD" and any("/wyprobuj — HTTP 200" in o for o in zle)
    assert any("nie ustawia sesji" in o for o in zle)


def test_wyprobuj_witryna_moze_przekierowac_na_aplikacje() -> None:
    """Witryna oddaje /wyprobuj aplikacji (301 na app.); obcy cel z /wyprobuj nadal psuje wynik."""
    app, nexus = "https://test-app.danaco-nexus.pl", "https://test-nexus.danaco-nexus.pl"
    tabela = {
        ("GET", f"{app}/wyprobuj"): Odp(301, {"Location": "/api/auth/home/zaloz-konto"}),
        ("GET", f"{app}/api/demo"): Odp(404),
        ("GET", f"{app}/api/demo/session"): Odp(404),
        ("GET", f"{app}/api/auth/me"): Odp(401),
        ("GET", f"{nexus}/wyprobuj"): Odp(301, {"Location": f"{app}/wyprobuj"}),
    }
    assert sc.scenariusz_wyprobuj(kontekst(Mock(tabela))).stan == "OK"
    tabela[("GET", f"{nexus}/wyprobuj")] = Odp(302, {"Location": f"{nexus}/wyprobuj/demo"})
    assert sc.scenariusz_wyprobuj(kontekst(Mock(tabela))).stan == "BŁĄD"


def test_konto_bez_asystenta_dostaje_402_z_odeslaniem_do_planow() -> None:
    home, app = "https://test.danaco-nexus.pl", "https://test-app.danaco-nexus.pl"
    tabela = {
        ("POST", f"{home}/api/konto/logowanie"): Odp(200),
        ("GET", f"{app}/api/auth/home/zaloguj?next=/"): Odp(200),
        ("GET", f"{app}/api/auth/me"): Odp(200),
        ("GET", f"{app}/api/conversations"): Odp(
            402,
            tresc=json.dumps(
                {
                    "detail": {
                        "kod": "wymagany_plan_z_asystentem",
                        "plany": "https://danaco-nexus.pl/account/plans",
                    }
                }
            ).encode(),
        ),
        ("POST", f"{app}/api/auth/logout"): Odp(200),
        ("POST", f"{home}/api/konto/wylogowanie"): Odp(200),
    }
    import uuid

    tabela[("GET", f"{app}/api/runs/{uuid.UUID(int=0)}")] = Odp(402)
    klient = Mock(tabela)
    wynik = sc.scenariusz_bez_asystenta(kontekst(klient, konto_bez_asystenta=("a@example.com", "x")))
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]
    assert klient.zadania[-1][:2] == ("POST", f"{home}/api/konto/wylogowanie")

    tabela[("GET", f"{app}/api/conversations")] = Odp(200)
    wynik = sc.scenariusz_bez_asystenta(kontekst(Mock(tabela), konto_bez_asystenta=("a@example.com", "x")))
    assert wynik.stan == "BŁĄD"
    wynik = sc.scenariusz_bez_asystenta(kontekst(Mock(tabela)))
    assert wynik.stan == "BŁĄD" and "brak konta testowego" in wynik.kroki[0][1]


def test_konto_bez_asystenta_ze_zmiennych_i_pliku(tmp_path: Path) -> None:
    assert sc.konto_bez_asystenta(
        {"E2E_EMAIL_BEZ_ASYSTENTA": "a@b.pl", "E2E_HASLO_BEZ_ASYSTENTA": "h"}, "staging"
    ) == (
        "a@b.pl",
        "h",
    )
    plik = tmp_path / "konto.env"
    plik.write_text("DANACO_NEXUS_1_SMOKE_LOGIN='x@y.pl'\nDANACO_NEXUS_1_SMOKE_PASSWORD=\"sekret\"\n", encoding="utf-8")
    assert sc.konto_bez_asystenta({"E2E_PLIK_KONTA_BEZ_ASYSTENTA": str(plik)}, "staging") == (
        "x@y.pl",
        "sekret",
    )
    assert (
        sc.konto_bez_asystenta({"E2E_PLIK_KONTA_BEZ_ASYSTENTA": str(tmp_path / "nie-ma")}, "staging") is None
    )


def test_linki_prawne_z_odsylaczy_strony() -> None:
    strona = {
        "url": "https://nexus.danaco-nexus.pl/",
        "linki": [
            {"tekst": "Regulamin", "href": "https://danaco-nexus.pl/terms"},
            {"tekst": "Cennik", "href": "https://nexus.danaco-nexus.pl/cennik"},
            {"tekst": "Polityka prywatności", "href": "https://danaco-nexus.pl/privacy"},
            {"tekst": "Prywatność", "href": "#prywatnosc"},
        ],
    }
    assert sc.linki_prawne(strona) == [
        "https://danaco-nexus.pl/privacy",
        "https://danaco-nexus.pl/terms",
    ]
    tabela = {
        ("GET", f"https://test.danaco-nexus.pl{sciezka}"): Odp(200)
        for sciezka in ("/regulamin", "/prywatnosc")
    }
    wynik = sc.Rezultat("linki-prawne")
    sc.sprawdz_linki_prawne(kontekst(Mock(tabela)), wynik, "strona Nexusa", strona, 2)
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]

    strona["linki"].append({"tekst": "Regulamin", "href": "https://nexus.danaco-nexus.pl/portal/regulamin"})
    wynik = sc.Rezultat("linki-prawne")
    sc.sprawdz_linki_prawne(kontekst(Mock(tabela)), wynik, "strona Nexusa", strona, 2)
    assert wynik.stan == "BŁĄD"


def test_parametry_wiersza_polecen() -> None:
    assert e2e.parametry(["staging"]) == ("staging", (), False)
    assert e2e.parametry(["--oczekujace", "production", "--tylko", "cennik,tabela-domen"]) == (
        "production",
        ("cennik", "tabela-domen"),
        True,
    )
    assert e2e.parametry(["--tylko"]) is None and e2e.parametry(["--oczekujace"]) is None


def test_raport_liczy_oczekujace_osobno() -> None:
    tekst, kod = e2e.raport(
        "staging",
        [
            e2e.Wynik("nexus", kroki=[(True, "sesja")]),
            e2e.Wynik("cennik", stan="OCZEKUJE", powod="czeka na wydanie katalogu planów"),
        ],
    )
    assert kod == 0 and "OCZEKUJE   cennik — czeka na wydanie katalogu planów" in tekst
    assert tekst.splitlines()[-1] == "WYNIK: OK — zielone 1, błędy 0, pominięte 0, oczekujące na wydanie 1"


SEKRET_TESTOWY = "whsec_" + "t" * 40


class MockPlatnosci:
    """Home stagingu i Nexus w pamięci: webhook z weryfikacją podpisu, plan, tokeny, usuwanie konta."""

    def __init__(
        self,
        home: str,
        nexus: str,
        *,
        sekret: str = SEKRET_TESTOWY,
        zepsuty_webhook: bool = False,
        plan_w_tokenie: bool = False,
    ):
        self.home, self.nexus, self.sekret = home, nexus, sekret
        self.zepsuty_webhook = zepsuty_webhook
        self.plan_w_tokenie = plan_w_tokenie
        self.plan = "free"
        self.konto_istnieje = False
        self.zdarzenia: list[dict] = []
        self.widziane: set[str] = set()
        self.zadania: list[tuple[str, str]] = []
        self.stan_oauth = ""
        self.zalogowano = False
        self.rejestracje: list[dict] = []

    @staticmethod
    def _jwt(roszczenia: dict) -> str:
        czesc = base64.urlsafe_b64encode(json.dumps(roszczenia).encode()).rstrip(b"=").decode()
        return f"e30.{czesc}.x"

    def _pola_planu(self) -> dict:
        asystent = self.plan != "free"
        return {
            "dostep": True,
            "plan": self.plan,
            "nexus_uslugi": ["agent"] if asystent else [],
            "nexus_krotnosc_agenta": 1 if asystent else 0,
            "nexus_active": asystent,
        }

    def _webhook(self, dane: bytes, naglowki: dict) -> Odp:
        podpis = naglowki.get("stripe-signature", "")
        znacznik, _, reszta = podpis.partition(",v1=")
        oczekiwany = hmac.new(
            self.sekret.encode(), f"{znacznik[2:]}.".encode() + dane, hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(reszta, oczekiwany):
            return Odp(400)
        zdarzenie = json.loads(dane)
        if zdarzenie["id"] in self.widziane:
            return Odp(200, tresc=b'{"otrzymano": true, "duplikat": true}')
        self.widziane.add(zdarzenie["id"])
        self.zdarzenia.append(zdarzenie)
        if self.zepsuty_webhook:
            return Odp(200, tresc=b'{"otrzymano": true, "obsluzone": false}')
        # Home rozpoznaje plan po kluczu wyszukiwania ceny pozycji subskrypcji.
        cena = zdarzenie["data"]["object"]["items"]["data"][0]["price"]["lookup_key"]
        plany = {klucz: plan for plan, klucz in sc.KLUCZE_CEN_PLANOW.items()}
        self.plan = plany.get(cena, "free") if zdarzenie["type"].endswith("created") else "free"
        return Odp(200, tresc=b'{"otrzymano": true, "obsluzone": true}')

    def zadanie(
        self, metoda: str, adres: str, *, naglowki=None, json_=None, formularz=None, dane=None
    ) -> Odp:
        sciezka = adres.split("?")[0]
        self.zadania.append((metoda, sciezka))
        naglowki = {k.lower(): v for k, v in (naglowki or {}).items()}
        home, nexus = self.home, self.nexus
        if (metoda, sciezka) == ("POST", f"{home}/api/konto/rejestracja"):
            if not (json_ or {}).get("zgoda"):
                return Odp(422)
            self.rejestracje.append(dict(json_ or {}))
            self.konto_istnieje = True
            return Odp(201, tresc=json.dumps({"id": "7d3b0f6e-2f9b-4b53-8a53-3f5f6c1a9a10"}).encode())
        if (metoda, sciezka) == ("GET", f"{home}/oauth/authorize"):
            stan = adres.split("state=")[1].split("&")[0]
            return Odp(302, {"Location": f"{home}/oauth/nexus-one/callback?code=k&state={stan}"})
        if (metoda, sciezka) == ("POST", f"{home}/oauth/token"):
            roszczenia = {"sub": "7d3b0f6e", "email": "e2e@test.invalid", "name": "E2E"}
            if self.plan_w_tokenie:
                roszczenia["nexus_plan"] = self.plan
            id_token = self._jwt(roszczenia)
            return Odp(200, tresc=json.dumps({"access_token": "a", "id_token": id_token}).encode())
        if (metoda, sciezka) == ("GET", f"{home}/api/dostep/ja"):
            if naglowki.get("authorization") != "Bearer a":
                return Odp(401)
            return Odp(200, tresc=json.dumps(self._pola_planu()).encode())
        if (metoda, sciezka) == ("POST", f"{home}/api/konto/platnosci/webhook"):
            if self.zepsuty_webhook and not dane:
                return Odp(400)
            return self._webhook(dane or b"", naglowki)
        if (metoda, sciezka) == ("POST", f"{home}/api/konto/logowanie"):
            self.zalogowano = True
            return Odp(200)
        if (metoda, sciezka) == ("GET", f"{home}/chmura/"):
            return Odp(302, {"Location": f"{home}/chmura/apps/files/"}) if self.zalogowano else Odp(401)
        if (metoda, sciezka) == ("GET", f"{home}/chmura/status.php"):
            return Odp(200, tresc=b'{"installed": true}')
        if (metoda, sciezka) == ("GET", f"{nexus}/api/auth/home/zaloguj"):
            return Odp(200)
        if (metoda, sciezka) == ("GET", f"{nexus}/api/auth/me"):
            return Odp(200)
        if (metoda, sciezka) == ("GET", f"{nexus}/api/conversations"):
            return Odp(200 if self.plan != "free" else 402)
        if (metoda, sciezka) == ("POST", f"{nexus}/api/auth/logout"):
            return Odp(200)
        if (metoda, sciezka) == ("DELETE", f"{home}/api/konto"):
            if self.plan != "free" or json_ != {"password": json_["password"], "potwierdzenie": "USUWAM"}:
                return Odp(409)
            self.konto_istnieje = False
            return Odp(200)
        return Odp(404)


def kontekst_platnosci(tmp_path: Path, mock: MockPlatnosci, nazwa: str = "staging") -> object:
    plik = tmp_path / "stripe-webhook-sekret"
    plik.write_text(SEKRET_TESTOWY + "\n", encoding="utf-8")
    return kontekst(mock, nazwa, plik_sekretu_webhooka=str(plik))


def nowy_mock_platnosci(**opcje: object) -> MockPlatnosci:
    return MockPlatnosci("https://test.danaco-nexus.pl", "https://test-app.danaco-nexus.pl", **opcje)


def test_platnosc_nadaje_plan_premium_i_sprzata_konto(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci()
    wynik = sc.scenariusz_platnosc(kontekst_platnosci(tmp_path, mock))
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]
    assert [z["type"] for z in mock.zdarzenia] == [
        "customer.subscription.created",
        "customer.subscription.deleted",
    ]
    cena = mock.zdarzenia[0]["data"]["object"]["items"]["data"][0]["price"]["lookup_key"]
    assert cena == "nexus_premium_month"
    assert mock.plan == "free" and not mock.konto_istnieje
    kolejnosc = [z for z in mock.zadania if z[0] == "DELETE" or z[1].endswith("/webhook")]
    assert kolejnosc[-1][0] == "DELETE"
    opisy = " ".join(opis for _, opis in wynik.kroki)
    assert "SEKRET" not in opisy and SEKRET_TESTOWY not in opisy


def test_platnosc_odrzuca_plan_w_id_token(tmp_path: Path) -> None:
    """D3: id_token niesie tylko tożsamość; pole planu w tokenie to błąd scenariusza."""
    mock = nowy_mock_platnosci(plan_w_tokenie=True)
    wynik = sc.scenariusz_platnosc(kontekst_platnosci(tmp_path, mock))
    nieudane = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD"
    assert nieudane and all("id_token tylko z tożsamością" in opis for opis in nieudane)


def test_platnosc_pomijana_na_produkcji_z_powodem(tmp_path: Path) -> None:
    mock = MockPlatnosci("https://danaco-nexus.pl", "https://app.danaco-nexus.pl")
    wynik = sc.scenariusz_platnosc(kontekst_platnosci(tmp_path, mock, "production"))
    assert wynik.stan == "POMINIĘTY" and "produkcji" in wynik.powod
    assert mock.zadania == []


def test_platnosc_bez_pliku_sekretu_konczy_sie_bledem_bez_zadan(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci()
    ctx = kontekst(mock, plik_sekretu_webhooka=str(tmp_path / "brak"))
    wynik = sc.scenariusz_platnosc(ctx)
    assert wynik.stan == "BŁĄD" and "sekretu webhooka" in wynik.kroki[0][1]
    assert mock.zadania == []


def test_platnosc_odrzucona_przez_webhook_psuje_wynik_i_mimo_to_sprzata(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci(zepsuty_webhook=True)
    wynik = sc.scenariusz_platnosc(kontekst_platnosci(tmp_path, mock))
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD" and any("customer.subscription.created" in o for o in zle)
    assert not mock.konto_istnieje


def test_platnosc_z_innym_sekretem_jest_odrzucona(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci(sekret="whsec_" + "x" * 40)
    wynik = sc.scenariusz_platnosc(kontekst_platnosci(tmp_path, mock))
    assert wynik.stan == "BŁĄD" and mock.zdarzenia == []


def test_podpis_zdarzenia_zgodny_ze_schematem_stripe() -> None:
    ladunek = b'{"id":"evt_1"}'
    naglowek = sc.podpisz_zdarzenie(ladunek, SEKRET_TESTOWY, 1_700_000_000)
    oczekiwany = hmac.new(SEKRET_TESTOWY.encode(), b"1700000000." + ladunek, hashlib.sha256).hexdigest()
    assert naglowek == f"t=1700000000,v1={oczekiwany}"


def test_platnosc_z_domena_kont_rejestruje_konto_przez_nazwe(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci()
    plik = tmp_path / "stripe-webhook-sekret"
    plik.write_text(SEKRET_TESTOWY, encoding="utf-8")
    wynik = sc.scenariusz_platnosc(
        kontekst(mock, plik_sekretu_webhooka=str(plik), domena_kont="nexus.mail.pl")
    )
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]
    rejestracja = mock.rejestracje[0]
    assert "email" not in rejestracja and rejestracja["nazwa"].startswith("e2e-platnosc-")


def test_dane_rejestracji_z_domena_kont_i_bez_niej() -> None:
    bez = kontekst(Mock({}))
    tresc, adres = sc.dane_rejestracji(bez, "e2e-x", "abc", "h", "Test")
    assert adres == "e2e-x-abc@test.invalid" and tresc["email"] == adres and tresc["zgoda"] is True
    z = kontekst(Mock({}), domena_kont="nexus.mail.pl")
    tresc, adres = sc.dane_rejestracji(z, "e2e-x", "abc", "h", "Test")
    assert adres == "e2e-x-abc@nexus.mail.pl" and tresc["nazwa"] == "e2e-x-abc" and "email" not in tresc


def test_e2e_przekazuje_domene_kont_do_scenariuszy(monkeypatch) -> None:
    konteksty: list[object] = []
    monkeypatch.setattr(e2e.scenariusze, "uruchom", lambda k, **_: konteksty.append(k) or [])
    konto = e2e.Konto("e2e@test.invalid", "h", "", "")
    e2e.sprawdz_scenariusze(e2e.ETAPY["staging"], konto, {"E2E_DOMENA_KONT": " @Nexus.Mail.PL "})
    assert konteksty[0].domena_kont == "nexus.mail.pl"


def test_chmura_sso_plan_z_dostepu_wejscie_bez_hasla_i_sprzatanie(tmp_path: Path) -> None:
    mock = nowy_mock_platnosci()
    wynik = sc.scenariusz_chmura_sso(kontekst_platnosci(tmp_path, mock))
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]
    opisy = [opis for _, opis in wynik.kroki]
    assert any("/api/dostep/ja?aplikacja=nexus " in o and "plan professional" in o for o in opisy)
    assert any("bez sesji chmura nie wpuszcza — HTTP 401" in o for o in opisy)
    assert [z["type"] for z in mock.zdarzenia][-1] == "customer.subscription.deleted"
    # Plan z synchronizacją plików (Professional): Personal Premium nie dostaje konta chmury (T3).
    ceny = [z["data"]["object"]["items"]["data"][0]["price"]["lookup_key"] for z in mock.zdarzenia]
    assert ceny == ["nexus_professional_month"] * 2
    assert not mock.konto_istnieje


def test_plan_aplikacji_z_dostepu_przy_koncie() -> None:
    adres = "https://test.danaco-nexus.pl/api/dostep/ja?aplikacja=nexus-mail"
    ok = Mock({("GET", adres): Odp(200, tresc=b'{"dostep": true, "plan": "premium"}')})
    wynik = sc.Rezultat("x")
    assert sc.sprawdz_plan_aplikacji(kontekst(ok), ok, wynik, "t", "nexus-mail", "premium")
    assert ok.zadania[0][2] == {"authorization": "Bearer t"}
    bez = Mock({("GET", adres): Odp(200, tresc=b'{"dostep": false, "plan": "free"}')})
    assert not sc.sprawdz_plan_aplikacji(kontekst(bez), bez, sc.Rezultat("x"), "t", "nexus-mail", "premium")


def test_adresy_etapow_dla_scenariuszy_integracji() -> None:
    assert sc.uslugi_nexus_one(kontekst(Mock({}))) == "https://test.danaco-nexus.pl/nexus-one2"
    assert sc.uslugi_nexus_one(kontekst(Mock({}), "production")) == "https://api.danaco-nexus.pl/nexus-one2"
    assert sc.adres_poczty(kontekst(Mock({}))) == "https://test-poczta.danaco-nexus.pl"
    assert sc.adres_poczty(kontekst(Mock({}), "production")) == "https://poczta.danaco-nexus.pl"


def test_scenariusze_integracji_sa_pomijane_na_produkcji_bez_zadan() -> None:
    for scenariusz in (sc.scenariusz_usuniecie_konta, sc.scenariusz_chmura_sso, sc.scenariusz_poczta):
        mock = Mock({})
        wynik = scenariusz(kontekst(mock, "production"))
        assert wynik.stan == "POMINIĘTY" and "produkcji" in wynik.powod, scenariusz.__name__
        assert mock.zadania == []


def test_usuniecie_konta_konczy_sie_bledem_gdy_nie_da_sie_zalozyc_konta() -> None:
    mock = Mock({})
    wynik = sc.scenariusz_usuniecie_konta(kontekst(mock))
    assert wynik.stan == "BŁĄD"
    assert [z[0] for z in mock.zadania] == ["POST"]


def test_chmura_i_poczta_bez_pliku_sekretu_sa_bledem_bez_zadan(tmp_path: Path) -> None:
    for scenariusz in (sc.scenariusz_chmura_sso, sc.scenariusz_poczta):
        mock = Mock({})
        wynik = scenariusz(kontekst(mock, plik_sekretu_webhooka=str(tmp_path / "brak")))
        assert wynik.stan == "BŁĄD" and "sekretu webhooka" in wynik.kroki[0][1], scenariusz.__name__
        assert mock.zadania == []


def test_skrzynka_konta_z_rejestracji_w_domenie_kont() -> None:
    ctx = kontekst(Mock({}), domena_kont="nexus.mail.pl")
    wynik = sc.Rezultat("nexus-mail")
    assert sc.skrzynka_konta(ctx, wynik, "e2e-poczta-1@nexus.mail.pl") == "e2e-poczta-1@nexus.mail.pl"
    assert wynik.stan == "OK"
    bez_domeny = sc.Rezultat("nexus-mail")
    assert sc.skrzynka_konta(kontekst(Mock({})), bez_domeny, "x@test.invalid") == ""
    assert bez_domeny.stan == "BŁĄD"


def test_poczta_zaklada_konto_w_domenie_skrzynek_bez_samoobslugi(tmp_path: Path) -> None:
    """Skrzynkę zakłada Home przy rejestracji (ADR-0100); POST /v1/me/mailboxes nie istnieje (ADR-0104)."""
    mock = nowy_mock_platnosci()
    sc.scenariusz_poczta(kontekst_platnosci(tmp_path, mock))
    rejestracja = mock.rejestracje[0]
    assert "email" not in rejestracja and rejestracja["nazwa"].startswith("e2e-poczta-")
    assert not [z for z in mock.zadania if z[1].endswith("/v1/me/mailboxes")]
    assert not mock.konto_istnieje


def test_czekaj_na_ponawia_do_limitu_i_traktuje_blad_sieci_jako_jeszcze_nie() -> None:
    czas = [0.0]
    ctx = kontekst(Mock({}), zegar=lambda: czas[0], spij=lambda s: czas.__setitem__(0, czas[0] + s))
    proby = iter([OSError("siec"), False, True])

    def warunek() -> bool:
        wynik = next(proby)
        if isinstance(wynik, OSError):
            raise wynik
        return wynik

    assert sc.czekaj_na(ctx, warunek) is True and czas[0] == 2 * sc.KROK_OCZEKIWANIA_S
    assert sc.czekaj_na(ctx, lambda: False, limit_s=12) is False


def test_odpowiedz_metody_jmap_wybiera_wynik_po_identyfikatorze() -> None:
    odpowiedzi = [["Mailbox/get", {"list": [1]}, "a"], ["Identity/get", {"list": [2]}, "b"]]
    assert sc.odpowiedz_metody(odpowiedzi, "b") == {"list": [2]}
    assert sc.odpowiedz_metody(odpowiedzi, "c") == {}


def test_scenariusz_platnosci_jest_w_rejestrze_i_czeka_na_wydanie() -> None:
    wpis = next(s for s in sc.SCENARIUSZE if s.nazwa == "platnosc-plan")
    assert wpis.oczekuje.startswith("czeka na wydanie")
    assert sc.plik_sekretu_webhooka({}, "staging").endswith(
        "danaco-nexus-1.0/nexus-home/staging/secrets/stripe-webhook-secret"
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
