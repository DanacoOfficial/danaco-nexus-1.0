"""Ustawienia pomiaru lejka (zmienne ``NEXUS_LEJEK_*``)."""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict

#: Adresy kont wewnętrznych i testowych: domeny firmy oraz domeny zarezerwowane do testów
#: (RFC 2606 — z nich zakłada konta m.in. test dymny izolacji kont).
DOMYSLNE_ADRESY_WEWNETRZNE = "@danaco-group.pl,@danaco-nexus.pl,@example.com,@example.org,@example.net"


class UstawieniaLejka(BaseSettings):
    """Pomiar lejka: zapis źródła wejścia i lista adresów wewnętrznych."""

    model_config = SettingsConfigDict(env_prefix="NEXUS_LEJEK_", extra="ignore")

    #: Zapis źródła pierwszego wejścia przy koncie. Wyłączony, dopóki nie wejdzie w życie
    #: polityka prywatności 1.4, która go opisuje (plan lejka S17 i S19).
    zrodlo_wejscia: bool = False
    #: Końcówki adresów (po przecinku) kont oznaczanych jako wewnętrzne; „@domena” albo pełny adres.
    adresy_wewnetrzne: str = DOMYSLNE_ADRESY_WEWNETRZNE
    #: Adres właściciela dla tygodniowego raportu marży planów (plan lejka S36, ``nexus-cli lejek
    #: marza --wyslij``). Pusty = raport tylko na ekranie i na pulpicie, bez wysyłki.
    raport_marzy_do: str = ""

    def lista_adresow_wewnetrznych(self) -> tuple[str, ...]:
        return tuple(
            pozycja.strip().lower() for pozycja in self.adresy_wewnetrzne.split(",") if pozycja.strip()
        )
