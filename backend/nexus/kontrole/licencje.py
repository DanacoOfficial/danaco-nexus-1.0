"""Kontrola licencji narzędzi: czy sprzedajemy dostęp do narzędzia o licencji niekomercyjnej."""

from __future__ import annotations

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola

#: Narzędzia agenta oparte na modelach o licencji **niekomercyjnej**.
#:
#: Wpis to nazwa narzędzia i to, co blokuje jego sprzedaż. Wykaz jest krótki celowo:
#: nie prowadzimy tu spisu wszystkich zależności, tylko tych, których licencja zabrania
#: pobierania opłat. Zależność licencyjną sprawdza się przy dokładaniu modelu, nie przy
#: każdym uruchomieniu — dlatego wykaz jest ręczny, a nie czytany z dysku.
NARZEDZIA_NIEKOMERCYJNE: dict[str, str] = {
    "run_program": "uruchamia każdy program serwera, także modele niekomercyjne: XTTS-v2 (CPML), "
    "F5-TTS (CC-BY-NC), InsightFace, SDXL-Turbo, pyiqa (PolyForm-NC), FaceFusion i Wav2Lip",
}


@kontrola(LEKKA, kolejnosc=80)
def check_licencje_narzedzi(settings: Settings) -> Check:
    """Czy sprzedajemy dostęp do narzędzia, którego licencja zabrania sprzedaży.

    Sprzeczność powstaje sama, bez niczyjej zmiany w kodzie: wystarczy wpisać klucz Stripe.
    Narzędzie stoi w rejestrze od dawna i działa, a warunek „dopóki produkt nie jest
    sprzedawany” przestaje obowiązywać w chwili, gdy ktoś włączy sprzedaż — i nikt tego
    nie zauważa, bo nic się nie psuje. Dlatego pyta o to diagnostyka, a nie tylko dokument
    zgodności: sprzeczność ma być widoczna przy każdym wdrożeniu.
    """
    from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
    from nexus.tools import registry

    obecne = [nazwa for nazwa in NARZEDZIA_NIEKOMERCYJNE if registry.dla_agenta(nazwa)]
    if not obecne:
        return Check("licencje narzędzi", True, "żadne narzędzie niekomercyjne nie jest w rejestrze")
    platnosci = UstawieniaPlatnosci()
    if not platnosci.skonfigurowane:
        return Check(
            "licencje narzędzi",
            True,
            f"sprzedaż wyłączona; niekomercyjne: {', '.join(obecne)}",
        )
    if platnosci.tryb_probny:
        # Klucz testowy Stripe nie przyjmuje prawdziwych pieniędzy — zakupy robią testerzy
        # kartami próbnymi. To nie jest jeszcze sprzedaż w rozumieniu licencji, więc
        # kontrola mówi o stanie, zamiast zapalać czerwone światło przy każdym wdrożeniu.
        # Czerwone światło wraca samo w chwili wpisania klucza produkcyjnego.
        return Check(
            "licencje narzędzi",
            True,
            f"sprzedaż w trybie próbnym (klucz testowy Stripe); niekomercyjne: {', '.join(obecne)} "
            "— przed kluczem produkcyjnym trzeba to rozstrzygnąć",
        )
    przyjete = {
        nazwa.strip() for nazwa in settings.licencje_przyjete.split(",") if nazwa.strip()
    }
    sporne = [nazwa for nazwa in obecne if nazwa not in przyjete]
    if not sporne:
        # Właściciel zna sprzeczność i przyjął ryzyko. Kontrola nie udaje, że jej nie ma:
        # wypisuje, czego decyzja dotyczy, żeby przy następnym przeglądzie było widać,
        # co zostało przyjęte i co trzeba domknąć przed szerszą sprzedażą.
        return Check(
            "licencje narzędzi",
            True,
            f"sprzedaż włączona; decyzją właściciela przyjęte: {', '.join(obecne)} "
            "— sprawa zostaje otwarta w dokumentach zgodności",
        )
    powody = "; ".join(f"{nazwa} ({NARZEDZIA_NIEKOMERCYJNE[nazwa]})" for nazwa in sporne)
    return Check(
        "licencje narzędzi",
        False,
        f"sprzedaż włączona, a w rejestrze stoi {powody} — potrzebny model komercyjny, "
        "zgoda autorów albo wyłączenie funkcji",
    )
