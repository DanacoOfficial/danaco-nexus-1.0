# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/nexus_one/catalog_rules.py
# Responsibility:   Implements catalog_rules.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog zasad Chromium, które organizacja może ustawić w profilach Nexus One.

Nazwy i typy są nazwami zasad Chromium 1:1 (``components/policy/resources/templates/policy_definitions``),
tylko zasady działające w profilu (``per_profile``). Z tego katalogu korzystają: sprawdzanie zasad
organizacji (``sprawdz_zasady``), panel administratora organizacji w Nexus Home oraz generator szablonów
ADMX, plist i JSON dla administratorów IT w repozytorium Nexus One (``GET /api/nexus-one/directory-rules``).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

WERSJA_KATALOGU = 1
NAJWIECEJ_POZYCJI_LISTY = 1000
NAJDLUZSZA_POZYCJA_LISTY = 2048
NAJDLUZSZY_ADRES = 2048

#: Rodzaje pozycji list, które mają własną postać: wzorzec i komunikat o błędzie.
WZORCE_POZYCJI: dict[str, re.Pattern[str]] = {
    "rozszerzenie": re.compile(r"[a-p]{32}"),
    "rozszerzenie_lub_gwiazdka": re.compile(r"[a-p]{32}|\*"),
    "rozszerzenie_z_adresem": re.compile(r"[a-p]{32}(;https://\S+)?"),
}
OPISY_POZYCJI: dict[str, str] = {
    "rozszerzenie": "Podaj identyfikator rozszerzenia (32 litery a–p).",
    "rozszerzenie_lub_gwiazdka": "Podaj identyfikator rozszerzenia (32 litery a–p) albo „*”.",
    "rozszerzenie_z_adresem": "Podaj identyfikator rozszerzenia (32 litery a–p), opcjonalnie ;https://adres.",
}


@dataclass(frozen=True)
class DefinicjaZasady:
    nazwa: str
    typ: str  # boolean | integer | string | list
    grupa: str
    etykieta: str
    opis: str
    opcje: tuple[tuple[int, str], ...] = ()
    pozycje: str = ""

    def jako_slownik(self) -> dict[str, Any]:
        wynik: dict[str, Any] = {
            "nazwa": self.nazwa,
            "typ": self.typ,
            "grupa": self.grupa,
            "etykieta": self.etykieta,
            "opis": self.opis,
        }
        if self.opcje:
            wynik["opcje"] = [{"wartosc": wartosc, "etykieta": etykieta} for wartosc, etykieta in self.opcje]
        return wynik


KATALOG: tuple[DefinicjaZasady, ...] = (
    DefinicjaZasady(
        "URLBlocklist",
        "list",
        "Strony",
        "Zablokowane adresy",
        "Wzorce adresów, których przeglądarka nie otworzy. Wpis „example.com” obejmuje też podstrony i "
        "subdomeny; „*” blokuje wszystkie strony internetowe.",
    ),
    DefinicjaZasady(
        "URLAllowlist",
        "list",
        "Strony",
        "Wyjątki od blokady",
        "Wzorce adresów, które przeglądarka otworzy mimo blokady. Do 1000 pozycji.",
    ),
    DefinicjaZasady(
        "NewTabPageLocation",
        "string",
        "Strony",
        "Adres nowej karty",
        "Adres strony otwieranej na nowej karcie zamiast standardowej (https://…).",
    ),
    DefinicjaZasady(
        "IncognitoModeAvailability",
        "integer",
        "Prywatność",
        "Tryb incognito",
        "Czy pracownik może otwierać okna incognito.",
        opcje=((0, "Dostępny"), (1, "Wyłączony"), (2, "Wymuszony (tylko incognito)")),
    ),
    DefinicjaZasady(
        "PasswordManagerEnabled",
        "boolean",
        "Prywatność",
        "Menedżer haseł",
        "Czy przeglądarka proponuje zapisywanie haseł.",
    ),
    DefinicjaZasady(
        "ForceGoogleSafeSearch",
        "boolean",
        "Prywatność",
        "Bezpieczne wyszukiwanie Google",
        "Wymusza filtr treści w wyszukiwarce Google.",
    ),
    DefinicjaZasady(
        "ForceYouTubeRestrict",
        "integer",
        "Prywatność",
        "Tryb z ograniczeniami w YouTube",
        "Minimalny poziom trybu z ograniczeniami w YouTube.",
        opcje=((0, "Wyłączony"), (1, "Umiarkowany"), (2, "Ścisły")),
    ),
    DefinicjaZasady(
        "DeveloperToolsAvailability",
        "integer",
        "Narzędzia",
        "Narzędzia programisty",
        "Gdzie wolno używać narzędzi programisty.",
        opcje=(
            (0, "Wyłączone dla rozszerzeń zainstalowanych przez zasady"),
            (1, "Dostępne"),
            (2, "Wyłączone"),
        ),
    ),
    DefinicjaZasady(
        "DownloadRestrictions",
        "integer",
        "Narzędzia",
        "Pobieranie plików",
        "Jakie pobrania przeglądarka blokuje.",
        opcje=(
            (0, "Bez dodatkowych ograniczeń"),
            (1, "Blokuj złośliwe i niebezpieczne typy plików"),
            (2, "Blokuj także nietypowe i niechciane pobrania"),
            (3, "Blokuj wszystkie pobrania"),
            (4, "Blokuj tylko złośliwe pobrania"),
        ),
    ),
    DefinicjaZasady(
        "PrintingEnabled",
        "boolean",
        "Narzędzia",
        "Drukowanie",
        "Czy z przeglądarki można drukować.",
    ),
    DefinicjaZasady(
        "ExtensionInstallForcelist",
        "list",
        "Rozszerzenia",
        "Rozszerzenia instalowane automatycznie",
        "Identyfikatory rozszerzeń instalowanych bez udziału pracownika, z opcjonalnym adresem "
        "aktualizacji po średniku (identyfikator;https://…).",
        pozycje="rozszerzenie_z_adresem",
    ),
    DefinicjaZasady(
        "ExtensionInstallBlocklist",
        "list",
        "Rozszerzenia",
        "Zablokowane rozszerzenia",
        "Identyfikatory rozszerzeń, których nie wolno instalować; „*” blokuje wszystkie.",
        pozycje="rozszerzenie_lub_gwiazdka",
    ),
    DefinicjaZasady(
        "ExtensionInstallAllowlist",
        "list",
        "Rozszerzenia",
        "Dozwolone rozszerzenia",
        "Identyfikatory rozszerzeń dozwolonych mimo blokady.",
        pozycje="rozszerzenie",
    ),
)

