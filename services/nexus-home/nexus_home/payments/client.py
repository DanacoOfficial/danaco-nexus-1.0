# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/client.py
# Responsibility:   Implements client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Warstwa dostępu do Stripe: protokół operacji i implementacja HTTP na ``httpx``.

Biblioteki ``stripe`` nie ma w środowisku projektu i moduł jej nie wymaga – Nexus Home
rozmawia ze Stripe przez publiczne API REST, korzystając z ``httpx`` (zależność
projektu). Protokół ``KlientStripe`` pozwala podstawić w testach atrapę bez sieci;
aby wejść na oficjalną bibliotekę, wystarczy dostarczyć inną implementację protokołu.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from email.utils import parsedate_to_datetime
from typing import Any, Protocol
from urllib.parse import quote

import httpx

from nexus_home.payments.configuration import UstawieniaPlatnosci
from nexus_home.payments.states import KOMUNIKAT_SPRZEDAZ_WYLACZONA

logger = logging.getLogger(__name__)

#: Klucz dopisywany do odpowiedzi ``pobierz_subskrypcje``: chwila odpowiedzi według zegara Stripe
#: (nagłówek ``Date``, sekundy od epoki) — ten sam zegar co ``created`` zdarzeń webhooka.
CZAS_ODPOWIEDZI = "_czas_odpowiedzi_stripe"

#: Teksty dla klienta. Treść błędu z sieci albo z odpowiedzi Stripe (adres serwera, fragment
#: klucza, komunikat dla programisty po angielsku) idzie wyłącznie do dziennika.
KOMUNIKAT_BRAK_POLACZENIA = "Nie udało się połączyć z systemem płatności. Spróbuj za chwilę."
KOMUNIKAT_ODPOWIEDZ_NIEPOPRAWNA = "System płatności odpowiedział niepoprawnie. Spróbuj za chwilę."
KOMUNIKAT_ODMOWA = (
    "System płatności odrzucił zlecenie. Sprawdź dane i spróbuj ponownie albo skontaktuj się z pomocą."
)


class BladStripe(Exception):
    """Błąd zgłoszony przez Stripe albo błąd połączenia z API."""

    def __init__(self, komunikat: str, status: int = 502) -> None:
        super().__init__(komunikat)
        self.status = status


def koduj_formularz(dane: Mapping[str, Any], przedrostek: str = "") -> list[tuple[str, str]]:
    """Spłaszcza zagnieżdżone dane do zapisu formularza Stripe (``a[b][0][c]=1``)."""
    pary: list[tuple[str, str]] = []
    for klucz, wartosc in dane.items():
        nazwa = f"{przedrostek}[{klucz}]" if przedrostek else str(klucz)
        if wartosc is None:
            continue
        if isinstance(wartosc, Mapping):
            pary.extend(koduj_formularz(wartosc, nazwa))
        elif isinstance(wartosc, Sequence) and not isinstance(wartosc, str | bytes):
            for indeks, element in enumerate(wartosc):
                if isinstance(element, Mapping):
                    pary.extend(koduj_formularz(element, f"{nazwa}[{indeks}]"))
                else:
                    pary.append((f"{nazwa}[{indeks}]", str(element)))
        elif isinstance(wartosc, bool):
            pary.append((nazwa, "true" if wartosc else "false"))
        else:
            pary.append((nazwa, str(wartosc)))
    return pary


