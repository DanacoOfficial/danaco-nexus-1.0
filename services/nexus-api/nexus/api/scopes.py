# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/scopes.py
# Responsibility:   Implements scopes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zakresy kluczy urządzeń: które części API otwiera klucz danego rodzaju.

Sesja przeglądarki (ciasteczko) i token aplikacji Nexus One nie podlegają tym zakresom. Klucz
``nxd_…`` ma zakresy zapisane przy wydaniu (``DeviceToken.scope``); dla kluczy sprzed wprowadzenia
zakresów obowiązują zakresy rodzaju urządzenia. Adres spoza wykazu ``PREFIKSY`` jest dla klucza
zamknięty — nowy moduł API otwiera się dla urządzeń dopiero wpisem w tym pliku.
"""

from __future__ import annotations

from fastapi import HTTPException, Request, status

#: Adresy dostępne każdemu kluczowi: tożsamość klucza i wylogowanie okna.
WSPOLNE = ("/api/auth/",)

#: Przedrostek ścieżki API → zakres, który go otwiera (najdłuższy przedrostek wygrywa).
PREFIKSY: dict[str, str] = {
    "/api/conversations": "czat",
    "/api/runs": "czat",
    "/api/files": "czat",
    "/api/voice": "czat",
    "/api/agenci": "czat",
    "/api/polecenia": "czat",
    "/api/w-toku": "czat",
    "/api/nowosci": "czat",
    "/api/tlumacz": "czat",
    "/api/obrazy": "czat",
    "/api/wizerunek": "czat",
    "/api/konto": "czat",
    "/api/push": "czat",
    "/api/zaznaczenia": "czat",
    "/api/wycinanie": "czat",
    "/api/pulpit": "pulpit",
    "/api/rozszerzenie": "rozszerzenie",
    "/api/urzadzenia": "urzadzenia",
    "/api/kod": "kod",
    "/api/terminal": "kod",
    "/api/poczta": "poczta",
    "/api/kalendarz": "kalendarz",
    "/api/strony": "strony",
    "/api/pliki": "pliki",
    "/api/research": "badania",
    "/api/cloud": "chmura",
}

#: Zakresy nadawane kluczowi przy wydaniu, według rodzaju urządzenia.
ZAKRESY_RODZAJU: dict[str, tuple[str, ...]] = {
    "desktop": ("czat", "pulpit", "urzadzenia"),
    "android": ("czat", "urzadzenia"),
    "rozszerzenie": ("czat", "rozszerzenie"),
    "inne": ("czat", "pliki", "poczta", "kalendarz", "strony", "badania"),
}


def zakresy_rodzaju(rodzaj: str) -> tuple[str, ...]:
    """Zakresy dla rodzaju urządzenia; nieznany rodzaj dostaje zakresy rodzaju ``inne``."""
    return ZAKRESY_RODZAJU.get(rodzaj, ZAKRESY_RODZAJU["inne"])


def zapisz(zakresy: tuple[str, ...]) -> str:
    """Zakresy w postaci przechowywanej w bazie (oddzielone spacją)."""
    return " ".join(zakresy)


def odczytaj(zapis: str, rodzaj: str) -> frozenset[str]:
    """Zakresy klucza; klucz bez zapisanych zakresów dostaje zakresy swojego rodzaju."""
    zapisane = zapis.split()
    return frozenset(zapisane) if zapisane else frozenset(zakresy_rodzaju(rodzaj))


def wymagany_zakres(sciezka: str) -> str | None:
    """Zakres otwierający ścieżkę; ``None`` — ścieżka wspólna dla wszystkich kluczy."""
    if sciezka.startswith(WSPOLNE):
        return None
    najlepszy = ""
    for przedrostek in PREFIKSY:
        pasuje = sciezka == przedrostek or sciezka.startswith(przedrostek + "/")
        if pasuje and len(przedrostek) > len(najlepszy):
            najlepszy = przedrostek
    return PREFIKSY[najlepszy] if najlepszy else ""


#: Przedrostek nazwy narzędzia agenta → zakres klucza, który go otwiera. Narzędzia spoza wykazu (OCR, obrazy,
# pliki
#: rozmowy, programy serwera) należą do zakresu ``czat``, bo bez nich rozmowa z kluczem nie ma sensu.
PREFIKSY_NARZEDZI: dict[str, str] = {
    "pc_": "pulpit",
    "mail_": "poczta",
    "calendar_": "kalendarz",
    "site_": "strony",
    "app_": "strony",
    "asset_": "strony",
    "icon_": "strony",
    "cloud_": "chmura",
    "scholar_": "badania",
    "knowledge_": "badania",
    "srodowisko": "kod",
    "strefa": "kod",
}


def zakres_narzedzia(nazwa: str) -> str:
    """Zakres klucza, którego wymaga narzędzie agenta."""
    for przedrostek, zakres in PREFIKSY_NARZEDZI.items():
        if nazwa.startswith(przedrostek):
            return zakres
    return "czat"


def narzedzie_dozwolone(nazwa: str, zakresy_klucza: str) -> bool:
    """Czy przebieg zlecony kluczem o zakresach ``zakresy_klucza`` (spacje) może wołać narzędzie.

    Puste ``zakresy_klucza`` oznaczają zlecenie bez klucza urządzenia (sesja przeglądarki, token aplikacji) —
    bez
    ograniczenia. Agent uruchomiony kluczem rozszerzenia nie dostaje więc poczty, kalendarza, stron ani
    przekaźnika
    komputera, choć jego rozmowa jest dozwolona.
    """
    zakresy = frozenset(zakresy_klucza.split())
    return not zakresy or zakres_narzedzia(nazwa) in zakresy


def sprawdz(request: Request, zakresy: frozenset[str]) -> None:
    """Odrzuca żądanie 403, gdy klucz nie ma zakresu otwierającego tę ścieżkę.

    Ścieżka spoza wykazu daje pusty wymagany zakres, którego żaden klucz nie ma.
    """
    wymagany = wymagany_zakres(request.url.path)
    if wymagany is None or wymagany in zakresy:
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Ten klucz urządzenia nie obejmuje tej części Nexusa.")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
