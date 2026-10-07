"""Scenariusze platformy (scenariusze_platformy.py) na atrapie klienta HTTP, bez sieci i przeglądarki."""

from __future__ import annotations

import importlib.util
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

SKRYPT = Path(__file__).resolve().parents[1] / "e2e_platformy.py"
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


class Atrapa:
    """Klient HTTP: odpowiedzi z tabeli (metoda, adres bez zapytania) → Odp; reszta 404."""

    def __init__(self, tabela: dict[tuple, Odp]) -> None:
        self.tabela = tabela
        self.zadania: list[tuple[str, str, dict]] = []

    def zadanie(self, metoda: str, adres: str, *, naglowki=None, json_=None, **_: object) -> Odp:
        self.zadania.append((metoda, adres, dict(naglowki or {})))
        if naglowki and naglowki.get("authorization") and (metoda, adres, "haslo") in self.tabela:
            return self.tabela[(metoda, adres, "haslo")]
        return self.tabela.get((metoda, adres), Odp(404))


def kontekst(klient: Atrapa, nazwa: str = "przedsionek", **dodatki: object) -> object:
    produkcja = nazwa == "produkcja"
    return sc.Kontekst(
        nazwa_etapu=nazwa,
        home="https://danaco-nexus.pl" if produkcja else "https://test.danaco-nexus.pl",
        nexus="https://app.danaco-nexus.pl" if produkcja else "https://test-app.danaco-nexus.pl",
        strona_nexus="https://nexus.danaco-nexus.pl" if produkcja else "https://test-nexus.danaco-nexus.pl",
        srodowisko={},
        nowy_klient=lambda: klient,
        naglowki_bramy={} if produkcja else {"authorization": "Basic x"},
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


def test_oczekujace_domyslnie_nie_uruchamiaja_sie_i_maja_powod() -> None:
    wywolania: list[str] = []

    def ok(_: object) -> object:
        wywolania.append("ok")
        return sc.Rezultat("a", kroki=[(True, "krok")])

    rejestr = (
        sc.Scenariusz("a", ok, "opis"),
        sc.Scenariusz("b", ok, "opis", oczekuje="czeka na wydanie B"),
    )
    wyniki = sc.uruchom(kontekst(Atrapa({})), rejestr=rejestr)
    assert [(w.nazwa, w.stan) for w in wyniki] == [("a", "OK"), ("b", "OCZEKUJE")]
    assert wyniki[1].powod == "czeka na wydanie B" and wywolania == ["ok"]
    sc.uruchom(kontekst(Atrapa({})), rejestr=rejestr, oczekujace=True)
    assert wywolania == ["ok", "ok", "ok"]
    assert [w.nazwa for w in sc.uruchom(kontekst(Atrapa({})), rejestr=rejestr, wybrane=("b",))] == ["b"]


def test_kazdy_scenariusz_zalezny_od_wydania_ma_czytelny_powod() -> None:
    nazwy = {s.nazwa: s for s in sc.SCENARIUSZE}
    assert set(nazwy) == {
        "zaloz-konto-z-nexusa",
        "cennik",
        "konto-bez-asystenta",
        "wyprobuj-zamkniete",
        "linki-prawne",
        "tabela-domen",
    }
    assert nazwy["tabela-domen"].oczekuje == ""
    for nazwa, scenariusz in nazwy.items():
        if nazwa != "tabela-domen":
            assert scenariusz.oczekuje.startswith("czeka na wydanie"), nazwa


def tabela_zgodna() -> dict[tuple, Odp]:
    tabela: dict[tuple, Odp] = {}
    for w in sc.tabela_domen():
        adres = f"https://{w.host}{w.sciezka}"
        naglowki = {"Location": w.cel} if w.cel else {}
        if w.naglowek[0]:
            naglowki[w.naglowek[0]] = w.naglowek[1]
        klucz = ("GET", adres, "haslo") if w.haslo_bramy else ("GET", adres)
        tabela[klucz] = Odp(w.statusy[0], naglowki)
    return tabela


def test_tabela_domen_zgodna_przechodzi_a_odchylenie_psuje() -> None:
    klient = Atrapa(tabela_zgodna())
    wynik = sc.scenariusz_domeny(kontekst(klient))
    assert wynik.stan == "OK" and len(wynik.kroki) == len(sc.tabela_domen())
    hasla = [z for z in klient.zadania if z[2].get("authorization")]
    assert hasla and all("test" in z[1] for z in hasla)

    tabela = tabela_zgodna()
    tabela[("GET", "https://one.danaco-nexus.pl/")] = Odp(302, {"Location": "https://inny.example/"})
    tabela[("GET", "https://app.danaco-nexus.pl/portal/blog")] = Odp(200)
    wynik = sc.scenariusz_domeny(kontekst(Atrapa(tabela)))
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD" and any("one.danaco-nexus.pl" in o for o in zle)
    assert any("app.danaco-nexus.pl" in o and "noindex" in o for o in zle)


def test_tabela_domen_na_produkcji_bez_hasla_pomija_wiersze_z_haslem() -> None:
    wynik = sc.scenariusz_domeny(kontekst(Atrapa(tabela_zgodna()), "produkcja"))
    pominiete = [w for w in sc.tabela_domen() if w.haslo_bramy]
    assert wynik.stan == "OK" and len(wynik.kroki) == len(sc.tabela_domen()) - len(pominiete)


def test_wyprobuj_zamkniete() -> None:
    app, nexus = "https://test-app.danaco-nexus.pl", "https://test-nexus.danaco-nexus.pl"
    dobra = {
        ("GET", f"{app}/wyprobuj"): Odp(302, {"Location": "https://test.danaco-nexus.pl/zaloguj"}),
        ("GET", f"{app}/api/demo"): Odp(404),
        ("GET", f"{app}/api/demo/session"): Odp(404),
        ("GET", f"{app}/api/auth/me"): Odp(401),
        ("GET", f"{nexus}/wyprobuj"): Odp(404),
    }
    assert sc.scenariusz_wyprobuj(kontekst(Atrapa(dobra))).stan == "OK"
    otwarta = {**dobra, ("GET", f"{app}/wyprobuj"): Odp(200, {"Set-Cookie": "nexus_session=abc"})}
    wynik = sc.scenariusz_wyprobuj(kontekst(Atrapa(otwarta)))
    zle = [opis for ok, opis in wynik.kroki if not ok]
    assert wynik.stan == "BŁĄD" and any("/wyprobuj — HTTP 200" in o for o in zle)
    assert any("nie ustawia sesji" in o for o in zle)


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
                        "plany": "https://danaco-nexus.pl/konto/plany",
                    }
                }
            ).encode(),
        ),
        ("POST", f"{app}/api/auth/logout"): Odp(200),
        ("POST", f"{home}/api/konto/wylogowanie"): Odp(200),
    }
    import uuid

    tabela[("GET", f"{app}/api/runs/{uuid.UUID(int=0)}")] = Odp(402)
    klient = Atrapa(tabela)
    wynik = sc.scenariusz_bez_asystenta(kontekst(klient, konto_bez_asystenta=("a@example.com", "x")))
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]
    assert klient.zadania[-1][:2] == ("POST", f"{home}/api/konto/wylogowanie")

    tabela[("GET", f"{app}/api/conversations")] = Odp(200)
    wynik = sc.scenariusz_bez_asystenta(kontekst(Atrapa(tabela), konto_bez_asystenta=("a@example.com", "x")))
    assert wynik.stan == "BŁĄD"
    wynik = sc.scenariusz_bez_asystenta(kontekst(Atrapa(tabela)))
    assert wynik.stan == "BŁĄD" and "brak konta testowego" in wynik.kroki[0][1]


