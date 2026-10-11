"""Kontrola „pliki konfiguracji”: w katalogu konfiguracji etapu tylko pliki z wykazu.

Ręczne kopie przed zmianą (``nexus.env.przed-…``, ``home-klucz-aplikacji.przed-…``) zostają w katalogu
na zawsze: nie obejmuje ich kopia zapasowa (część należy do roota), a stara wartość sekretu leży
obok nowej. Kopią konfiguracji jest kopia zapasowa (``sekrety.tar.zst``), a nie przyrostek nazwy.
Wykaz odpowiada tabelom ``repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md`` — nowy plik
konfiguracji dopisuje się do obu miejsc. W układzie projektu sekrety (klucze, tokeny, ``*.env``) są w katalogu
sekretów etapu, więc wykaz config/ obejmuje tylko pliki bez sekretów.
"""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING

from nexus.kontrole import LEKKA, Check, kontrola
from nexus.uklad import uklad_etapu

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "pliki konfiguracji"
#: Układ projektu (``environments/<production|staging>/nexus/config``): w config/ zostają tylko pliki bez
#: sekretów (konfiguracja usług z szablonów, publiczny assetlinks.json). Pliki ``*.env`` i pojedyncze sekrety
#: leżą w katalogu sekretów etapu (``nexus.uklad.katalog_sekretow``) i nie należą do tego wykazu.
WYKAZ: dict[str, frozenset[str]] = {
    "produkcja": frozenset({"assetlinks.json", "chmura", "postgres", "qdrant", "valkey"}),
    "przedsionek": frozenset({"assetlinks.json", "chmura"}),
}
#: Poprzedni układ (``nexus/<etap>/konfiguracja``): klucze i pliki środowiska leżą jeszcze w konfiguracji.
WYKAZ_POPRZEDNI: dict[str, frozenset[str]] = {
    "produkcja": frozenset(
        {
            "assetlinks.json",
            "chmura",
            "chmura-sso-sekret",
            "chmura-token",
            "google-api-key",
            "home-klucz-aplikacji",
            "nexus.env",
            "poczta-systemowa.json",
            "postgres",
            "produkcja.env",
            "qdrant",
            "qdrant-api-key",
            "qdrant.env",
            "semantic-scholar-key",
            "test-poczta.env",
            "test-produkcja-poczta.env",
            "test-saldo-poczta.env",
            "test-saldo.env",
            "valkey",
            "vapid",
        }
    ),
    "przedsionek": frozenset(
        {
            "assetlinks.json",
            "chmura",
            "chmura-sso-sekret",
            "chmura-token",
            "google-api-key",
            "home-klucz-aplikacji",
            "nexus.env",
            "poczta-systemowa.json",
            "przedsionek.env",
            "qdrant-api-key",
            "semantic-scholar-key",
        }
    ),
}


@kontrola(LEKKA, kolejnosc=36)
def sprawdz(settings: Settings, katalog: Path | None = None) -> Check:

    uklad = uklad_etapu(settings.data_dir)
    if uklad is None or uklad.etap not in WYKAZ:
        return Check(NAZWA, True, "układ bez etapów produkcja/przedsionek — nie dotyczy")
    etap = uklad.etap
    wykaz = WYKAZ if uklad.nowy else WYKAZ_POPRZEDNI
    katalog = uklad.konfiguracja if katalog is None else katalog
    try:
        nazwy = sorted(p.name for p in katalog.iterdir())
    except OSError as blad:
        return Check(NAZWA, False, f"{katalog}: {blad.__class__.__name__}")
    obce = [nazwa for nazwa in nazwy if nazwa not in wykaz[etap]]
    if obce:
        return Check(
            NAZWA,
            True,
            f"{katalog}: spoza wykazu — {', '.join(obce)} (kopia konfiguracji to kopia zapasowa, "
            "nie przyrostek nazwy; repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md)",
            ostrzezenie=True,
        )
    return Check(NAZWA, True, f"{katalog}: {len(nazwy)} pozycji, wszystkie z wykazu")
