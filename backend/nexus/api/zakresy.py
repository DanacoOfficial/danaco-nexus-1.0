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


def sprawdz(request: Request, zakresy: frozenset[str]) -> None:
    """Odrzuca żądanie 403, gdy klucz nie ma zakresu otwierającego tę ścieżkę.

    Ścieżka spoza wykazu daje pusty wymagany zakres, którego żaden klucz nie ma.
    """
    wymagany = wymagany_zakres(request.url.path)
    if wymagany is None or wymagany in zakresy:
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Ten klucz urządzenia nie obejmuje tej części Nexusa.")
