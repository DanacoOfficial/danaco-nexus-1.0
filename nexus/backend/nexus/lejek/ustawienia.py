"""Ustawienia pomiaru lejka (zmienne ``NEXUS_LEJEK_*``)."""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class UstawieniaLejka(BaseSettings):
    """Pomiar lejka: zapis źródła wejścia."""

    model_config = SettingsConfigDict(env_prefix="NEXUS_LEJEK_", extra="ignore")

    #: Zapis źródła pierwszego wejścia przy koncie. Wyłączony, dopóki nie wejdzie w życie
    #: polityka prywatności 1.4, która go opisuje (plan lejka S17 i S19).
    zrodlo_wejscia: bool = False
