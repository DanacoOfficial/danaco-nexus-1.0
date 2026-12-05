#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Wywołania API zarządzania Stalwarta (JMAP, obiekty ``x:*``) bez stalwart-cli.

Po przełączeniu katalogu tokenów poczty jako domyślnego hasło administratora przestaje działać, więc
przeładowania (certyfikat, ustawienia, listy) wykonuje klucz API konta ``administrator``, a sam klucz
powstaje w trybie recovery, w którym wystarcza jednorazowe konto recovery. Dane logowania czytane są ze
zmiennych środowiska i plików, nigdy z argumentów polecenia.

  zarzadzanie.py akcja NAZWA        np. ReloadTlsCertificates, ReloadSettings, ReloadLookupStores
  zarzadzanie.py klucz-api PLIK     tworzy klucz API konta administrator i zapisuje go w PLIK (0600)
  zarzadzanie.py kolejka            „<liczba wiadomości w kolejce> <wiek najstarszej w minutach>”

Zmienne: STALWART_URL (domyślnie http://127.0.0.1:8080); logowanie jedno z: STALWART_KLUCZ_API_PLIK
(klucz API), STALWART_USER z STALWART_HASLO_PLIK (hasło w pliku) albo STALWART_USER z STALWART_PASSWORD.
"""

from __future__ import annotations

import base64
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

MOZLIWOSCI = ["urn:ietf:params:jmap:core", "urn:stalwart:jmap"]
CZAS_OCZEKIWANIA = 30


class BladZarzadzania(Exception):
    """API zarządzania odmówiło albo nie odpowiada."""


def _naglowek_logowania() -> str:
    plik_klucza = os.environ.get("STALWART_KLUCZ_API_PLIK")
    if plik_klucza:
        return "Bearer " + Path(plik_klucza).read_text(encoding="utf-8").strip()
    login = os.environ.get("STALWART_USER")
    if not login:
        raise BladZarzadzania("brak STALWART_KLUCZ_API_PLIK ani STALWART_USER")
    plik_hasla = os.environ.get("STALWART_HASLO_PLIK")
    haslo = (
        Path(plik_hasla).read_text(encoding="utf-8").strip()
        if plik_hasla
        else os.environ.get("STALWART_PASSWORD", "")
    )
    if not haslo:
        raise BladZarzadzania("brak hasła (STALWART_HASLO_PLIK albo STALWART_PASSWORD)")
    return "Basic " + base64.b64encode(f"{login}:{haslo}".encode()).decode()


def _zapytanie(adres: str, naglowek: str, tresc: dict[str, Any] | None = None) -> Any:
    zadanie = urllib.request.Request(
        adres,
        data=None if tresc is None else json.dumps(tresc).encode(),
        headers={"Authorization": naglowek, "Content-Type": "application/json"},
        method="GET" if tresc is None else "POST",
    )
    try:
        with urllib.request.urlopen(zadanie, timeout=CZAS_OCZEKIWANIA) as odpowiedz:
            return json.load(odpowiedz)
    except urllib.error.HTTPError as blad:
        raise BladZarzadzania(f"{adres}: HTTP {blad.code}") from None
    except (urllib.error.URLError, TimeoutError) as blad:
        raise BladZarzadzania(f"{adres}: {blad}") from None


def wywolaj(metoda: str, argumenty: dict[str, Any]) -> dict[str, Any]:
    """Jedno wywołanie metody JMAP; błąd metody kończy się wyjątkiem."""
    baza = os.environ.get("STALWART_URL", "http://127.0.0.1:8080").rstrip("/")
    naglowek = _naglowek_logowania()
    sesja = _zapytanie(f"{baza}/jmap/session", naglowek)
    api = (
        urllib.parse.urlparse(str(sesja.get("apiUrl", ""))).path.rstrip("/") or "/jmap"
    )
    odpowiedz = _zapytanie(
        baza + api,
        naglowek,
        {"using": MOZLIWOSCI, "methodCalls": [[metoda, argumenty, "c0"]]},
    )
    nazwa, wynik, _ = odpowiedz["methodResponses"][0]
    if nazwa == "error":
        raise BladZarzadzania(f"{metoda}: {wynik.get('type', 'błąd')}")
    return wynik


def akcja(nazwa: str) -> None:
    wynik = wywolaj("x:Action/set", {"create": {"nowa": {"@type": nazwa}}})
    if "nowa" in (wynik.get("notCreated") or {}):
        raise BladZarzadzania(
            f"akcja {nazwa} odrzucona: {wynik['notCreated']['nowa'].get('type', 'błąd')}"
        )


def klucz_api(plik: Path) -> None:
    """Klucz w koncie ``administrator`` (tryb recovery nie ma własnego konta, więc ``accountId``)."""
    konta = wywolaj("x:Account/query", {})
    lista = wywolaj(
        "x:Account/get", {"ids": konta.get("ids", []), "properties": ["name"]}
    )["list"]
    wlasciciel = next(
        (k["id"] for k in lista if k.get("name") == "administrator"), None
    )
    if wlasciciel is None:
        raise BladZarzadzania(
            "serwer nie ma konta administrator (plan nie został zastosowany)"
        )
    wynik = wywolaj(
        "x:ApiKey/set",
        {
            "accountId": wlasciciel,
            "create": {
                "nowy": {
                    "description": "Nexus Mail control plane",
                    "permissions": {"@type": "Inherit"},
                    "allowedIps": {},
                }
            },
        },
    )
    sekret = ((wynik.get("created") or {}).get("nowy") or {}).get("secret")
    if not isinstance(sekret, str) or not sekret:
        raise BladZarzadzania(
            f"serwer nie utworzył klucza API: {wynik.get('notCreated', {})}"
        )
    deskryptor = os.open(plik, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(deskryptor, "w", encoding="utf-8") as strumien:
        strumien.write(sekret)


def kolejka() -> str:
    """Liczba wiadomości w kolejce wysyłki i wiek najstarszej w minutach: „<liczba> <minuty>”."""
    ids = wywolaj("x:QueuedMessage/query", {}).get("ids", [])
    if not ids:
        return "0 0"
    lista = wywolaj(
        "x:QueuedMessage/get", {"ids": ids[:500], "properties": ["createdAt"]}
    )["list"]
    teraz = datetime.now(UTC)
    wieki = [
        (
            teraz - datetime.fromisoformat(wpis["createdAt"].replace("Z", "+00:00"))
        ).total_seconds()
        / 60
        for wpis in lista
        if isinstance(wpis.get("createdAt"), str)
    ]
    return f"{len(ids)} {int(max(wieki, default=0))}"


def main(argumenty: list[str]) -> int:
    try:
        if argumenty == ["kolejka"]:
            print(kolejka())
        elif len(argumenty) == 2 and argumenty[0] == "akcja":
            akcja(argumenty[1])
        elif len(argumenty) == 2 and argumenty[0] == "klucz-api":
            klucz_api(Path(argumenty[1]))
        else:
            print(__doc__, file=sys.stderr)
            return 2
    except BladZarzadzania as blad:
        print(f"zarzadzanie.py: {blad}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
