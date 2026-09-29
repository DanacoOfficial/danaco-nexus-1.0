"""Kontrola pułapów zadań i kont próbnych: co obowiązuje na tej instalacji."""

from __future__ import annotations

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola


@kontrola(LEKKA, kolejnosc=127)
def check_pulapy(settings: Settings) -> Check:
    """Pułap kredytów jednego zadania, limit czasu i liczba kont próbnych z adresu.

    Bez pułapu jedno zadanie konta z dużym saldem zużywa cały przydział okresu — stąd
    ostrzeżenie, dopóki ``NEXUS_PULAP_PRZEBIEGU`` nie jest ustawione (wartości: decyzja D12).
    """
    from nexus.agent.runner import run_timeout_minutes
    from nexus.platnosci.pulapy import odczytaj_pulapy

    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    czesci = []
    if pulapy:
        pary = ", ".join(f"{klucz}={ile}" for klucz, ile in sorted(pulapy.items()))
        czesci.append(f"pułap zadania: {pary}")
    else:
        czesci.append("bez pułapu kredytów jednego zadania (NEXUS_PULAP_PRZEBIEGU)")
    if settings.gosc_run_timeout_minutes or settings.gosc_run_timeout_research_minutes:
        zadanie = run_timeout_minutes(settings, "chat", gosc=True)
        badania = run_timeout_minutes(settings, "research", gosc=True)
        czesci.append(f"konto próbne: zadanie do {zadanie} min, badania do {badania} min")
    licznik = "Valkey" if settings.redis_url else "baza"
    czesci.append(f"konta próbne z adresu: {settings.goscie_na_adres} na dobę (licznik: {licznik})")
    return Check("pułapy zadań", True, "; ".join(czesci), ostrzezenie=not pulapy)
