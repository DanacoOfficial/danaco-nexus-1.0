# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/events.py
# Responsibility:   Implements events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Obsługa zdarzeń webhooka Stripe: zapis w dzienniku, idempotencja, zmiana stanu.

Kolejność jest stała: najpierw zdarzenie trafia do tabeli ``platnosci_zdarzenia``
(klucz główny to identyfikator zdarzenia Stripe), dopiero potem zmieniany jest stan
subskrypcji albo faktur. Powtórne doręczenie tego samego zdarzenia – a Stripe
ponawia doręczenia – kończy się rozpoznaniem duplikatu i odpowiedzią bez zmian.

Konto Stripe jest wspólne dla kilku produktów Danaco, więc webhook dostaje także faktury,
subskrypcje i sesje zakupu innych produktów. Zdarzenie, którego nie da się przypisać do
konta Nexus Home, zostaje w dzienniku ze stanem ``pominiete`` i niczego nie zmienia.

Zdarzenie, którego przetworzenie się nie udało (``blad``) albo przerwało (``przyjete`` lub
``w_toku`` bez końca — restart procesu), nie ginie: przejmuje je ponowne doręczenie Stripe
albo ``nexus-home-cli platnosci ponow`` (``ponow_zdarzenia``, uruchamiane cyklicznie). Przejęcie jest
atomowe — dwa równoległe doręczenia nie przetwarzają zdarzenia dwa razy — a skutki są
idempotentne: przydział kredytów raz na obiekt Stripe (``kredyty.przydziel(klucz_stripe=…)``),
stan subskrypcji tylko ze zdarzenia nie starszego niż ostatnio zastosowane. Po ``PROBY_MAX``
nieudanych próbach zdarzenie jest ``porzucone`` — pokazuje je diagnostyka.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError

from nexus_home import account_directory
from nexus_home.db import Database, utcnow
from nexus_home.payments import credits as kredyty
from nexus_home.payments import notifications as powiadomienia
from nexus_home.payments.configuration import UstawieniaPlatnosci
from nexus_home.payments.model import STATUSY_UPRAWNIAJACE, Subskrypcja, ZdarzenieStripe
from nexus_home.payments.plans import PLAN_DOMYSLNY, obecny_kod, plan_dla_ceny, pozycja_katalogu
from nexus_home.payments.services import (
    _identyfikator,
    _plan_subskrypcji,
    _starsze_niz_zastosowane,
    subskrypcja_uzytkownika,
    zapisz_fakture,
    zastosuj_subskrypcje,
    zmien_rekord_subskrypcji,
)

logger = logging.getLogger(__name__)


class PlanNieustalony(RuntimeError):
    """Opłacona faktura subskrypcji nie wskazuje planu, a rekord ma jeszcze plan domyślny."""


#: Stany dziennika zdarzeń.
STAN_PRZYJETE = "przyjete"
STAN_W_TOKU = "w_toku"
STAN_PRZETWORZONE = "przetworzone"
STAN_POMINIETE = "pominiete"
STAN_BLAD = "blad"
STAN_PORZUCONE = "porzucone"
#: Po tylu nieudanych próbach zdarzenie przestaje wracać i czeka na człowieka.
PROBY_MAX = 8
#: Zdarzenie przyjęte albo w toku, które nie skończyło się przez tyle czasu, jest osierocone:
#: proces, który je przetwarzał, przestał działać.
OSIEROCONE_PO = timedelta(minutes=10)
#: Co tyle sekund każdy proces usługi ponawia zdarzenia z błędem i osierocone (przejęcie jest atomowe).
PONAWIANIE_CO_S = 300.0
#: Przerwa przed kolejną próbą ponowienia po ``n`` nieudanych (minuty).
PRZERWY_MIN = (1, 5, 15, 60, 180, 360, 720)
#: Ile zdarzeń ponawia jedno uruchomienie ``ponow_zdarzenia``.
PACZKA = 20

ZDARZENIA_NIEUDANEJ_PLATNOSCI = ("invoice.payment_failed", "invoice.payment_action_required")

OBSLUGIWANE = (
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
    "invoice.payment_action_required",
    "invoice.upcoming",
)


def _wskazania_konta(obiekt: dict[str, Any]) -> list[str]:
    """Oznaczenia konta, które kasa Nexusa zapisuje w obiektach Stripe, w kolejności ważności.

    Sesja zakupu i subskrypcja niosą ``metadata.uzytkownik``, sesja także
    ``client_reference_id``. Faktury subskrypcji nie mają metadanych konta: Stripe kopiuje
    metadane subskrypcji do ``subscription_details`` (API do 2025-02-24) albo
    ``parent.subscription_details`` (od 2025-03-31).
    """
    szczegoly = (obiekt.get("subscription_details"), (obiekt.get("parent") or {}).get("subscription_details"))
    kandydaci = [
        (obiekt.get("metadata") or {}).get("uzytkownik"),
        obiekt.get("client_reference_id"),
        *(((wpis or {}).get("metadata") or {}).get("uzytkownik") for wpis in szczegoly),
    ]
    return [str(kandydat).strip() for kandydat in kandydaci if kandydat and str(kandydat).strip()]