_PO_NAZWIE = {definicja.nazwa: definicja for definicja in KATALOG}


class BladZasad(ValueError):
    """Zasady nie przeszły sprawdzenia; ``bledy`` to pary (nazwa zasady, komunikat po polsku)."""

    def __init__(self, bledy: list[tuple[str, str]]) -> None:
        super().__init__("; ".join(f"{nazwa}: {komunikat}" for nazwa, komunikat in bledy))
        self.bledy = bledy


def katalog_json() -> dict[str, Any]:
    """Treść ``GET /api/nexus-one/directory-rules``."""
    return {"wersja": WERSJA_KATALOGU, "zasady": [definicja.jako_slownik() for definicja in KATALOG]}


def _sprawdz_wartosc(definicja: DefinicjaZasady, wartosc: Any) -> str | None:
    """Komunikat o błędzie wartości zasady albo ``None``."""
    if definicja.typ == "boolean":
        return None if isinstance(wartosc, bool) else "Wartość musi być tak albo nie."
    if definicja.typ == "integer":
        dozwolone = {opcja for opcja, _ in definicja.opcje}
        if isinstance(wartosc, bool) or not isinstance(wartosc, int) or wartosc not in dozwolone:
            return "Wybierz jedną z dostępnych opcji."
        return None
    if definicja.typ == "string":
        if not isinstance(wartosc, str) or not wartosc.startswith("https://"):
            return "Podaj adres zaczynający się od https://."
        return None if len(wartosc) <= NAJDLUZSZY_ADRES else "Adres jest za długi."
    if not isinstance(wartosc, list) or not wartosc:
        return "Podaj co najmniej jedną pozycję albo usuń zasadę."
    if len(wartosc) > NAJWIECEJ_POZYCJI_LISTY:
        return f"Lista może mieć najwyżej {NAJWIECEJ_POZYCJI_LISTY} pozycji."
    for pozycja in wartosc:
        if not isinstance(pozycja, str) or not pozycja.strip():
            return "Każda pozycja musi być niepustym tekstem."
        if len(pozycja) > NAJDLUZSZA_POZYCJA_LISTY:
            return "Jedna z pozycji jest za długa."
        wzorzec = WZORCE_POZYCJI.get(definicja.pozycje)
        if wzorzec is not None and not wzorzec.fullmatch(pozycja.strip()):
            return OPISY_POZYCJI[definicja.pozycje]
    return None


def sprawdz_zasady(zasady: Any) -> dict[str, Any]:
    """Zasady organizacji po sprawdzeniu: nazwy z katalogu, wartości właściwego typu, listy bez powtórzeń."""
    if not isinstance(zasady, dict):
        raise BladZasad([("zasady", "Zasady muszą być obiektem nazwa → wartość.")])
    bledy: list[tuple[str, str]] = []
    wynik: dict[str, Any] = {}
    for nazwa, wartosc in zasady.items():
        definicja = _PO_NAZWIE.get(nazwa)
        if definicja is None:
            bledy.append((str(nazwa), "Nieznana zasada."))
            continue
        komunikat = _sprawdz_wartosc(definicja, wartosc)
        if komunikat:
            bledy.append((nazwa, komunikat))
            continue
        if definicja.typ == "list":
            wartosc = list(dict.fromkeys(pozycja.strip() for pozycja in wartosc))
        wynik[nazwa] = wartosc
    if bledy:
        raise BladZasad(bledy)
    return wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
