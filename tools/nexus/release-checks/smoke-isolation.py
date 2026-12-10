# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/release-checks/smoke-isolation.py
# Responsibility:   Implements smoke-isolation.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Test dymny izolacji kont na produkcji: dwa tymczasowe konta, A tworzy, B nie widzi; oba usuwane.

Do tego piaskownica terminala modułu Kod (KR-2): polecenie konta A nie dosięga usług na pętli
zwrotnej serwera (API, Qdrant, chmura), adresów samego serwera ani portów spoza listy proxy.

Konta zakłada i usuwa Nexus Home (`/api/account/registration`, `DELETE /api/account`); do Nexusa konto
wchodzi tą drogą co przeglądarka: `/api/auth/home/login` i przekierowania przez Home.

Użycie: python smoke-isolation.py [--api https://danaco-nexus.pl] [--home <adres Nexus Home>]
    [--account-domain <domena>] --adres-serwera <adres IP serwera>
"""

import argparse
import asyncio
import io
import os
import secrets
import sys

import httpx

API = os.environ.get("DANACO_NEXUS_1_PUBLIC_URL", "")
#: Adres Nexus Home, w którym powstają i są usuwane konta (opcja `--home`).
HOME = os.environ.get("DANACO_NEXUS_1_HOME_URL", "")
#: Domena kont Home (`poczta_domena_kont`): z nią konto dostaje skrzynkę `<nazwa>@<domena>`.
ACCOUNT_DOMAIN = os.environ.get("DANACO_NEXUS_1_ACCOUNT_DOMAIN", "")
#: Publiczny adres serwera, na którym działa sprawdzana instalacja (opcja `--adres-serwera`).
ADRES_SERWERA = os.environ.get("DANACO_NEXUS_1_SERVER_ADDRESS", "")
H = {"X-Nexus-Request": "1"}
#: Usługi serwera na pętli zwrotnej: API Nexusa, Qdrant, serwer chmury.
USLUGI_SERWERA = (8930, 6335, 8940)
PROJEKT_KOD = "dym-izolacji-siec"
#: Wyjście gita, gdy połączenie w ogóle nie powstało (pusta przestrzeń sieciowa piaskownicy).
BRAK_POLACZENIA = ("Failed to connect", "Could not connect", "Couldn't connect")
DELETION_CONFIRMATION = "USUWAM"


async def konto(nazwa: str) -> tuple[httpx.AsyncClient, str]:
    """Konto testowe w Home i jego sesja w Nexusie; jeden klient niesie ciasteczka obu adresów."""
    login = f"dym-{nazwa}-{secrets.token_hex(3)}"
    haslo = "Dym-Izolacji-" + secrets.token_hex(6)
    rejestracja: dict[str, object] = {"password": haslo, "name": nazwa, "zgoda": True}
    if ACCOUNT_DOMAIN:
        rejestracja["nazwa"] = login
    else:
        rejestracja["email"] = f"{login}@example.com"
    klient = httpx.AsyncClient(base_url=API, timeout=120, follow_redirects=True)
    r = await klient.post(f"{HOME}/api/account/registration", json=rejestracja, headers=H)
    assert r.status_code == 201, r.text
    # Rejestracja loguje konto w Home; wejście do Nexusa przechodzi przez Home i wraca z sesją.
    await klient.get("/api/auth/home/login", params={"next": "/"})
    r = await klient.get("/api/auth/me")
    assert r.status_code == 200, f"brak sesji Nexusa po logowaniu przez Home: {r.status_code} {r.text[:200]}"
    return klient, haslo


async def piaskownica_kod(klient: httpx.AsyncClient, adres_serwera: str) -> list[tuple[str, bool]]:
    """Terminal modułu Kod konta A: sieć piaskownicy tylko przez proxy, bez usług serwera."""
    wyniki: list[tuple[str, bool]] = []
    r = await klient.post("/api/kod/projects", json={"name": PROJEKT_KOD}, headers=H)
    if r.status_code != 201:
        return [(f"terminal Kod: projekt nie powstał ({r.status_code}: {r.text[:200]})", False)]
    sciezka = f"/api/kod/projects/{PROJEKT_KOD}/command"

    async def polecenie(tresc: str) -> httpx.Response:
        return await klient.post(sciezka, json={"polecenie": tresc}, headers=H)

    try:
        r = await polecenie("bash -c 'exec 3<>/dev/tcp/127.0.0.1/6335'")
        opis = f"terminal Kod: bash -c /dev/tcp/127.0.0.1/6335 odrzucone ({r.status_code})"
        wyniki.append((opis, r.status_code != 200))
        # git ls-remote to droga do sieci bez znaków powłoki: na sieci hosta dostałby odpowiedź
        # HTTP usługi, w piaskownicy bez sieci hosta nie nawiązuje połączenia.
        for port in USLUGI_SERWERA:
            r = await polecenie(f"git ls-remote http://127.0.0.1:{port}/")
            if r.status_code == 503:
                wyniki.append((f"terminal Kod niedostępny (503, brak piaskownicy): {r.text[:200]}", False))
                break
            wyjscie = r.json().get("wyjscie", "") if r.status_code == 200 else r.text
            ok = r.status_code == 200 and any(znak in wyjscie for znak in BRAK_POLACZENIA)
            wyniki.append((f"terminal Kod nie łączy się z 127.0.0.1:{port}", ok))
        # Przez proxy (HTTPS_PROXY w piaskownicy): adres serwera i porty spoza listy → 403.
        for cel in (f"https://{adres_serwera}/", f"https://{adres_serwera}:993/", "https://example.com:25/"):
            r = await polecenie(f"git ls-remote {cel}")
            wyjscie = r.json().get("wyjscie", "") if r.status_code == 200 else r.text
            ok = r.status_code == 200 and "403" in wyjscie
            wyniki.append((f"terminal Kod: proxy odmawia {cel}", ok))
    finally:
        r = await klient.delete(f"/api/kod/projects/{PROJEKT_KOD}", headers=H)
        wyniki.append((f"usunięcie projektu Kod ({r.status_code})", r.status_code == 200))
    return wyniki


async def main() -> int:
    wyniki: list[tuple[str, bool]] = []
    a, haslo_a = await konto("a")
    b, haslo_b = await konto("b")
    try:
        rozmowa = (await a.post("/api/conversations", json={"title": "Poufne A"}, headers=H)).json()["id"]
        plik = (
            await a.post(
                "/api/files", files={"file": ("tajne.txt", io.BytesIO(b"tajne A"), "text/plain")}, headers=H
            )
        ).json()["id"]
        wyniki.append(("B nie widzi rozmów A", (await b.get("/api/conversations")).json() == []))
        wyniki.append(
            ("B nie otworzy rozmowy A", (await b.get(f"/api/conversations/{rozmowa}")).status_code == 404)
        )
        wyniki.append(
            ("B nie pobierze pliku A", (await b.get(f"/api/files/{plik}/download")).status_code == 404)
        )
        szkice = await b.get("/api/mail/pending")
        wyniki.append(("lista szkiców poczty B pusta", szkice.status_code == 200 and szkice.json() == []))
        wyniki.append(("B nie dostaje loginu chmury", "admin" not in (await b.get("/api/cloud/sync")).text))
        wyniki.append(("B nie dostaje CalDAV", (await b.get("/api/calendar/sync")).status_code == 403))
        kosz = await b.get("/api/cloud/trash")
        wyniki.append(("kosz B pusty albo niedostępny", kosz.status_code != 200 or kosz.json() == []))
        wyniki.append(
            ("A widzi swoją rozmowę", (await a.get(f"/api/conversations/{rozmowa}")).status_code == 200)
        )
        wyniki += await piaskownica_kod(a, ADRES_SERWERA)
    finally:
        for klient, haslo in ((a, haslo_a), (b, haslo_b)):
            r = await klient.request(
                "DELETE",
                f"{HOME}/api/account",
                json={"password": haslo, "potwierdzenie": DELETION_CONFIRMATION},
                headers=H,
            )
            wyniki.append((f"usunięcie konta w Home ({r.status_code})", r.status_code == 200))
            wyniki.append(
                ("sesja Nexusa wygasła", (await klient.get("/api/conversations")).status_code == 401)
            )
            await klient.aclose()
    for opis, ok in wyniki:
        print(("OK   " if ok else "BŁĄD ") + opis)
    return 0 if all(ok for _, ok in wyniki) else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--api", default=API, help="adres instalacji (domyślnie DANACO_NEXUS_1_PUBLIC_URL)")
    parser.add_argument("--home", default=HOME, help="adres Nexus Home (domyślnie DANACO_NEXUS_1_HOME_URL)")
    parser.add_argument(
        "--account-domain",
        default=ACCOUNT_DOMAIN,
        help="domena kont Home (domyślnie DANACO_NEXUS_1_ACCOUNT_DOMAIN)",
    )
    parser.add_argument(
        "--adres-serwera",
        default=ADRES_SERWERA,
        help="publiczny adres serwera (domyślnie DANACO_NEXUS_1_SERVER_ADDRESS)",
    )
    argumenty = parser.parse_args()
    if not argumenty.api or not argumenty.home or not argumenty.adres_serwera:
        parser.error(
            "brak adresu instalacji, Home lub serwera: opcje --api, --home i --adres-serwera albo "
            "DANACO_NEXUS_1_PUBLIC_URL, DANACO_NEXUS_1_HOME_URL i DANACO_NEXUS_1_SERVER_ADDRESS"
        )
    API = argumenty.api.rstrip("/")
    HOME = argumenty.home.rstrip("/")
    ACCOUNT_DOMAIN = argumenty.account_domain
    ADRES_SERWERA = argumenty.adres_serwera
    sys.exit(asyncio.run(main()))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