async def _uzytkownik(database: Database, obiekt: dict[str, Any]) -> str:
    """Konto Nexusa, którego dotyczy obiekt Stripe; pusty napis, gdy obiekt nie jest Nexusa.

    Rozstrzyga oznaczenie konta z metadanych albo klient Stripe zapisany w
    ``platnosci_subskrypcje`` (kasa zakłada go przed każdą sesją zakupu). Oznaczenie, które
    nie wskazuje konta Nexusa, jest pomijane: pole ``client_reference_id`` ustawiają też inne
    produkty na wspólnym koncie Stripe. Zdarzenia bez takiego powiązania nie przypisujemy
    żadnemu kontu — dostałoby faktury i kredyty cudzych klientów.
    """
    klient_id = _identyfikator(obiekt.get("customer"))
    for nazwa in _wskazania_konta(obiekt):
        konto = await _wlasciciel_konta(database, nazwa)
        if konto is None:
            continue
        # Metadane na wspólnym koncie Stripe może wpisać każdy produkt, także cudzy UUID konta:
        # oznaczenie wskazuje konto tylko razem z klientem Stripe, którego kasa Nexusa przypisała temu kontu.
        if not await _klient_konta(database, str(konto), klient_id):
            continue
        return str(konto)
    if not klient_id:
        return ""
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.stripe_customer_id == klient_id))
    if rekord is None or await _wlasciciel_konta(database, rekord.uzytkownik) is None:
        return ""
    return rekord.uzytkownik


async def _klient_konta(database: Database, konto: str, klient_id: str) -> bool:
    """Czy zdarzenie klienta ``klient_id`` może dotyczyć tego konta.

    Konto z zapisanym klientem Stripe przyjmuje wyłącznie jego zdarzenia. Konto bez zapisanego klienta
    (zdarzenie bywa doręczone, zanim odpowiedź kasy albo powrót z kasy zapisze klienta, a faktura przed
    subskrypcją) przyjmuje klienta ze zdarzenia tylko wtedy, gdy ten klient nie jest zapisany przy innym
    koncie Nexus Home; zdarzenie bez klienta nie przyjmuje żadne konto. Obcy produkt na wspólnym koncie
    Stripe z UUID konta w metadanych i klientem już przypisanym do innego konta nigdy nie zmienia tego konta.
    """
    if not klient_id:
        return False
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == konto))
        zapisany = rekord.stripe_customer_id if rekord is not None else ""
        if zapisany:
            return zapisany == klient_id
        inny = await session.scalar(
            select(Subskrypcja.id).where(
                Subskrypcja.stripe_customer_id == klient_id, Subskrypcja.uzytkownik != konto
            )
        )
    return inny is None


def _uuid_konta(nazwa: str) -> uuid.UUID | None:
    """Identyfikator konta w zapisie kasy Nexusa (``str(uuid)``, z łącznikami).

    ``uuid.UUID`` przyjmuje też 32 znaki szesnastkowe bez łączników, a w tej postaci inne
    produkty na wspólnym koncie Stripe zapisują własne identyfikatory użytkowników.
    """
    try:
        wartosc = uuid.UUID(nazwa)
    except ValueError:
        return None
    return wartosc if str(wartosc) == nazwa else None


async def _wlasciciel_konta(database: Database, uzytkownik: str) -> uuid.UUID | None:
    """Konto Nexus Home, do którego należą kredyty; ``None``, gdy oznaczenie go nie wskazuje.

    Uznawane jest wyłącznie oznaczenie UUID konta; adres e-mail ani inny identyfikator nie wskazuje konta.
    """
    konto = _uuid_konta((uzytkownik or "").strip().lower())
    if konto is None:
        return None
    # Sama postać identyfikatora nie wystarcza: inne produkty na wspólnym koncie Stripe
    # też zapisują w ``client_reference_id`` identyfikatory UUID. Konto musi istnieć.
    async with database.session() as session:
        istnieje = await account_directory.konto(session, konto)
    return konto if istnieje is not None else None


def _ceny_obiektu(obiekt: dict[str, Any]) -> list[Any]:
    """Ceny pozycji subskrypcji albo faktury: obiekt ceny albo sam identyfikator (nowsze API)."""
    ceny: list[Any] = []
    for pole in ("items", "lines"):
        for wpis in ((obiekt.get(pole) or {}).get("data")) or []:
            linia = wpis or {}
            ceny.append(
                linia.get("price") or ((linia.get("pricing") or {}).get("price_details") or {}).get("price")
            )
    return [cena for cena in ceny if cena]


async def _plan_ceny(database: Database, ustawienia: UstawieniaPlatnosci, cena: Any) -> str:
    """Plan ceny: po kluczu wyszukiwania, a gdy go nie ma — po zapamiętanym identyfikatorze."""
    klucz = str(cena.get("lookup_key") or "") if isinstance(cena, dict) else ""
    rozpoznany = (
        ustawienia.plan_dla_klucza(klucz) if klucz else await plan_dla_ceny(database, _identyfikator(cena))
    )
    return rozpoznany[0] if rozpoznany else ""


