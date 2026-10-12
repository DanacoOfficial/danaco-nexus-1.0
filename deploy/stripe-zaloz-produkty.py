#!/usr/bin/env python3
"""Zapewnia w Stripe ceny planów platformy pod kluczami wyszukiwania, których szuka Nexus Home.

Plany i kwoty netto bierze z katalogu Nexus Home (``nexus_home/platnosci/plany.py``), klucze
wyszukiwania — z ``KLUCZE_CEN`` (``nexus_<plan>_month_brutto``, ``nexus_<plan>_year_brutto``). Ceny w Stripe
są brutto (decyzja 63: Stripe Tax wyłączony, VAT dolicza Nexus Home): kwota netto z katalogu plus VAT ze stawki
``NEXUS_HOME_PLATNOSCI_STAWKA_VAT`` (domyślnie 23%). Przyrostek ``_brutto`` oddziela je od cen netto Nexus 2.0
na wspólnym koncie Stripe, których skrypt nie rusza. Cenę z kluczem, który już istnieje z właściwą kwotą,
zostawia. Ceny w Stripe nie da się zmienić: przy innej kwocie zakłada nową cenę i przenosi na nią klucz
(``transfer_lookup_key``), a stara zostaje przy tych, którzy już płacą.

  deploy/stripe-zaloz-produkty.py [--na-sucho]

Uruchamia się interpreterem środowiska Nexus Home (importuje katalog planów). Klucz bierze
wyłącznie z pliku wskazanego przez `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK` — tego samego,
który czyta Nexus Home; pliki innych produktów nie są zapasem.
"""

from __future__ import annotations

import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

from nexus_home.platnosci.konfiguracja import KLUCZE_CEN, OKRESY
from nexus_home.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus_home.platnosci.plany import KATALOG, brutto

API = "https://api.stripe.com/v1"
ZNACZNIK = "danaco-nexus"
INTERWALY = {"miesiac": "month", "rok": "year"}

# Pakietów kredytów skrypt nie zakłada: wycofano je 28.09.2026, a dostęp przedłuża się kwotami
# z cennika (20–200 zł, ``nexus_home/platnosci/kredyty.py``) bez gotowej ceny w Stripe.


def klucz_stripe() -> str:
    plik = os.environ.get("NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK", "")
    if plik and pathlib.Path(plik).is_file():
        return pathlib.Path(plik).read_text(encoding="utf-8").strip()
    raise SystemExit(
        "Nie znalazłem klucza Stripe. Ustaw NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK."
    )


def wywolaj(
    klucz: str, sciezka: str, dane: dict[str, str] | None = None, **zapytanie: str
):  # type: ignore[no-untyped-def]
    adres = f"{API}/{sciezka}"
    if zapytanie:
        adres += "?" + urllib.parse.urlencode(zapytanie)
    ciało = urllib.parse.urlencode(dane).encode() if dane else None
    zad = urllib.request.Request(
        adres, data=ciało, headers={"Authorization": f"Bearer {klucz}"}
    )
    try:
        with urllib.request.urlopen(zad, timeout=30) as odp:
            return json.load(odp)
    except urllib.error.HTTPError as blad:
        tresc = blad.read().decode("utf-8", "replace")[:400]
        raise SystemExit(
            f"Stripe odmówił ({blad.code}) przy {sciezka}: {tresc}"
        ) from blad


def znajdz_produkt(klucz: str, kod: str):  # type: ignore[no-untyped-def]
    """Produkt Nexusa o danym kodzie albo None — rozpoznawany po znaczniku, nie po nazwie."""
    for produkt in wywolaj(klucz, "products", limit="100", active="true")["data"]:
        meta = produkt.get("metadata", {})
        if meta.get("nexus") == ZNACZNIK and meta.get("kod") == kod:
            return produkt
    return None


def cena_po_kluczu(klucz: str, klucz_wyszukiwania: str):  # type: ignore[no-untyped-def]
    """Aktywna cena o kluczu wyszukiwania albo None."""
    wynik = wywolaj(
        klucz,
        "prices",
        **{"lookup_keys[0]": klucz_wyszukiwania, "active": "true", "limit": "1"},
    )
    return wynik["data"][0] if wynik["data"] else None


def zapewnij_produkt(klucz: str, kod: str, nazwa: str, opis: str, na_sucho: bool):  # type: ignore[no-untyped-def]
    istniejacy = znajdz_produkt(klucz, kod)
    if istniejacy:
        print(f"  produkt {kod}: jest ({istniejacy['id']})", file=sys.stderr)
        return istniejacy
    if na_sucho:
        print(f"  produkt {kod}: DO ZAŁOŻENIA — {nazwa}", file=sys.stderr)
        return {"id": f"(nowy:{kod})"}
    produkt = wywolaj(
        klucz,
        "products",
        {
            "name": nazwa,
            "description": opis,
            "metadata[nexus]": ZNACZNIK,
            "metadata[kod]": kod,
        },
    )
    print(f"  produkt {kod}: założony ({produkt['id']})", file=sys.stderr)
    return produkt


def zapewnij_cene(  # type: ignore[no-untyped-def]
    klucz: str, produkt, kwota: int, okres: str, klucz_wyszukiwania: str, na_sucho: bool
) -> None:
    istniejaca = cena_po_kluczu(klucz, klucz_wyszukiwania)
    if istniejaca and istniejaca.get("unit_amount") == kwota:
        print(f"    {klucz_wyszukiwania}: jest ({istniejaca['id']})", file=sys.stderr)
        return
    zmiana = f" (dotąd {istniejaca['unit_amount'] / 100:.2f} zł)" if istniejaca else ""
    if na_sucho or not produkt["id"].startswith("prod_"):
        print(
            f"    {klucz_wyszukiwania}: DO ZAŁOŻENIA — {kwota / 100:.2f} zł brutto{zmiana}",
            file=sys.stderr,
        )
        return
    dane = {
        "product": produkt["id"],
        "currency": "pln",
        "unit_amount": str(kwota),
        "recurring[interval]": INTERWALY[okres],
        "lookup_key": klucz_wyszukiwania,
        "transfer_lookup_key": "true",
        "metadata[nexus]": ZNACZNIK,
    }
    cena = wywolaj(klucz, "prices", dane)
    print(
        f"    {klucz_wyszukiwania}: założona ({cena['id']}, {kwota / 100:.2f} zł brutto){zmiana}",
        file=sys.stderr,
    )


def main() -> int:
    na_sucho = "--na-sucho" in sys.argv
    klucz = klucz_stripe()
    tryb = "TESTOWY" if klucz.startswith(("sk_test_", "rk_test_")) else "PRAWDZIWY"
    print(
        f"Konto Stripe: tryb {tryb}{' — nic nie zakładam' if na_sucho else ''}",
        file=sys.stderr,
    )
    stawka = UstawieniaPlatnosci().stawka_vat
    print(f"Plany (ceny brutto, VAT {stawka}% dodany do kwot netto z katalogu):", file=sys.stderr)
    for plan in KATALOG:
        if plan.bezplatny:
            continue
        produkt = zapewnij_produkt(
            klucz, plan.kod, f"Danaco Nexus — {plan.nazwa}", plan.opis, na_sucho
        )
        for okres in OKRESY:
            zapewnij_cene(
                klucz,
                produkt,
                brutto(plan.cena_gr(okres), stawka),
                okres,
                KLUCZE_CEN[f"{plan.kod}:{okres}"],
                na_sucho,
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