def test_konto_bez_asystenta_ze_zmiennych_i_pliku(tmp_path: Path) -> None:
    assert sc.konto_bez_asystenta(
        {"E2E_EMAIL_BEZ_ASYSTENTA": "a@b.pl", "E2E_HASLO_BEZ_ASYSTENTA": "h"}, "przedsionek"
    ) == (
        "a@b.pl",
        "h",
    )
    plik = tmp_path / "konto.env"
    plik.write_text("NEXUS_DYM_LOGIN='x@y.pl'\nNEXUS_DYM_HASLO=\"sekret\"\n", encoding="utf-8")
    assert sc.konto_bez_asystenta({"E2E_PLIK_KONTA_BEZ_ASYSTENTA": str(plik)}, "przedsionek") == (
        "x@y.pl",
        "sekret",
    )
    assert (
        sc.konto_bez_asystenta({"E2E_PLIK_KONTA_BEZ_ASYSTENTA": str(tmp_path / "nie-ma")}, "przedsionek")
        is None
    )


def test_linki_prawne_z_odsylaczy_strony() -> None:
    strona = {
        "url": "https://nexus.danaco-nexus.pl/",
        "linki": [
            {"tekst": "Regulamin", "href": "https://danaco-nexus.pl/regulamin"},
            {"tekst": "Cennik", "href": "https://nexus.danaco-nexus.pl/cennik"},
            {"tekst": "Polityka prywatności", "href": "https://danaco-nexus.pl/prywatnosc"},
        ],
    }
    assert sc.linki_prawne(strona) == [
        "https://danaco-nexus.pl/prywatnosc",
        "https://danaco-nexus.pl/regulamin",
    ]
    tabela = {
        ("GET", f"https://test.danaco-nexus.pl{sciezka}"): Odp(200)
        for sciezka in ("/regulamin", "/prywatnosc")
    }
    wynik = sc.Rezultat("linki-prawne")
    sc.sprawdz_linki_prawne(kontekst(Atrapa(tabela)), wynik, "strona Nexusa", strona, 2)
    assert wynik.stan == "OK", [k for k in wynik.kroki if not k[0]]

    strona["linki"].append({"tekst": "Regulamin", "href": "https://nexus.danaco-nexus.pl/portal/regulamin"})
    wynik = sc.Rezultat("linki-prawne")
    sc.sprawdz_linki_prawne(kontekst(Atrapa(tabela)), wynik, "strona Nexusa", strona, 2)
    assert wynik.stan == "BŁĄD"


def test_parametry_wiersza_polecen() -> None:
    assert e2e.parametry(["przedsionek"]) == ("przedsionek", (), False)
    assert e2e.parametry(["--oczekujace", "produkcja", "--tylko", "cennik,tabela-domen"]) == (
        "produkcja",
        ("cennik", "tabela-domen"),
        True,
    )
    assert e2e.parametry(["--tylko"]) is None and e2e.parametry(["--oczekujace"]) is None


def test_raport_liczy_oczekujace_osobno() -> None:
    tekst, kod = e2e.raport(
        "przedsionek",
        [
            e2e.Wynik("nexus", kroki=[(True, "sesja")]),
            e2e.Wynik("cennik", stan="OCZEKUJE", powod="czeka na wydanie katalogu planów"),
        ],
    )
    assert kod == 0 and "OCZEKUJE   cennik — czeka na wydanie katalogu planów" in tekst
    assert tekst.splitlines()[-1] == "WYNIK: OK — zielone 1, błędy 0, pominięte 0, oczekujące na wydanie 1"