POMINIETE_OBCE = "Obce zdarzenie: brak konta Nexusa w metadanych i nieznany klient Stripe."
POMINIETE_CENA_NEXUSA = "Cena z cennika Nexusa, ale bez konta Nexusa w metadanych ani znanego klienta Stripe."


async def _powod_pominiecia(
    database: Database, ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any]
) -> str:
    """Opis pominiętego zdarzenia bez konta Nexusa do dziennika zdarzeń.

    Cena z cennika Nexusa świadczy, że to sprzedaż Nexusa, ale nie mówi, czyja — takie
    zdarzenie (np. subskrypcja założona ręcznie w panelu Stripe) wymaga wyjaśnienia.
    """
    for cena in _ceny_obiektu(obiekt):
        if await _plan_ceny(database, ustawienia, cena):
            return POMINIETE_CENA_NEXUSA
    return POMINIETE_OBCE


async def _dopisz_doladowanie(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    metadane: dict[str, Any],
) -> None:
    """Dopisuje kredyty z opłaconego doładowania kwotą (przedłużenie dostępu).

    Warunkiem jest potwierdzona wpłata: sesja Checkout w trybie ``payment`` bywa zamknięta
    także wtedy, gdy płatność jeszcze się nie rozliczyła. Liczbę kredytów wylicza serwer
    z wpłaconej sumy. Metadane niosą już wynik przeliczenia, ale liczymy go tu ponownie z kwoty —
    metadane sesji Checkout pochodzą z naszego żądania, jednak to wpłata jest faktem.
    """
    if str(obiekt.get("payment_status") or "") not in ("paid", "no_payment_required"):
        logger.info("Doładowanie bez potwierdzonej wpłaty – kredytów nie dopisuję.")
        return
    konto = await _wlasciciel_konta(database, uzytkownik)
    if konto is None:
        logger.warning("Nie rozpoznano konta %r przy doładowaniu — kredyty nie dopisane.", uzytkownik)
        return
    # Stripe pobiera kwotę brutto (netto z cennika doładowań i VAT ze stawki z konfiguracji);
    # kredyty liczy się od kwoty netto, której ta wpłata odpowiada. Wpłata spoza cennika nie daje kredytów.
    kwota = obiekt.get("amount_total") or obiekt.get("amount_subtotal") or metadane.get("kwota_brutto_gr")
    kwota_brutto_gr = int(str(kwota or "0") or 0)
    kwota_gr = kredyty.kwota_netto_z_brutto(kwota_brutto_gr, ustawienia.stawka_vat)
    ile = kredyty.kredyty_za_kwote(kwota_gr)
    if ile <= 0:
        logger.warning(
            "Wpłata %s gr brutto nie odpowiada cennikowi doładowań — nic nie dopisuję.", kwota_brutto_gr
        )
        return
    # Klucz sesji zakupu: ponowione zdarzenie nie dopisze kredytów drugi raz.
    klucz = _identyfikator(obiekt) or None
    saldo = await kredyty.przydziel(database, konto, ile, "zakup", "Przedłużenie dostępu", klucz)
    logger.info("Doładowanie %s gr → %s kredytów na koncie %s; saldo: %s", kwota_gr, ile, konto, saldo)
    await powiadomienia.doladowanie(database, konto, obiekt)


async def _plan_z_faktury(
    database: Database, ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any], rekord: Subskrypcja
) -> str:
    """Plan opłacony fakturą; pusty napis, gdy faktura go nie wskazuje.

    Kolejno: cena pozycji (``_plan_ceny``), potem — dla faktury odnowienia
    tej samej subskrypcji — plan zapisany w bazie, bo metadane subskrypcji zostają z zakupu
    i po zmianie planu w portalu wskazują plan poprzedni; na końcu metadane subskrypcji
    (``subscription_details`` albo ``parent.subscription_details``), zgodne z planem przy zakupie.
    """
    for wpis in ((obiekt.get("lines") or {}).get("data")) or []:
        linia = wpis or {}
        kwota = linia.get("amount")
        if isinstance(kwota, int | float) and kwota < 0:
            # Zwrot za niewykorzystany czas poprzedniego planu przy zmianie planu.
            continue
        cena = linia.get("price") or ((linia.get("pricing") or {}).get("price_details") or {}).get("price")
        plan = await _plan_ceny(database, ustawienia, cena) if cena else ""
        if plan:
            return plan
    odnowienie = str(obiekt.get("billing_reason") or "") not in ("", "subscription_create")
    subskrypcja = rekord.stripe_subscription_id
    ta_sama = bool(subskrypcja) and subskrypcja == _subskrypcja_faktury(obiekt)
    if odnowienie and ta_sama and pozycja_katalogu(rekord.plan_kod) is not None:
        return rekord.plan_kod
    rodzic = obiekt.get("parent") or {}
    for szczegoly in (obiekt.get("subscription_details"), rodzic.get("subscription_details")):
        plan = obecny_kod(str(((szczegoly or {}).get("metadata") or {}).get("plan") or ""))
        if plan:
            return plan
    return ""


