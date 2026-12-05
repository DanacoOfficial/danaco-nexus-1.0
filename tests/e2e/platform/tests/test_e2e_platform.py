# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/platform/tests/test_e2e_platform.py
# Responsibility:   Implements test_e2e_platform.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logika testów E2E platformy (e2e_platform.py) na mocku Home, Nexus One Account i Sync.

Mock to serwer HTTP na 127.0.0.1 z losowym portem: sprawdza to, co sprawdzają prawdziwe usługi
(hasło stagingu, ciasteczko sesji Home, PKCE, nagłówek CSRF, token Bearer) i zapisuje każde żądanie,
żeby test widział także sprzątanie sesji. Żywe etapy testuje `deploy/server-release/e2e.sh`.
"""

from __future__ import annotations

import base64
import hashlib
import importlib.util
import json
import sys
import threading
import urllib.parse
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "e2e_platform.py"
_spec = importlib.util.spec_from_file_location("e2e_platformy", SKRYPT)
assert _spec is not None and _spec.loader is not None
e2e = importlib.util.module_from_spec(_spec)
sys.modules["e2e_platformy"] = e2e
_spec.loader.exec_module(e2e)

EMAIL = "konto.testowe@example.com"
HASLO = "haslo-testowe-123"
BASIC = ("staging", "haslo-stagingu")


def _jwt(dane: dict) -> str:
    czesc = base64.urlsafe_b64encode(json.dumps(dane).encode()).rstrip(b"=").decode()
    return f"eyJhbGciOiJub25lIn0.{czesc}.podpis"


class Mock:
    """Stan mocka: żądania, wydane kody i tokeny, zachowania do zepsucia w teście."""

    def __init__(self) -> None:
        self.zadania: list[tuple[str, str]] = []
        self.kody: dict[str, str] = {}
        self.uniewaznione: list[str] = []
        self.status_wymiany = 200
        self.sync_bez_tokenu = 401
        self.email_tokenu = EMAIL


def _handler(mock: Mock) -> type[BaseHTTPRequestHandler]:
    class Obsluga(BaseHTTPRequestHandler):
        def log_message(self, *args: object) -> None:
            return

        def _odpowiedz(self, status: int, dane: dict | None = None, naglowki: dict | None = None) -> None:
            tresc = json.dumps(dane or {}).encode()
            self.send_response(status)
            for nazwa, wartosc in (naglowki or {}).items():
                self.send_header(nazwa, wartosc)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(tresc)))
            self.end_headers()
            self.wfile.write(tresc)

        def _tresc(self) -> bytes:
            return self.rfile.read(int(self.headers.get("content-length") or 0))

        def _formularz(self) -> dict[str, str]:
            return {k: v[0] for k, v in urllib.parse.parse_qs(self._tresc().decode()).items()}

        def do_GET(self) -> None:
            adres = urllib.parse.urlsplit(self.path)
            mock.zadania.append(("GET", adres.path))
            if adres.path == "/oauth/authorize":
                if "sesja=home" not in (self.headers.get("cookie") or ""):
                    self._odpowiedz(302, naglowki={"location": "/zaloguj"})
                    return
                p = {k: v[0] for k, v in urllib.parse.parse_qs(adres.query).items()}
                kod = "kod-" + p["state"]
                mock.kody[kod] = p["code_challenge"]
                cel = p["redirect_uri"] + "?" + urllib.parse.urlencode({"code": kod, "state": p["state"]})
                self._odpowiedz(302, naglowki={"location": cel})
            elif adres.path == "/nexus-one2/konto/oauth2/v1/userinfo":
                ok = self.headers.get("authorization") == "Bearer profil"
                self._odpowiedz(200 if ok else 401, {"email": EMAIL} if ok else {})
            else:
                self._odpowiedz(404)

        def do_POST(self) -> None:
            adres = urllib.parse.urlsplit(self.path)
            mock.zadania.append(("POST", adres.path))
            basic = "Basic " + base64.b64encode(":".join(BASIC).encode()).decode()
            if adres.path == "/api/konto/logowanie":
                dane = json.loads(self._tresc())
                if self.headers.get("authorization") != basic:
                    self._odpowiedz(401)
                elif self.headers.get("x-nexus-request") != "1":
                    self._odpowiedz(403)
                elif dane == {"email": EMAIL, "password": HASLO}:
                    self._odpowiedz(200, {"email": EMAIL}, {"set-cookie": "sesja=home; Path=/"})
                else:
                    self._odpowiedz(401)
            elif adres.path == "/api/konto/wylogowanie":
                self._odpowiedz(200 if self.headers.get("x-nexus-request") == "1" else 403, {"ok": True})
            elif adres.path == "/oauth/token":
                f = self._formularz()
                wyzwanie = mock.kody.pop(f.get("code", ""), None)
                skrot = hashlib.sha256(f.get("code_verifier", "").encode()).digest()
                if wyzwanie != base64.urlsafe_b64encode(skrot).rstrip(b"=").decode():
                    self._odpowiedz(400, {"error": "invalid_grant"})
                    return
                self._odpowiedz(
                    200,
                    {
                        "access_token": "dostep-home",
                        "refresh_token": "odswiezanie-home",
                        "id_token": _jwt({"email": mock.email_tokenu}),
                    },
                )
            elif adres.path in ("/oauth/revoke", "/nexus-one2/konto/oauth2/revoke"):
                mock.uniewaznione.append(self._formularz()["token"])
                self._odpowiedz(200)
            elif adres.path == "/nexus-one2/konto/oauth2/v4/token":
                f = self._formularz()
                if f["grant_type"] == e2e.WYMIANA_TOKENU:
                    ok = f["subject_token"] == "dostep-home"
                    self._odpowiedz(mock.status_wymiany, {"refresh_token": "odswiezanie-n1"} if ok else {})
                elif f.get("scope") == e2e.ZAKRES_SYNC:
                    self._odpowiedz(200, {"access_token": "sync"})
                elif f.get("scope") == e2e.ZAKRES_PROFILU:
                    self._odpowiedz(200, {"access_token": "profil"})
                else:
                    self._odpowiedz(400)
            elif adres.path == "/nexus-one2/sync/chrome-sync/command/":
                self._tresc()
                token = self.headers.get("authorization")
                if token is None:
                    self._odpowiedz(mock.sync_bez_tokenu)
                else:
                    self._odpowiedz(422 if token == "Bearer sync" else 401)
            else:
                self._odpowiedz(404)

    return Obsluga


@pytest.fixture
def mock() -> Iterator[tuple[Mock, object]]:
    stan = Mock()
    serwer = ThreadingHTTPServer(("127.0.0.1", 0), _handler(stan))
    watek = threading.Thread(target=serwer.serve_forever, daemon=True)
    watek.start()
    adres = f"http://127.0.0.1:{serwer.server_address[1]}"
    etap = e2e.Etap(home=adres, nexus=adres, uslugi_nexus_one=f"{adres}/nexus-one2", haslo_stagingu=True)
    yield stan, etap
    serwer.shutdown()
    serwer.server_close()


def _konto(haslo: str = HASLO) -> object:
    return e2e.Konto(email=EMAIL, haslo=haslo, basic_uzytkownik=BASIC[0], basic_haslo=BASIC[1])


def test_nexus_one_cala_droga_i_sprzatanie(mock: tuple[Mock, object]) -> None:
    stan, etap = mock
    wynik = e2e.sprawdz_nexus_one(etap, _konto())
    assert wynik.stan == "OK", wynik.kroki
    opisy = [opis for _, opis in wynik.kroki]
    assert "serwer Sync: bez tokenu HTTP 401, z tokenem Sync HTTP 422" in opisy
    assert "konto przeglądarki (userinfo) — HTTP 200" in opisy
    # Sprzątanie w odwrotnej kolejności: sesja Nexus One Account, tokeny Home, sesja Home.
    assert stan.uniewaznione == ["odswiezanie-n1", "odswiezanie-home"]
    assert stan.zadania[-3:] == [
        ("POST", "/nexus-one2/konto/oauth2/revoke"),
        ("POST", "/oauth/revoke"),
        ("POST", "/api/konto/wylogowanie"),
    ]
    assert opisy[-3:] == [
        "unieważnienie sesji Nexus One Account — HTTP 200",
        "unieważnienie tokenów Home — HTTP 200",
        "wylogowanie z Nexus Home — HTTP 200",
    ]


def test_nexus_one_zle_haslo_konczy_bez_dalszych_krokow(mock: tuple[Mock, object]) -> None:
    stan, etap = mock
    wynik = e2e.sprawdz_nexus_one(etap, _konto("zle"))
    assert wynik.stan == "BŁĄD"
    assert wynik.kroki == [(False, "logowanie w Nexus Home — HTTP 401")]
    assert stan.zadania == [("POST", "/api/konto/logowanie")]


def test_nexus_one_bez_hasla_stagingu_nie_wchodzi(mock: tuple[Mock, object]) -> None:
    _, etap = mock
    wynik = e2e.sprawdz_nexus_one(etap, e2e.Konto(email=EMAIL, haslo=HASLO))
    assert wynik.stan == "BŁĄD" and wynik.kroki[0] == (False, "logowanie w Nexus Home — HTTP 401")


def test_nexus_one_blad_po_drodze_nadal_zamyka_sesje_home(mock: tuple[Mock, object]) -> None:
    stan, etap = mock
    stan.status_wymiany = 500
    wynik = e2e.sprawdz_nexus_one(etap, _konto())
    assert wynik.stan == "BŁĄD"
    assert (False, "sesja Nexus One Account z tokenu Home — HTTP 500") in wynik.kroki
    assert stan.uniewaznione == ["odswiezanie-home"]
    assert stan.zadania[-1] == ("POST", "/api/konto/wylogowanie")
    assert ("POST", "/nexus-one2/sync/chrome-sync/command/") not in stan.zadania


def test_nexus_one_sync_bez_kontroli_tokenu_to_blad(mock: tuple[Mock, object]) -> None:
    stan, etap = mock
    stan.sync_bez_tokenu = 422
    wynik = e2e.sprawdz_nexus_one(etap, _konto())
    assert wynik.stan == "BŁĄD"
    assert (False, "serwer Sync: bez tokenu HTTP 422, z tokenem Sync HTTP 422") in wynik.kroki


def test_nexus_one_token_innego_konta_to_blad(mock: tuple[Mock, object]) -> None:
    stan, etap = mock
    stan.email_tokenu = "ktos.inny@example.com"
    wynik = e2e.sprawdz_nexus_one(etap, _konto())
    assert (False, "id_token wskazuje konto testowe") in wynik.kroki and wynik.stan == "BŁĄD"


def test_nexus_one_brak_polaczenia() -> None:
    etap = e2e.Etap(
        home="http://127.0.0.1:9", nexus="", uslugi_nexus_one="http://127.0.0.1:9", haslo_stagingu=False
    )
    wynik = e2e.sprawdz_nexus_one(etap, e2e.Konto(email=EMAIL, haslo=HASLO))
    assert wynik.stan == "BŁĄD" and wynik.kroki[0][1].startswith("brak połączenia")


def _skrypt(tmp_path: Path, tresc: str) -> list[str]:
    plik = tmp_path / "browser.py"
    plik.write_text(tresc, encoding="utf-8")
    return [sys.executable, str(plik)]


def test_nexus_kroki_testu_przegladarki(tmp_path: Path) -> None:
    etap = e2e.ETAPY["staging"]
    polecenie = _skrypt(
        tmp_path,
        "import sys\nprint('OK strona logowania')\nprint('inny wiersz')\nprint('OK sesja', sys.argv[1])\n",
    )
    wynik = e2e.sprawdz_nexus(etap, {}, polecenie)
    assert wynik.stan == "OK"
    assert wynik.kroki == [(True, "strona logowania"), (True, f"sesja {etap.nexus}")]

    polecenie = _skrypt(tmp_path, "import sys\nprint('OK start')\nprint('BŁĄD sesja 500')\nsys.exit(1)\n")
    wynik = e2e.sprawdz_nexus(etap, {}, polecenie)
    assert wynik.stan == "BŁĄD" and wynik.kroki == [(True, "start"), (False, "sesja 500")]

    polecenie = _skrypt(
        tmp_path, "import sys\nprint('OK start')\nprint('awaria', file=sys.stderr)\nsys.exit(3)\n"
    )
    wynik = e2e.sprawdz_nexus(etap, {}, polecenie)
    assert wynik.kroki[-1] == (False, "test przeglądarki zakończył się kodem 3: awaria")

    wynik = e2e.sprawdz_nexus(etap, {}, _skrypt(tmp_path, "pass\n"))
    assert wynik.kroki == [(False, "test przeglądarki nie zgłosił żadnego kroku")]

    wynik = e2e.sprawdz_nexus(etap, {}, [str(tmp_path / "nie-ma")])
    assert wynik.stan == "BŁĄD" and "nie wystartował" in wynik.kroki[0][1]


def test_nexus_mail_sprawdza_scenariusz_platformy_bez_osobnego_pominiecia() -> None:
    assert not hasattr(e2e, "sprawdz_nexus_mail")
    assert "nexus-mail" in {s.nazwa for s in e2e.scenariusze.SCENARIUSZE}


def test_raport_pominiety_nie_psuje_wyniku() -> None:
    zielony = e2e.Wynik("nexus", kroki=[(True, "sesja")])
    pominiety = e2e.Wynik("nexus-mail", stan="POMINIĘTY", powod="scenariusz tylko na stagingu")
    tekst, kod = e2e.raport("staging", [zielony, pominiety])
    assert kod == 0
    assert tekst.splitlines()[0] == "Testy E2E platformy — staging"
    assert tekst.splitlines()[-1] == "WYNIK: OK — zielone 1, błędy 0, pominięte 1"
    assert "    ok  sesja" in tekst and "POMINIĘTY  nexus-mail — scenariusz tylko na stagingu" in tekst

    czerwony = e2e.Wynik("nexus-one")
    czerwony.krok(False, "token Sync — HTTP 500")
    tekst, kod = e2e.raport("production", [zielony, czerwony])
    assert kod == 1 and "    ŹLE token Sync — HTTP 500" in tekst
    assert tekst.splitlines()[-1] == "WYNIK: BŁĄD — zielone 1, błędy 1, pominięte 0"


def test_dane_konta_z_plikow_etapu(tmp_path: Path) -> None:
    konto = tmp_path / "smoke-account.env"
    konto.write_text(
        f"# konto\nDANACO_NEXUS_1_SMOKE_LOGIN='{EMAIL}'\nDANACO_NEXUS_1_SMOKE_PASSWORD=\"{HASLO}\"\n", encoding="utf-8"
    )
    plik_stagingu = tmp_path / "staging.env"
    plik_stagingu.write_text(
        "DANACO_NEXUS_1_ONE_TEST_EMAIL=inne@example.com\nDANACO_NEXUS_1_ONE_TEST_BASIC_USER=staging\n"
        "DANACO_NEXUS_1_ONE_TEST_BASIC_PASSWORD=haslo-stagingu\n",
        encoding="utf-8",
    )
    srodowisko = {"E2E_PLIK_KONTA": str(konto), "E2E_PLIK_STAGINGU": str(plik_stagingu)}
    dane = e2e.dane_konta("staging", srodowisko)
    assert {k: dane[k] for k in ("E2E_EMAIL", "E2E_HASLO", "E2E_BASIC_UZYTKOWNIK", "E2E_BASIC_HASLO")} == {
        "E2E_EMAIL": EMAIL,
        "E2E_HASLO": HASLO,
        "E2E_BASIC_UZYTKOWNIK": "staging",
        "E2E_BASIC_HASLO": "haslo-stagingu",
    }
    # Zmienne mają pierwszeństwo przed plikiem; produkcja nie czyta pliku hasła stagingu.
    dane = e2e.dane_konta(
        "production", {**srodowisko, "E2E_EMAIL": "z-env@example.com", "E2E_PLIK_STAGINGU": "/nie/ma"}
    )
    assert dane["E2E_EMAIL"] == "z-env@example.com" and dane["E2E_HASLO"] == HASLO
    assert "E2E_BASIC_HASLO" not in dane
    with pytest.raises(e2e.BladUzycia, match="Nie mogę przeczytać /nie/ma"):
        e2e.dane_konta("staging", {"E2E_PLIK_KONTA": "/nie/ma"})
    with pytest.raises(e2e.BladUzycia, match="E2E_BASIC_UZYTKOWNIK, E2E_BASIC_HASLO"):
        e2e.konto_ze_zmiennych({"E2E_EMAIL": EMAIL, "E2E_HASLO": HASLO}, e2e.ETAPY["staging"])
    konto_prod = e2e.konto_ze_zmiennych(
        {"E2E_EMAIL": EMAIL, "E2E_HASLO": HASLO, "E2E_BASIC_HASLO": "x"}, e2e.ETAPY["production"]
    )
    assert konto_prod.naglowek_stagingu() == {}


def test_main_uzycie_i_brak_danych_bez_sekretow_na_wyjsciu(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert e2e.main([], {}) == 2
    assert e2e.main(["gdzies"], {}) == 2
    assert e2e.main(["production", "--tylko", "nie-ma-takiego"], {}) == 2
    assert e2e.main(["production", "staging"], {}) == 2
    konto = tmp_path / "smoke-account.env"
    konto.write_text(f"DANACO_NEXUS_1_SMOKE_LOGIN={EMAIL}\n", encoding="utf-8")
    assert e2e.main(["production"], {"E2E_PLIK_KONTA": str(konto)}) == 2
    wyjscie = capsys.readouterr()
    assert "E2E_HASLO" in wyjscie.err and EMAIL not in wyjscie.out + wyjscie.err


def test_main_pelny_przebieg_na_mocku(
    mock: tuple[Mock, object], tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch
) -> None:
    _, etap = mock
    monkeypatch.setitem(e2e.ETAPY, "staging", etap)
    monkeypatch.setattr(e2e.scenariusze, "SCENARIUSZE", ())
    monkeypatch.setattr(e2e, "TEST_PRZEGLADARKI", tmp_path / "browser.py")
    (tmp_path / "browser.py").write_text("print('OK sesja Nexusa')\n", encoding="utf-8")
    srodowisko = {
        "E2E_NODE": sys.executable,
        "E2E_EMAIL": EMAIL,
        "E2E_HASLO": HASLO,
        "E2E_BASIC_UZYTKOWNIK": BASIC[0],
        "E2E_BASIC_HASLO": BASIC[1],
    }
    assert e2e.main(["staging"], srodowisko) == 0
    wyjscie = capsys.readouterr().out
    # Nexus Mail sprawdza scenariusz platformy (rejestr pusty w tym teście), więc nic nie jest pominięte.
    assert wyjscie.splitlines()[-1] == "WYNIK: OK — zielone 2, błędy 0, pominięte 0"
    assert HASLO not in wyjscie and BASIC[1] not in wyjscie

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
