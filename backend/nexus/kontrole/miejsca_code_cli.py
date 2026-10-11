"""Kontrola „miejsca Code CLI”: czy funkcje pomocnicze modelu mają złożoną konfigurację.

Szybkie pytanie z rozszerzenia, tłumacz i kontrola kont biorą program, instrukcję i argumenty programu Claude
z miejsc ``danaco-code-cli`` (``nexus.miejsce_code_cli``). Miejsce niezłożone — na przykład dlatego, że
właściciel nie wpisał jeszcze instrukcji — wychodzi tu jako błąd, zanim użytkownik dostanie odmowę funkcji.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from nexus.kontrole import LEKKA, Check, kontrola
from nexus.miejsce_code_cli import BladMiejsca, polecenie_funkcji

if TYPE_CHECKING:
    from nexus.config import Settings


@kontrola(LEKKA, kolejnosc=216)
def sprawdz(settings: Settings) -> list[Check]:
    miejsca = (
        settings.code_cli_miejsce_szybkie_pytanie,
        settings.code_cli_miejsce_tlumacz,
        settings.code_cli_miejsce_kontrola_kont,
    )
    wyniki: list[Check] = []
    for miejsce in miejsca:
        nazwa = f"miejsce Code CLI {miejsce}"
        try:
            polecenie = polecenie_funkcji(settings, miejsce)
        except BladMiejsca as blad:
            wyniki.append(Check(nazwa, False, str(blad)[:300]))
            continue
        wyniki.append(
            Check(nazwa, True, f"model {polecenie.model or 'domyślny'}, program {polecenie.program}")
        )
    return wyniki