class KlientStripe(Protocol):
    """Operacje Stripe używane przez moduł sprzedaży."""

    async def utworz_klienta(
        self, email: str, nazwa: str, metadane: Mapping[str, str], adres: Mapping[str, str] | None = None
    ) -> dict[str, Any]:
        """Tworzy klienta (``customer``) i zwraca jego reprezentację; ``adres`` w polach Stripe."""
        ...

    async def pobierz_klienta(self, identyfikator: str) -> dict[str, Any]:
        """Pobiera klienta; klient usunięty w Stripe ma pole ``deleted``."""
        ...

    async def aktualizuj_klienta(
        self,
        identyfikator: str,
        email: str = "",
        nazwa: str = "",
        adres: Mapping[str, str] | None = None,
    ) -> dict[str, Any]:
        """Ustawia klientowi e-mail, nazwę i adres; pusta wartość zostawia pole bez zmian."""
        ...

    async def lista_nip(self, identyfikator: str) -> list[dict[str, Any]]:
        """Numery podatkowe klienta (``tax_ids``)."""
        ...

    async def dodaj_nip(self, identyfikator: str, nip: str) -> dict[str, Any]:
        """Dodaje klientowi polski NIP jako numer VAT UE (``eu_vat``, ``PL`` i cyfry)."""
        ...

    async def usun_nip(self, identyfikator: str, identyfikator_nip: str) -> dict[str, Any]:
        """Usuwa numer podatkowy klienta (``tax_id``) o podanym identyfikatorze."""
        ...

    async def utworz_sesje_checkout(self, dane: Mapping[str, Any]) -> dict[str, Any]:
        """Tworzy sesję Checkout na podstawie danych przygotowanych przez serwer."""
        ...

    async def pobierz_sesje_checkout(self, identyfikator: str) -> dict[str, Any]:
        """Pobiera sesję Checkout (powrót po zakupie)."""
        ...

    async def utworz_sesje_portalu(
        self, klient: str, adres_powrotu: str, przeplyw: Mapping[str, Any] | None = None
    ) -> dict[str, Any]:
        """Tworzy sesję Billing Portal dla klienta (opcjonalnie od razu w danym przepływie)."""
        ...

    async def pobierz_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        """Pobiera subskrypcję po identyfikatorze."""
        ...

    async def anuluj_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        """Kończy subskrypcję natychmiast, bez ostatniej faktury i bez zwrotu (usunięcie konta)."""
        ...

    async def znajdz_cene(self, klucz: str) -> dict[str, Any] | None:
        """Aktywna cena o kluczu wyszukiwania (``lookup_key``) albo ``None``."""
        ...

    async def lista_faktur(self, klient: str, limit: int = 24) -> list[dict[str, Any]]:
        """Zwraca faktury klienta, od najnowszej."""
        ...

    async def znajdz_kod_promocyjny(self, kod: str) -> dict[str, Any] | None:
        """Szuka aktywnego kodu promocyjnego o podanym zapisie (albo ``None``), z obiektem kuponu."""
        ...

    async def zamknij(self) -> None:
        """Zwalnia zasoby połączenia."""
        ...


