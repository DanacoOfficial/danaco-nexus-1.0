"""Kontrola „pliki konfiguracji”: w katalogu konfiguracji etapu tylko pliki z wykazu.

Ręczne kopie przed zmianą (``nexus.env.przed-…``, ``stripe-webhook.przed-…``) zostają w katalogu
na zawsze: nie obejmuje ich kopia zapasowa (część należy do roota), a stara wartość sekretu leży
obok nowej. Kopią konfiguracji jest kopia zapasowa (``sekrety.tar.zst``), a nie przyrostek nazwy.
Wykaz odpowiada tabelom ``repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md`` — nowy plik
konfiguracji dopisuje się do obu miejsc.
"""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING

from nexus.kontrole import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "pliki konfiguracji"
WYKAZ: dict[str, frozenset[str]] = {
    "produkcja": frozenset(
        {
            "android-keystore",
            "chmura",
            "chmura-sso-sekret",
            "chmura-token",
            "dym-konto.env",
            "google-api-key",
            "nexus-one-sync-sekret",
            "nexus.env",
            "oidc-klucze",
            "poczta-systemowa.json",
            "postgres",
            "produkcja.env",
            "qdrant",
            "qdrant-api-key",
            "qdrant.env",
            "semantic-scholar-key",
            "stripe-klucz",
            "stripe-webhook",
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
            "chmura",
            "chmura-sso-sekret",
            "chmura-token",
            "dym-konto.env",
            "google-api-key",
            "haslo-administratora",
            "nexus-one-sync-sekret",
            "nexus.env",
            "oidc-klucze",
            "poczta-systemowa.json",
            "przedsionek.env",
            "qdrant-api-key",
            "semantic-scholar-key",
        }
    ),
}


@kontrola(LEKKA, kolejnosc=36)
def sprawdz(settings: Settings, katalog: Path | None = None) -> Check:

    dane = settings.data_dir
    etap = dane.parent.name
    if dane.name != "dane" or etap not in WYKAZ:
        return Check(NAZWA, True, "układ bez etapów produkcja/przedsionek — nie dotyczy")
    katalog = dane.parent / "konfiguracja" if katalog is None else katalog
    try:
        nazwy = sorted(p.name for p in katalog.iterdir())
    except OSError as blad:
        return Check(NAZWA, False, f"{katalog}: {blad.__class__.__name__}")
    obce = [nazwa for nazwa in nazwy if nazwa not in WYKAZ[etap]]
    if obce:
        return Check(
            NAZWA,
            True,
            f"{katalog}: spoza wykazu — {', '.join(obce)} (kopia konfiguracji to kopia zapasowa, "
            "nie przyrostek nazwy; repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md)",
            ostrzezenie=True,
        )
    return Check(NAZWA, True, f"{katalog}: {len(nazwy)} pozycji, wszystkie z wykazu")
