#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-home/stripe-create-products.py
# Responsibility:   Implements stripe-create-products.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zapewnia w Stripe ceny planów platformy pod kluczami wyszukiwania, których szuka Nexus Home.

Skrypt tylko uruchamia ``nexus_home.payments.prices_stripe.zapewnij_ceny_brutto``, tę samą funkcję, której
używa ``nexus-home-cli subskrypcje-brutto`` (ta komenda zakłada też brakujące ceny, a do tego przenosi
subskrypcje ze starych cen netto). Plany i kwoty netto bierze z katalogu Nexus Home
(``nexus_home/payments/plans.py``), klucze wyszukiwania — z ``KLUCZE_CEN``
(``nexus_<plan>_month_brutto``, ``nexus_<plan>_year_brutto``). Ceny w Stripe są brutto (Stripe Tax wyłączony,
VAT dolicza Nexus Home): kwota netto z katalogu plus VAT ze stawki ``DANACO_NEXUS_1_HOME_PAYMENTS_RATE_VAT``
(domyślnie 23%). Przyrostek ``_brutto`` oddziela je od cen netto Nexus 2.0 na wspólnym koncie Stripe, których
skrypt nie rusza. Cenę z kluczem, który już istnieje z właściwą kwotą, zostawia. Ceny w Stripe nie da się
zmienić: przy innej kwocie zakłada nową cenę i przenosi na nią klucz (``transfer_lookup_key``), a stara
zostaje przy tych, którzy już płacą. Doładowania nie mają cen w Stripe (kwotę składa kasa w locie).

  deploy/stripe-zaloz-produkty.py [--na-sucho]

Uruchamia się interpreterem środowiska Nexus Home (importuje katalog planów). Klucz bierze wyłącznie
z pliku wskazanego przez `DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE` — tego samego, który czyta Nexus Home;
pliki innych produktów nie są zapasem.
"""

from __future__ import annotations

import asyncio
import sys

from nexus_home.payments.client import BladStripe
from nexus_home.payments.configuration import UstawieniaPlatnosci
from nexus_home.payments.prices_stripe import KlientCenStripe, zapewnij_ceny_brutto


def wypisz(wiersz: str) -> None:
    print(wiersz, file=sys.stderr)


async def zaloz(na_sucho: bool) -> int:
    ustawienia = UstawieniaPlatnosci()
    if not ustawienia.skonfigurowane:
        wypisz("Nie znalazłem klucza Stripe. Ustaw DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE.")
        return 1
    klient = KlientCenStripe(ustawienia)
    try:
        tryb = "TESTOWY" if ustawienia.tryb_probny else "PRAWDZIWY"
        wypisz(f"Konto Stripe: tryb {tryb}{' — nic nie zakładam' if na_sucho else ''}")
        wypisz(f"Plany (ceny brutto, VAT {ustawienia.stawka_vat}% dodany do kwot netto z katalogu):")
        await zapewnij_ceny_brutto(klient, ustawienia, not na_sucho, wypisz)
    except BladStripe as blad:
        wypisz(f"Stripe odmówił: {blad}")
        return 1
    finally:
        await klient.zamknij()
    return 0


def main() -> int:
    return asyncio.run(zaloz("--na-sucho" in sys.argv))


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