class KlientHttpStripe:
    """Implementacja protokołu na publicznym API REST Stripe (``httpx``)."""

    def __init__(self, ustawienia: UstawieniaPlatnosci, transport: httpx.AsyncBaseTransport | None = None):
        if not ustawienia.klucz:
            raise BladStripe(KOMUNIKAT_SPRZEDAZ_WYLACZONA, 503)
        naglowki = {"Authorization": f"Bearer {ustawienia.klucz}"}
        if ustawienia.wersja_api:
            naglowki["Stripe-Version"] = ustawienia.wersja_api
        self._klient = httpx.AsyncClient(
            base_url=ustawienia.api_url.rstrip("/"),
            headers=naglowki,
            timeout=ustawienia.timeout_s,
            transport=transport,
        )

    async def _zadanie(
        self,
        metoda: str,
        sciezka: str,
        dane: Mapping[str, Any] | None = None,
        *,
        klucz_idempotencji: str = "",
        z_czasem: bool = False,
    ) -> dict[str, Any]:
        """Odpowiedź Stripe jako słownik; ``z_czasem`` dopisuje ``CZAS_ODPOWIEDZI`` (zegar Stripe)."""
        naglowki = {"Idempotency-Key": klucz_idempotencji} if klucz_idempotencji else None
        tresc = koduj_formularz(dane) if dane else None
        try:
            if metoda == "GET":
                odpowiedz = await self._klient.get(sciezka, params=tresc, headers=naglowki)
            else:
                # httpx koduje formularz tylko ze słownika; lista par szła jako surowy strumień, którego
                # AsyncClient nie wysyła (RuntimeError). Klucze z koduj_formularz są unikalne.
                formularz = dict(tresc) if tresc else None
                odpowiedz = await self._klient.request(metoda, sciezka, data=formularz, headers=naglowki)
        except httpx.HTTPError as blad:
            logger.warning("Brak połączenia ze Stripe (%s %s): %r", metoda, sciezka, blad)
            raise BladStripe(KOMUNIKAT_BRAK_POLACZENIA) from blad
        try:
            wynik = odpowiedz.json()
        except ValueError as blad:
            logger.warning(
                "Stripe %s %s → %s: odpowiedź nie jest JSON-em", metoda, sciezka, odpowiedz.status_code
            )
            raise BladStripe(KOMUNIKAT_ODPOWIEDZ_NIEPOPRAWNA) from blad
        if odpowiedz.status_code >= 400:
            blad_stripe = wynik.get("error", {}) if isinstance(wynik, dict) else {}
            opis = str(blad_stripe.get("message", "")) or f"Błąd Stripe ({odpowiedz.status_code})"
            # Komunikat Stripe trafia do dziennika. Klient dostaje jego treść tylko przy odmowie karty
            # (`card_error` – tekst przeznaczony dla płacącego); reszta to komunikaty dla programisty.
            logger.warning("Stripe %s %s → %s: %s", metoda, sciezka, odpowiedz.status_code, opis)
            if odpowiedz.status_code >= 500:
                raise BladStripe(KOMUNIKAT_BRAK_POLACZENIA, 502)
            if blad_stripe.get("type") == "card_error" and blad_stripe.get("message"):
                raise BladStripe(str(blad_stripe["message"]), 400)
            raise BladStripe(KOMUNIKAT_ODMOWA, 400)
        wynik = dict(wynik)
        if z_czasem:
            try:
                wynik[CZAS_ODPOWIEDZI] = int(parsedate_to_datetime(odpowiedz.headers["date"]).timestamp())
            except (KeyError, TypeError, ValueError):
                pass
        return wynik

    async def utworz_klienta(
        self, email: str, nazwa: str, metadane: Mapping[str, str], adres: Mapping[str, str] | None = None
    ) -> dict[str, Any]:
        dane: dict[str, Any] = {"metadata": dict(metadane)}
        if email:
            dane["email"] = email
        if nazwa:
            dane["name"] = nazwa
        if adres:
            dane["address"] = dict(adres)
        return await self._zadanie("POST", "/customers", dane)

    async def pobierz_klienta(self, identyfikator: str) -> dict[str, Any]:
        return await self._zadanie("GET", f"/customers/{quote(identyfikator, safe='')}")

    async def aktualizuj_klienta(
        self,
        identyfikator: str,
        email: str = "",
        nazwa: str = "",
        adres: Mapping[str, str] | None = None,
    ) -> dict[str, Any]:
        dane: dict[str, Any] = {
            pole: wartosc for pole, wartosc in (("email", email), ("name", nazwa)) if wartosc
        }
        if adres:
            dane["address"] = dict(adres)
        return await self._zadanie("POST", f"/customers/{quote(identyfikator, safe='')}", dane)

    async def lista_nip(self, identyfikator: str) -> list[dict[str, Any]]:
        sciezka = f"/customers/{quote(identyfikator, safe='')}/tax_ids"
        wynik = await self._zadanie("GET", sciezka, {"limit": 20})
        return [dict(pozycja) for pozycja in wynik.get("data", [])]

    async def dodaj_nip(self, identyfikator: str, nip: str) -> dict[str, Any]:
        sciezka = f"/customers/{quote(identyfikator, safe='')}/tax_ids"
        return await self._zadanie("POST", sciezka, {"type": "eu_vat", "value": f"PL{nip}"})

    async def usun_nip(self, identyfikator: str, identyfikator_nip: str) -> dict[str, Any]:
        sciezka = f"/customers/{quote(identyfikator, safe='')}/tax_ids/{quote(identyfikator_nip, safe='')}"
        return await self._zadanie("DELETE", sciezka)

    async def utworz_sesje_checkout(self, dane: Mapping[str, Any]) -> dict[str, Any]:
        return await self._zadanie("POST", "/checkout/sessions", dane)

    async def pobierz_sesje_checkout(self, identyfikator: str) -> dict[str, Any]:
        return await self._zadanie("GET", f"/checkout/sessions/{identyfikator}")

    async def utworz_sesje_portalu(
        self, klient: str, adres_powrotu: str, przeplyw: Mapping[str, Any] | None = None
    ) -> dict[str, Any]:
        dane: dict[str, Any] = {"customer": klient, "return_url": adres_powrotu, "locale": "pl"}
        if przeplyw:
            dane["flow_data"] = dict(przeplyw)
        return await self._zadanie("POST", "/billing_portal/sessions", dane)

    async def pobierz_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        return await self._zadanie("GET", f"/subscriptions/{identyfikator}", z_czasem=True)

    async def anuluj_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        return await self._zadanie("DELETE", f"/subscriptions/{identyfikator}")

    async def znajdz_cene(self, klucz: str) -> dict[str, Any] | None:
        wynik = await self._zadanie("GET", "/prices", {"lookup_keys": [klucz], "active": True, "limit": 1})
        pozycje = wynik.get("data", [])
        return dict(pozycje[0]) if pozycje else None

    async def lista_faktur(self, klient: str, limit: int = 24) -> list[dict[str, Any]]:
        wynik = await self._zadanie("GET", "/invoices", {"customer": klient, "limit": limit})
        return [dict(pozycja) for pozycja in wynik.get("data", [])]

    async def znajdz_kod_promocyjny(self, kod: str) -> dict[str, Any] | None:
        wynik = await self._zadanie("GET", "/promotion_codes", {"code": kod, "active": True, "limit": 1})
        pozycje = wynik.get("data", [])
        if not pozycje:
            return None
        znaleziony = dict(pozycje[0])
        # Od 2025-09-30.clover kupon stoi w promotion.coupon jako sam identyfikator. Kupon
        # dociągamy osobno, bo rozwinięcie (expand) tego pola starsza wersja API odrzuca.
        promocja = znaleziony.get("promotion")
        if isinstance(promocja, dict) and isinstance(promocja.get("coupon"), str) and promocja["coupon"]:
            rabat = await self._zadanie("GET", f"/coupons/{quote(promocja['coupon'], safe='')}")
            znaleziony["promotion"] = {**promocja, "coupon": rabat}
        return znaleziony

    async def zamknij(self) -> None:
        await self._klient.aclose()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