def _subskrypcja_faktury(obiekt: dict[str, Any]) -> str:
    """Identyfikator subskrypcji, z której wystawiono fakturę.

    Do wersji API 2025-02-24 Stripe podawał go w ``invoice.subscription``; od wersji
    2025-03-31 („basil”) pole zniknęło, a identyfikator stoi w
    ``invoice.parent.subscription_details.subscription``. Konto Stripe Nexusa pracuje na
    wersji nowszej (webhook dostaje zdarzenia w wersji konta), więc bez drugiej ścieżki
    żadna opłacona faktura subskrypcji nie dawała przydziału.
    """
    bezposrednio = obiekt.get("subscription")
    if bezposrednio:
        return bezposrednio if isinstance(bezposrednio, str) else str((bezposrednio or {}).get("id", ""))
    szczegoly = (obiekt.get("parent") or {}).get("subscription_details") or {}
    wartosc = szczegoly.get("subscription")
    if isinstance(wartosc, dict):
        return str(wartosc.get("id", ""))
    return str(wartosc or "")


def _czas_zdarzenia(zdarzenie: dict[str, Any]) -> datetime | None:
    """Czas utworzenia zdarzenia w Stripe (``created``, sekundy od epoki)."""
    wartosc = zdarzenie.get("created")
    if isinstance(wartosc, bool) or not isinstance(wartosc, int | float):
        return None
    return datetime.fromtimestamp(int(wartosc), UTC)


async def _checkout_zakonczony(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Powiązanie konta z klientem Stripe po opłaceniu sesji Checkout.

    Pełny stan subskrypcji przynosi zdarzenie ``customer.subscription.created``;
    tutaj zapisywane są wyłącznie powiązania i wybrany plan — plan tylko wtedy, gdy
    sesja nie jest starsza od ostatniej zmiany subskrypcji. Porównanie i zapis idą pod
    blokadą wiersza, a UPDATE obejmuje tylko te pola: równoległy zapis pełnego stanu
    (webhook subskrypcji, powrót z kasy) zachowuje status i okres.
    """
    metadane = obiekt.get("metadata") or {}
    # Doładowanie kwotą to jednorazowy zakup: nie zakłada ani nie zmienia subskrypcji,
    # dopisuje kredyty i na tym kończy.
    if metadane.get("doladowanie"):
        await _dopisz_doladowanie(database, ustawienia, uzytkownik, obiekt, metadane)
        return
    # Pakietów kredytów nie ma w sprzedaży i żadnego nie sprzedano. Sesja z pakietem niczego
    # nie dopisuje ani nie rusza subskrypcji; ostrzeżenie niesie to, czego trzeba do wyjaśnienia.
    if metadane.get("pakiet"):
        logger.warning(
            "Sesja Stripe %s (konto %r, pakiet %r, kwota %s gr, płatność %s): pakiety kredytów "
            "wycofane 28.09.2026 — kredytów nie dopisuję. Opłaconą sesję trzeba wyjaśnić ręcznie.",
            obiekt.get("id"),
            uzytkownik,
            metadane.get("pakiet"),
            obiekt.get("amount_total"),
            obiekt.get("payment_status"),
        )
        return
    kiedy = _czas_zdarzenia(zdarzenie)
    klient_id = _identyfikator(obiekt.get("customer"))
    subskrypcja_id = _identyfikator(obiekt.get("subscription"))

    def powiaz(rekord: Subskrypcja) -> bool:
        if klient_id:
            rekord.stripe_customer_id = klient_id
        if subskrypcja_id:
            rekord.stripe_subscription_id = subskrypcja_id
        if not _starsze_niz_zastosowane(rekord, kiedy):
            rekord.plan_kod = obecny_kod(str(metadane.get("plan") or rekord.plan_kod)) or PLAN_DOMYSLNY
            rekord.okres = str(metadane.get("okres") or rekord.okres)
        return True

    await zmien_rekord_subskrypcji(database, uzytkownik, powiaz)


async def _subskrypcja_zmieniona(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> bool:
    """Zapis nowego stanu subskrypcji (utworzenie, zmiana planu, rezygnacja).

    ``False``, gdy zdarzenie jest starsze od ostatnio zastosowanego — stan zostaje. O tym
    rozstrzyga odczyt pod blokadą wiersza, w tej samej transakcji co zapis.
    """
    rekord, zastosowano = await zastosuj_subskrypcje(
        database, ustawienia, uzytkownik, obiekt, _czas_zdarzenia(zdarzenie), tylko_nowsze=True
    )
    if not zastosowano:
        logger.info(
            "Zdarzenie Stripe %s (%s) starsze od ostatnio zastosowanego — stan subskrypcji bez zmian.",
            zdarzenie.get("id"),
            zdarzenie.get("type"),
        )
        return False
    konto = await _wlasciciel_konta(database, uzytkownik)
    if konto is not None and rekord.anuluj_na_koniec and rekord.status in STATUSY_UPRAWNIAJACE:
        await powiadomienia.rezygnacja(
            database, konto, rekord.stripe_subscription_id, rekord.plan_kod, rekord.okres_do
        )
    elif (
        konto is not None
        and not rekord.anuluj_na_koniec
        and rekord.status in STATUSY_UPRAWNIAJACE
        and ((zdarzenie.get("data") or {}).get("previous_attributes") or {}).get("cancel_at_period_end")
        is True
    ):
        await powiadomienia.wznowienie(
            database, konto, rekord.stripe_subscription_id, rekord.plan_kod, rekord.okres_do
        )
    return True


async def _subskrypcja_usunieta(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zakończenie subskrypcji – konto wraca do planu bezpłatnego.

    Stan „anulowana”, plan bezpłatny i pusty okres zapisuje ``zastosuj_subskrypcje`` w tej samej
    transakcji pod blokadą wiersza, w której sprawdza kolejność zdarzeń — nic go potem nie cofa.
    """
    rozpoznany = await _plan_subskrypcji(database, ustawienia, obiekt)
    plan_kod = (
        rozpoznany[0] if rozpoznany else obecny_kod(str((obiekt.get("metadata") or {}).get("plan") or ""))
    )
    zastosowano = await _subskrypcja_zmieniona(
        database, ustawienia, uzytkownik, {**obiekt, "status": "canceled"}, zdarzenie
    )
    konto = await _wlasciciel_konta(database, uzytkownik)
    # Subskrypcja, która nigdy nie została opłacona (incomplete_expired), nie kończy żadnego planu.
    if (
        zastosowano
        and konto is not None
        and plan_kod
        and str(obiekt.get("status") or "canceled") == "canceled"
    ):
        await powiadomienia.koniec_planu(database, konto, _identyfikator(obiekt), plan_kod)


async def _faktura(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zapis faktury i — przy opłaconej fakturze subskrypcji — przydział kredytów okresu.

    Przydział wiążemy z opłaconą fakturą, a nie ze zmianą subskrypcji: faktura przychodzi
    raz na okres rozliczeniowy i tylko wtedy, gdy pieniądze naprawdę wpłynęły.
    """
    await zapisz_fakture(database, uzytkownik, obiekt)
    subskrypcja = _subskrypcja_faktury(obiekt)
    if subskrypcja and zdarzenie.get("type") in ZDARZENIA_NIEUDANEJ_PLATNOSCI:
        await _powiadom_o_nieudanej_platnosci(database, ustawienia, uzytkownik, obiekt, zdarzenie)
        return
    if str(obiekt.get("status") or "") != "paid" or not subskrypcja:
        return
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    # Rekord w bazie jest tylko rezerwą: faktura bywa doręczona przed zdarzeniem subskrypcji,
    # a do tego czasu rekord ma plan domyślny. Zamiast przydziału planu bezpłatnego za opłaconą fakturę
    # zdarzenie kończy się błędem i wraca przy ponowieniu, gdy zdarzenie subskrypcji ustawi plan.
    plan_kod = await _plan_z_faktury(database, ustawienia, obiekt, rekord)
    if not plan_kod and rekord.plan_kod != PLAN_DOMYSLNY:
        plan_kod = rekord.plan_kod
    if not plan_kod:
        raise PlanNieustalony(
            f"Faktura {_identyfikator(obiekt)}: plan nieustalony, przydział po zdarzeniu subskrypcji."
        )
    pozycja = pozycja_katalogu(plan_kod)
    konto = await _wlasciciel_konta(database, uzytkownik)
    klucz = _identyfikator(obiekt)
    if pozycja is None or konto is None or not klucz:
        logger.warning(
            "Faktura %s: nie rozpoznano planu %r albo konta %r — bez przydziału.", klucz, plan_kod, uzytkownik
        )
        return
    okres_faktury = await _okres_faktury(database, ustawienia, obiekt, rekord)
    pelny = pozycja.kredyty_za_okres(okres_faktury)
    okres_rozliczenia = _okres_rozliczenia(obiekt, subskrypcja)
    powod = str(obiekt.get("billing_reason") or "")
    if powod == "subscription_update":
        # Zmiana planu w trakcie okresu daje tylko brakującą część przydziału nowego planu:
        # przełączanie planów tam i z powrotem (dopłata z salda klienta) nie dokłada kredytów.
        juz = pelny
        if okres_rozliczenia:
            juz = await kredyty.przydzielone_w_okresie(database, konto, okres_rozliczenia)
        ile = pelny - juz
    elif powod in ("", "subscription_create", "subscription_cycle"):
        ile = pelny
    else:
        logger.warning("Faktura %s (%s) nie daje przydziału planu.", klucz, powod)
        ile = 0
    # Przydział raz na fakturę: ponowione zdarzenie i drugie zdarzenie o tej samej fakturze
    # nie dopisują kredytów drugi raz.
    saldo = await kredyty.przydziel_okres_planu(database, konto, pozycja.nazwa, ile, klucz, okres_rozliczenia)
    logger.info("Faktura %s planu %s: przydział %s kredytów, saldo %s", klucz, plan_kod, max(ile, 0), saldo)
    if powod in ("", "subscription_create", "subscription_update"):
        await powiadomienia.zakup_planu(database, konto, obiekt, plan_kod, okres_faktury)
    elif powod == "subscription_cycle":
        await powiadomienia.odnowienie_planu(database, konto, obiekt, plan_kod)


async def _powiadom_o_nieudanej_platnosci(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Wiadomość o fakturze subskrypcji, której Stripe nie pobrał albo która czeka na potwierdzenie banku."""
    konto = await _wlasciciel_konta(database, uzytkownik)
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    plan_kod = await _plan_z_faktury(database, ustawienia, obiekt, rekord) or rekord.plan_kod
    if konto is None or pozycja_katalogu(plan_kod) is None:
        logger.warning(
            "Nieudana płatność %s: nie rozpoznano konta albo planu — bez wiadomości.", obiekt.get("id")
        )
        return
    await powiadomienia.platnosc_nieudana(
        database,
        konto,
        obiekt,
        plan_kod,
        rekord.okres_do,
        wymaga_potwierdzenia=zdarzenie.get("type") == "invoice.payment_action_required",
    )


def _okres_rozliczenia(obiekt: dict[str, Any], subskrypcja: str) -> str:
    """Klucz okresu rozliczenia faktury: subskrypcja i koniec okresu jej pozycji (pusty, gdy brak)."""
    konce = [
        int(((wpis or {}).get("period") or {}).get("end") or 0)
        for wpis in ((obiekt.get("lines") or {}).get("data")) or []
        if not (isinstance((wpis or {}).get("amount"), int | float) and (wpis or {})["amount"] < 0)
    ]
    koniec = max(konce, default=0)
    return f"{subskrypcja}:{koniec}" if koniec else ""


async def _okres_faktury(
    database: Database, ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any], rekord: Subskrypcja
) -> str:
    """Okres opłacony fakturą (``miesiac`` albo ``rok``): z ceny pozycji, metadanych albo bazy."""
    for cena in _ceny_obiektu(obiekt):
        if isinstance(cena, dict) and (cena.get("recurring") or {}).get("interval"):
            return "rok" if cena["recurring"]["interval"] == "year" else "miesiac"
        klucz = str(cena.get("lookup_key") or "") if isinstance(cena, dict) else ""
        if klucz:
            rozpoznany = ustawienia.plan_dla_klucza(klucz)
        else:
            rozpoznany = await plan_dla_ceny(database, _identyfikator(cena))
        if rozpoznany:
            return rozpoznany[1]
    rodzic = obiekt.get("parent") or {}
    for szczegoly in (obiekt.get("subscription_details"), rodzic.get("subscription_details")):
        okres = str(((szczegoly or {}).get("metadata") or {}).get("okres") or "")
        if okres in ("miesiac", "rok"):
            return okres
    return rekord.okres if rekord.okres in ("miesiac", "rok") else "miesiac"


async def _zapowiedz(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zapowiedź nadchodzącego odnowienia: wiadomość z kwotą i dniem pobrania opłaty, bez zmiany stanu.

    Faktura z ``invoice.upcoming`` nie ma identyfikatora: to podgląd, nie faktura, więc nie
    trafia do ``platnosci_faktury``. Wiadomość idzie tylko przy rozpoznanej subskrypcji planu
    i koncie Nexus Home; jej klucz (subskrypcja i termin) chroni przed powtórzeniem zdarzenia.
    """
    subskrypcja = _subskrypcja_faktury(obiekt)
    konto = await _wlasciciel_konta(database, uzytkownik)
    if not subskrypcja or konto is None:
        return
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    plan_kod = await _plan_z_faktury(database, ustawienia, obiekt, rekord)
    if pozycja_katalogu(plan_kod) is None:
        logger.warning("Zapowiedź odnowienia %s: nie rozpoznano planu — bez wiadomości.", subskrypcja)
        return
    okres = await _okres_faktury(database, ustawienia, obiekt, rekord)
    await powiadomienia.zapowiedz_odnowienia(database, konto, obiekt, subskrypcja, plan_kod, okres)


OBSLUGA = {
    "checkout.session.completed": _checkout_zakonczony,
    # Płatność odroczona (na przykład przelew) rozlicza się po zamknięciu sesji: dopiero to zdarzenie
    # niesie payment_status=paid, więc doładowanie dostaje kredyty tutaj.
    "checkout.session.async_payment_succeeded": _checkout_zakonczony,
    "customer.subscription.created": _subskrypcja_zmieniona,
    "customer.subscription.updated": _subskrypcja_zmieniona,
    "customer.subscription.deleted": _subskrypcja_usunieta,
    "invoice.paid": _faktura,
    "invoice.payment_failed": _faktura,
    "invoice.payment_action_required": _faktura,
    "invoice.upcoming": _zapowiedz,
}


async def _zapisz_zdarzenie(database: Database, zdarzenie: dict[str, Any]) -> bool:
    """Zapisuje zdarzenie w dzienniku jako podjęte. ``False`` = zdarzenie już było."""
    try:
        async with database.session() as session:
            session.add(
                ZdarzenieStripe(
                    id=str(zdarzenie.get("id", ""))[:64],
                    typ=str(zdarzenie.get("type", ""))[:60],
                    ladunek=zdarzenie,
                    proby=1,
                    podjete_at=utcnow(),
                )
            )
    except IntegrityError:
        return False
    return True


def _do_przejecia(teraz: datetime) -> Any:
    """Warunek zdarzenia, które wolno przejąć: z błędem albo osierocone, w limicie prób."""
    prog = teraz - OSIEROCONE_PO
    return and_(
        ZdarzenieStripe.proby < PROBY_MAX,
        or_(
            ZdarzenieStripe.status == STAN_BLAD,
            and_(
                ZdarzenieStripe.status.in_((STAN_PRZYJETE, STAN_W_TOKU)),
                func.coalesce(ZdarzenieStripe.podjete_at, ZdarzenieStripe.otrzymane_at) < prog,
            ),
        ),
    )


async def _przejmij(database: Database, identyfikator: str) -> bool:
    """Atomowo przejmuje zdarzenie do ponownego przetworzenia; ``False`` — nie ma czego przejąć.

    Jedna instrukcja ``UPDATE … WHERE`` rozstrzyga wyścig: z dwóch równoległych doręczeń
    (albo doręczenia i ponowienia z wiersza poleceń) zdarzenie dostaje dokładnie jedno. Zdarzenie
    przetworzone, pominięte, porzucone albo właśnie przetwarzane zostaje, jak jest.
    """
    teraz = utcnow()
    async with database.session() as session:
        wynik = await session.execute(
            update(ZdarzenieStripe)
            .where(ZdarzenieStripe.id == identyfikator, _do_przejecia(teraz))
            .values(status=STAN_W_TOKU, proby=ZdarzenieStripe.proby + 1, podjete_at=teraz)
        )
    return (wynik.rowcount or 0) == 1


async def _oznacz(
    database: Database, identyfikator: str, status: str, blad: str = "", bez_ladunku: bool = False
) -> None:
    """Zamyka wpis w dzienniku zdarzeń (stan przetwarzania).

    ``bez_ladunku`` czyści zapisany ładunek: zdarzenie innego produktu na wspólnym koncie
    Stripe niesie dane jego klientów (adresy, kwoty), których Nexus nie potrzebuje i nie
    powinien przechowywać. Do rozpoznania duplikatu wystarczą identyfikator i typ.
    Błąd po ostatniej dozwolonej próbie zamyka zdarzenie jako porzucone.
    """
    async with database.session() as session:
        rekord = await session.get(ZdarzenieStripe, identyfikator)
        if rekord is not None:
            if status == STAN_BLAD and int(rekord.proby or 0) >= PROBY_MAX:
                status = STAN_PORZUCONE
                logger.warning(
                    "Zdarzenie Stripe %s (%s) porzucone po %d próbach: %s",
                    identyfikator,
                    rekord.typ,
                    rekord.proby,
                    blad[:300],
                )
            rekord.status = status
            rekord.blad = blad[:2000]
            rekord.przetworzone_at = utcnow()
            if bez_ladunku:
                rekord.ladunek = {}


async def wlasciciel_zdarzenia(database: Database, zdarzenie: dict[str, Any]) -> uuid.UUID | None:
    """Konto, którego dotyczy zdarzenie Stripe (do działań po zmianie planu)."""
    obiekt = (zdarzenie.get("data") or {}).get("object") or {}
    return await _wlasciciel_konta(database, await _uzytkownik(database, dict(obiekt)))


async def przyjmij_zdarzenie(
    database: Database, ustawienia: UstawieniaPlatnosci, zdarzenie: dict[str, Any]
) -> dict[str, Any]:
    """Przetwarza zdarzenie webhooka idempotentnie i zwraca odpowiedź dla Stripe.

    Ponowne doręczenie zdarzenia z błędem albo osieroconego przetwarza je jeszcze raz;
    każde inne powtórzenie kończy się odpowiedzią „duplikat” bez zmian.
    """
    identyfikator = str(zdarzenie.get("id", ""))[:64]
    typ = str(zdarzenie.get("type", ""))
    if not await _zapisz_zdarzenie(database, zdarzenie) and not await _przejmij(database, identyfikator):
        return {"otrzymano": True, "duplikat": True, "typ": typ}
    return await _przetworz(database, ustawienia, zdarzenie)


async def _przetworz(
    database: Database, ustawienia: UstawieniaPlatnosci, zdarzenie: dict[str, Any]
) -> dict[str, Any]:
    """Przetworzenie zdarzenia już podjętego w dzienniku (pierwsze albo przejęte)."""
    identyfikator = str(zdarzenie.get("id", ""))[:64]
    typ = str(zdarzenie.get("type", ""))
    obsluga = OBSLUGA.get(typ)
    if obsluga is None:
        await _oznacz(database, identyfikator, STAN_POMINIETE, bez_ladunku=True)
        return {"otrzymano": True, "obsluzone": False, "typ": typ}
    obiekt = dict((zdarzenie.get("data") or {}).get("object") or {})
    try:
        uzytkownik = await _uzytkownik(database, obiekt)
        if not uzytkownik:
            powod = await _powod_pominiecia(database, ustawienia, obiekt)
            # Obcych zdarzeń na wspólnym koncie jest wiele; ostrzeżenie tylko przy cenie Nexusa.
            poziom = logging.INFO if powod == POMINIETE_OBCE else logging.WARNING
            logger.log(poziom, "Zdarzenie Stripe %s (%s) pominięte: %s", identyfikator, typ, powod)
            await _oznacz(database, identyfikator, STAN_POMINIETE, powod, bez_ladunku=powod == POMINIETE_OBCE)
            return {"otrzymano": True, "obsluzone": False, "typ": typ}
        await obsluga(database, ustawienia, uzytkownik, obiekt, zdarzenie)
    except Exception as blad:
        logger.exception("Nie udało się przetworzyć zdarzenia Stripe %s (%s)", identyfikator, typ)
        await _oznacz(database, identyfikator, STAN_BLAD, str(blad))
        raise
    await _oznacz(database, identyfikator, STAN_PRZETWORZONE)
    return {"otrzymano": True, "obsluzone": True, "typ": typ}


def _termin_minal(rekord: ZdarzenieStripe, teraz: datetime) -> bool:
    """Czy zdarzenie z błędem odczekało przerwę po ostatniej próbie (osierocone — zawsze)."""
    if rekord.status != STAN_BLAD:
        return True
    proby = max(int(rekord.proby or 0), 1)
    przerwa = timedelta(minutes=PRZERWY_MIN[min(proby, len(PRZERWY_MIN)) - 1])
    ostatnia = rekord.podjete_at or rekord.otrzymane_at
    return ostatnia is None or ostatnia + przerwa <= teraz


async def ponow_zdarzenia(
    database: Database, ustawienia: UstawieniaPlatnosci | None = None
) -> dict[str, int]:
    """Zdarzenia z błędem i osierocone przetwarza jeszcze raz (``nexus-home-cli platnosci ponow``).

    Ładunek zdarzenia leży w dzienniku, więc ponowienie nie potrzebuje Stripe. Zdarzenie z błędem
    czeka przed kolejną próbą przerwę z ``PRZERWY_MIN``.
    """
    from nexus_home.payments.configuration import ustawienia_platnosci

    ustawienia = ustawienia or ustawienia_platnosci()
    teraz = utcnow()
    async with database.session() as session:
        kandydaci = list(
            (
                await session.scalars(
                    select(ZdarzenieStripe)
                    .where(_do_przejecia(teraz))
                    .order_by(ZdarzenieStripe.otrzymane_at)
                    .limit(PACZKA)
                )
            ).all()
        )
    wynik = {"przetworzone": 0, "bledy": 0}
    for rekord in kandydaci:
        if not _termin_minal(rekord, teraz) or not await _przejmij(database, rekord.id):
            continue
        zdarzenie = dict(rekord.ladunek or {})
        try:
            odpowiedz = await _przetworz(database, ustawienia, zdarzenie)
        except Exception:  # noqa: BLE001 - stan „blad” już zapisany; następna próba po przerwie
            wynik["bledy"] += 1
            continue
        wynik["przetworzone"] += 1
        logger.info("Ponowione zdarzenie Stripe %s (%s): %s", rekord.id, rekord.typ, odpowiedz)
    return wynik


async def petla_ponowien(database: Database, odstep_s: float = PONAWIANIE_CO_S) -> None:
    """Proces roboczy usługi: ``ponow_zdarzenia`` co ``odstep_s``, aż do anulowania.

    Zdarzenie osierocone przez restart, na którego powtórzenie Stripe dostał już odpowiedź
    „duplikat”, nie czeka na ręczne ``nexus-home-cli platnosci ponow``.
    """
    while True:
        await asyncio.sleep(odstep_s)
        try:
            wynik = await ponow_zdarzenia(database)
        except Exception:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.exception("Błąd ponawiania zdarzeń Stripe")
            continue
        if any(wynik.values()):
            logger.info("Ponawianie zdarzeń Stripe: %s", wynik)


async def stan_dziennika(database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Zdarzenia wymagające uwagi: z błędem, porzucone i osierocone dłużej niż 15 minut."""
    prog = (teraz or utcnow()) - timedelta(minutes=15)
    osierocone = and_(
        ZdarzenieStripe.status.in_((STAN_PRZYJETE, STAN_W_TOKU)),
        func.coalesce(ZdarzenieStripe.podjete_at, ZdarzenieStripe.otrzymane_at) < prog,
    )
    async with database.session() as session:
        wiersze = (
            await session.execute(
                select(ZdarzenieStripe.status, func.count())
                .where(or_(ZdarzenieStripe.status.in_((STAN_BLAD, STAN_PORZUCONE)), osierocone))
                .group_by(ZdarzenieStripe.status)
            )
        ).all()
    liczby = {str(status): int(ile) for status, ile in wiersze}
    return {
        "blad": liczby.get(STAN_BLAD, 0),
        "porzucone": liczby.get(STAN_PORZUCONE, 0),
        "osierocone": liczby.get(STAN_PRZYJETE, 0) + liczby.get(STAN_W_TOKU, 0),
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
