"""Obsługa zdarzeń webhooka Stripe: zapis w dzienniku, idempotencja, zmiana stanu.

Kolejność jest stała: najpierw zdarzenie trafia do tabeli ``platnosci_zdarzenia``
(klucz główny to identyfikator zdarzenia Stripe), dopiero potem zmieniany jest stan
subskrypcji albo faktur. Powtórne doręczenie tego samego zdarzenia – a Stripe
ponawia doręczenia – kończy się rozpoznaniem duplikatu i odpowiedzią bez zmian.

Konto Stripe jest wspólne dla kilku produktów Danaco, więc webhook dostaje także faktury,
subskrypcje i sesje zakupu innych produktów. Zdarzenie, którego nie da się przypisać do
konta Nexusa, zostaje w dzienniku ze stanem ``pominiete`` i niczego nie zmienia.

Zdarzenie, którego przetworzenie się nie udało (``blad``) albo przerwało (``przyjete`` lub
``w_toku`` bez końca — restart procesu), nie ginie: przejmuje je ponowne doręczenie Stripe
albo pętla procesu roboczego (``ponow_zdarzenia``, tylko na produkcji). Przejęcie jest
atomowe — dwa równoległe doręczenia nie przetwarzają zdarzenia dwa razy — a skutki są
idempotentne: przydział kredytów raz na obiekt Stripe (``kredyty.przydziel(klucz_stripe=…)``),
stan subskrypcji tylko ze zdarzenia nie starszego niż ostatnio zastosowane. Po ``PROBY_MAX``
nieudanych próbach zdarzenie jest ``porzucone`` — pokazuje je diagnostyka.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError

from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.platnosci import kredyty, powiadomienia
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.model import STATUS_ANULOWANA, STATUS_PROBNA, Subskrypcja, ZdarzenieStripe
from nexus.platnosci.plany import PLAN_DOMYSLNY, pozycja_katalogu
from nexus.platnosci.uslugi import (
    _identyfikator,
    nazwa_uzytkownika,
    subskrypcja_uzytkownika,
    zapisz_fakture,
    zapisz_subskrypcje,
)

logger = logging.getLogger(__name__)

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
#: Przerwa przed kolejną próbą pętli procesu roboczego po ``n`` nieudanych (minuty).
PRZERWY_MIN = (1, 5, 15, 60, 180, 360, 720)
#: Ile zdarzeń pętla ponawia w jednym kroku.
PACZKA = 20
#: Co ile sekund pętla procesu roboczego szuka zdarzeń do ponowienia.
PONAWIANIE_CO_SEKUND = 300.0

OBSLUGIWANE = (
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "customer.subscription.trial_will_end",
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
    właścicielowi instalacji — dostałby faktury i kredyty cudzych klientów.
    """
    for nazwa in _wskazania_konta(obiekt):
        if await _wlasciciel_konta(database, nazwa) is not None:
            return nazwa
    klient_id = _identyfikator(obiekt.get("customer"))
    if not klient_id:
        return ""
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.stripe_customer_id == klient_id))
    if rekord is None or await _wlasciciel_konta(database, rekord.uzytkownik) is None:
        return ""
    return rekord.uzytkownik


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
    """Konto Nexusa, do którego należą kredyty; ``None``, gdy oznaczenie go nie wskazuje.

    Uznawane oznaczenia: identyfikator konta, adres konta portalu i login administratora
    tej instalacji (subskrypcje sprzed kluczowania kontem).
    """
    from nexus.models.portal import PortalUser

    nazwa = (uzytkownik or "").strip().lower()
    if not nazwa:
        return None
    konto = _uuid_konta(nazwa)
    if konto is not None:
        # Sama postać identyfikatora nie wystarcza: inne produkty na wspólnym koncie Stripe
        # też zapisują w ``client_reference_id`` identyfikatory UUID. Konto musi istnieć.
        if konto == ADMIN_OWNER:
            return konto
        async with database.session() as session:
            istnieje = await session.get(PortalUser, konto)
        return konto if istnieje is not None else None
    if "@" in nazwa:
        async with database.session() as session:
            user = await session.scalar(select(PortalUser).where(PortalUser.email == nazwa))
        return user.id if user is not None else None
    if nazwa == (await nazwa_uzytkownika(database)).strip().lower():
        return ADMIN_OWNER
    return None


def _ceny_obiektu(obiekt: dict[str, Any]) -> set[str]:
    """Identyfikatory cen z pozycji subskrypcji albo faktury (starszy i nowszy kształt API)."""
    ceny: set[str] = set()
    for pole in ("items", "lines"):
        for wpis in ((obiekt.get(pole) or {}).get("data")) or []:
            linia = wpis or {}
            ceny.add(_identyfikator(linia.get("price")))
            ceny.add(_identyfikator(((linia.get("pricing") or {}).get("price_details") or {}).get("price")))
    ceny.discard("")
    return ceny


POMINIETE_OBCE = "Obce zdarzenie: brak konta Nexusa w metadanych i nieznany klient Stripe."
POMINIETE_CENA_NEXUSA = "Cena z cennika Nexusa, ale bez konta Nexusa w metadanych ani znanego klienta Stripe."


def _powod_pominiecia(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any]) -> str:
    """Opis pominiętego zdarzenia bez konta Nexusa do dziennika zdarzeń.

    Cena z cennika Nexusa świadczy, że to sprzedaż Nexusa, ale nie mówi, czyja — takie
    zdarzenie (np. subskrypcja założona ręcznie w panelu Stripe) wymaga wyjaśnienia.
    """
    if _ceny_obiektu(obiekt) & set(ustawienia.cennik.values()):
        return POMINIETE_CENA_NEXUSA
    return POMINIETE_OBCE


async def _dopisz_doladowanie(
    database: Database, uzytkownik: str, obiekt: dict[str, Any], metadane: dict[str, Any]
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
    kwota_gr = int(str(obiekt.get("amount_total") or metadane.get("kwota_gr") or "0") or 0)
    ile = kredyty.kredyty_za_kwote(kwota_gr)
    if ile <= 0:
        logger.warning("Doładowanie na %s gr nie daje kredytów — nic nie dopisuję.", kwota_gr)
        return
    # Klucz sesji zakupu: ponowione zdarzenie nie dopisze kredytów drugi raz.
    klucz = _identyfikator(obiekt) or None
    saldo = await kredyty.przydziel(database, konto, ile, "zakup", "Przedłużenie dostępu", klucz)
    logger.info("Doładowanie %s gr → %s kredytów na koncie %s; saldo: %s", kwota_gr, ile, konto, saldo)


async def _przydziel_kredyty_planu(
    database: Database,
    uzytkownik: str,
    plan_kod: str,
    powod: str,
    probny: bool = False,
    klucz_stripe: str | None = None,
) -> None:
    """Przydział kredytów po uruchomieniu albo odnowieniu subskrypcji.

    Okres próbny dostaje zakres próbny i tylko wtedy, gdy konto nie miało jeszcze żadnego
    przydziału (także startowego przy pierwszym zleceniu) — inaczej zakres by się dublował.
    ``klucz_stripe`` (faktura) czyni przydział jednorazowym także przy ponowieniu zdarzenia.
    """
    konto = await _wlasciciel_konta(database, uzytkownik)
    if konto is None:
        logger.warning("Nie rozpoznano konta %r — kredyty planu nie przydzielone.", uzytkownik)
        return
    if probny:
        saldo = await kredyty.pierwszy_przydzial(database, konto, plan_kod, powod, klucz_stripe=klucz_stripe)
    else:
        saldo = await kredyty.przydziel_z_planu(database, konto, plan_kod, powod, klucz_stripe=klucz_stripe)
    logger.info("Przydział kredytów planu %s dla konta %s; saldo: %s", plan_kod, konto, saldo)


async def _uzupelnij_okres_probny(
    database: Database, uzytkownik: str, plan_kod: str, klucz_stripe: str | None
) -> None:
    """Okres próbny z kartą: saldo := max(saldo, zakres próbny), raz na konto (S26).

    Działa przy ``NEXUS_PROBNY_UZUPELNIENIE``. Dotąd konto, które zużyło start (konto próbne,
    pierwsze zlecenie przed fakturą), zaczynało okres próbny z pustym saldem — ``pierwszy_przydzial``
    nic nie dopisywał po wcześniejszym przydziale.
    """
    from nexus.config import get_settings

    konto = await _wlasciciel_konta(database, uzytkownik)
    pozycja = pozycja_katalogu(plan_kod)
    if konto is None or pozycja is None:
        logger.warning(
            "Nie rozpoznano konta %r albo planu %r — zakres próbny nie przydzielony.", uzytkownik, plan_kod
        )
        return
    if await kredyty.mial_przydzial(database, konto, "okres-probny"):
        logger.info("Konto %s miało już zakres okresu próbnego — bez drugiego uzupełnienia.", konto)
        return
    zakres = get_settings().probny_zakres_kredyty or pozycja.probny_kredyty
    saldo = await kredyty.uzupelnij_do(
        database, konto, zakres, "okres-probny", f"Okres próbny planu {pozycja.nazwa}", klucz_stripe
    )
    logger.info(
        "Uzupełnienie okresu próbnego %s dla konta %s do %s; saldo: %s", plan_kod, konto, zakres, saldo
    )


def _kwota_faktury(obiekt: dict[str, Any]) -> int:
    """Kwota faktury w groszach — największa z zapłaconej, łącznej i należnej."""
    pola = (obiekt.get(pole) for pole in ("amount_paid", "total", "amount_due"))
    return max((int(wartosc) for wartosc in pola if isinstance(wartosc, int | float)), default=0)


def _plan_z_faktury(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any]) -> str:
    """Plan opłacony fakturą: z ceny pozycji, a bez niej z metadanych subskrypcji na fakturze.

    Pusty napis, gdy faktura planu nie wskazuje. Cena pozycji leży w ``price`` albo
    (nowsze API Stripe) w ``pricing.price_details.price``; metadane subskrypcji Stripe
    kopiuje do ``subscription_details`` albo ``parent.subscription_details``.
    """
    for wpis in ((obiekt.get("lines") or {}).get("data")) or []:
        linia = wpis or {}
        kwota = linia.get("amount")
        if isinstance(kwota, int | float) and kwota < 0:
            # Zwrot za niewykorzystany czas poprzedniego planu przy zmianie planu.
            continue
        cena = _identyfikator(linia.get("price")) or _identyfikator(
            ((linia.get("pricing") or {}).get("price_details") or {}).get("price")
        )
        rozpoznany = ustawienia.plan_dla_ceny(cena) if cena else None
        if rozpoznany:
            return rozpoznany[0]
    rodzic = obiekt.get("parent") or {}
    for szczegoly in (obiekt.get("subscription_details"), rodzic.get("subscription_details")):
        plan = str(((szczegoly or {}).get("metadata") or {}).get("plan") or "")
        if pozycja_katalogu(plan) is not None:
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


def _otwiera_okres_probny(obiekt: dict[str, Any], rekord: Subskrypcja, plan_kod: str) -> bool:
    """Czy opłacona faktura na 0 zł otwiera okres próbny planu ``plan_kod``.

    Stripe wystawia ją z ``billing_reason`` = ``subscription_create``, a kolejność zdarzeń
    nie jest gwarantowana — o okresie próbnym rozstrzyga więc sama faktura, a stan
    subskrypcji w bazie tylko wtedy, gdy faktura nie podaje powodu. Faktura
    ``subscription_cycle`` zaczyna okres płatny także przy pełnym rabacie.
    """
    pozycja = pozycja_katalogu(plan_kod)
    if pozycja is None or pozycja.okres_probny_dni <= 0 or _kwota_faktury(obiekt) > 0:
        return False
    powod = str(obiekt.get("billing_reason") or "")
    if powod == "subscription_cycle":
        return False
    return powod == "subscription_create" or rekord.status == STATUS_PROBNA


def _czas_zdarzenia(zdarzenie: dict[str, Any]) -> datetime | None:
    """Czas utworzenia zdarzenia w Stripe (``created``, sekundy od epoki)."""
    wartosc = zdarzenie.get("created")
    if isinstance(wartosc, bool) or not isinstance(wartosc, int | float):
        return None
    return datetime.fromtimestamp(int(wartosc), UTC)


def _starsze_niz_zastosowane(rekord: Subskrypcja, kiedy: datetime | None) -> bool:
    """Czy zdarzenie jest starsze od ostatnio zastosowanego zdarzenia subskrypcji.

    Stripe nie gwarantuje kolejności doręczeń, a ponowienie po błędzie przychodzi nawet
    godziny później — starszy obraz subskrypcji nie może wtedy nadpisać nowszego.
    """
    return kiedy is not None and rekord.zdarzenie_at is not None and kiedy < rekord.zdarzenie_at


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
    sesja nie jest starsza od ostatniej zmiany subskrypcji.
    """
    metadane = obiekt.get("metadata") or {}
    # Doładowanie kwotą to jednorazowy zakup: nie zakłada ani nie zmienia subskrypcji,
    # dopisuje kredyty i na tym kończy.
    if metadane.get("doladowanie"):
        await _dopisz_doladowanie(database, uzytkownik, obiekt, metadane)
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
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    starsza = _starsze_niz_zastosowane(rekord, _czas_zdarzenia(zdarzenie))
    async with database.session() as session:
        rekord.stripe_customer_id = _identyfikator(obiekt.get("customer")) or rekord.stripe_customer_id
        rekord.stripe_subscription_id = (
            _identyfikator(obiekt.get("subscription")) or rekord.stripe_subscription_id
        )
        if not starsza:
            rekord.plan_kod = str(metadane.get("plan") or rekord.plan_kod or PLAN_DOMYSLNY)
            rekord.okres = str(metadane.get("okres") or rekord.okres)
        rekord.updated_at = utcnow()
        await session.merge(rekord)


async def _subskrypcja_zmieniona(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> bool:
    """Zapis nowego stanu subskrypcji (utworzenie, zmiana planu, rezygnacja).

    ``False``, gdy zdarzenie jest starsze od ostatnio zastosowanego — stan zostaje.
    """
    kiedy = _czas_zdarzenia(zdarzenie)
    if _starsze_niz_zastosowane(await subskrypcja_uzytkownika(database, uzytkownik), kiedy):
        logger.info(
            "Zdarzenie Stripe %s (%s) starsze od ostatnio zastosowanego — stan subskrypcji bez zmian.",
            zdarzenie.get("id"),
            zdarzenie.get("type"),
        )
        return False
    await zapisz_subskrypcje(database, ustawienia, uzytkownik, obiekt, zdarzenie_at=kiedy)
    return True


async def _subskrypcja_usunieta(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zakończenie subskrypcji – konto wraca do planu bezpłatnego."""
    if not await _subskrypcja_zmieniona(
        database, ustawienia, uzytkownik, {**obiekt, "status": "canceled"}, zdarzenie
    ):
        return
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if rekord.status != STATUS_ANULOWANA:
        async with database.session() as session:
            rekord.status = STATUS_ANULOWANA
            rekord.plan_kod = PLAN_DOMYSLNY
            rekord.okres = ""
            rekord.updated_at = utcnow()
            await session.merge(rekord)


async def _faktura(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zapis faktury i — przy opłaconej fakturze subskrypcji — przydział kredytów okresu.

    Przydział wiążemy z opłaconą fakturą, a nie ze zmianą subskrypcji: faktura przychodzi
    raz na okres rozliczeniowy i tylko wtedy, gdy pieniądze naprawdę wpłynęły. Faktura
    otwierająca okres próbny opiewa na zero i daje zakres próbny z katalogu
    (``probny_kredyty``); pełny przydział planu wchodzi z pierwszą fakturą okresu płatnego.
    """
    await zapisz_fakture(database, uzytkownik, obiekt)
    if str(obiekt.get("status") or "") != "paid" or not _subskrypcja_faktury(obiekt):
        return
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    # Rekord w bazie jest tylko rezerwą: faktura bywa doręczona przed zdarzeniem subskrypcji,
    # a do tego czasu rekord ma plan domyślny, więc zakup Pro dałby przydział Osobistego.
    plan_kod = _plan_z_faktury(ustawienia, obiekt) or rekord.plan_kod or PLAN_DOMYSLNY
    # Przydział raz na fakturę: ponowione zdarzenie i drugie zdarzenie o tej samej fakturze
    # nie dopisują kredytów drugi raz.
    klucz = _identyfikator(obiekt) or None
    if _otwiera_okres_probny(obiekt, rekord, plan_kod):
        from nexus.config import get_settings

        if get_settings().probny_uzupelnienie:
            await _uzupelnij_okres_probny(database, uzytkownik, plan_kod, klucz)
            return
        await _przydziel_kredyty_planu(
            database, uzytkownik, plan_kod, "okres-probny", probny=True, klucz_stripe=klucz
        )
        return
    await _przydziel_kredyty_planu(database, uzytkownik, plan_kod, "odnowienie", klucz_stripe=klucz)


async def _zapowiedz(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    obiekt: dict[str, Any],
    zdarzenie: dict[str, Any],
) -> None:
    """Zapowiedź (koniec okresu próbnego, nadchodzące odnowienie) — bez zmiany stanu.

    Faktura z ``invoice.upcoming`` nie ma identyfikatora: to podgląd, nie faktura, więc nie
    trafia do ``platnosci_faktury``. Wiadomość przygotowuje ``powiadomienia.po_zdarzeniu``.
    """


OBSLUGA = {
    "checkout.session.completed": _checkout_zakonczony,
    "customer.subscription.created": _subskrypcja_zmieniona,
    "customer.subscription.updated": _subskrypcja_zmieniona,
    "customer.subscription.deleted": _subskrypcja_usunieta,
    "customer.subscription.trial_will_end": _zapowiedz,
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
    (albo doręczenia i pętli procesu roboczego) zdarzenie dostaje dokładnie jedno. Zdarzenie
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


async def _migawka_przed(database: Database, identyfikator: str, uzytkownik: str) -> Any:
    """Stan subskrypcji sprzed zdarzenia — przy ponowieniu ten sam, co w pierwszej próbie."""
    async with database.session() as session:
        rekord = await session.get(ZdarzenieStripe, identyfikator)
        zapisana = dict(rekord.stan_przed) if rekord is not None and rekord.stan_przed else None
    if zapisana is not None:
        return powiadomienia.migawka_z_zapisu(zapisana)
    przed = await powiadomienia.migawka(database, uzytkownik)
    if przed is not None:
        async with database.session() as session:
            rekord = await session.get(ZdarzenieStripe, identyfikator)
            if rekord is not None:
                rekord.stan_przed = powiadomienia.migawka_do_zapisu(przed)
    return przed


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
            powod = _powod_pominiecia(ustawienia, obiekt)
            # Obcych zdarzeń na wspólnym koncie jest wiele; ostrzeżenie tylko przy cenie Nexusa.
            poziom = logging.INFO if powod == POMINIETE_OBCE else logging.WARNING
            logger.log(poziom, "Zdarzenie Stripe %s (%s) pominięte: %s", identyfikator, typ, powod)
            await _oznacz(
                database, identyfikator, STAN_POMINIETE, powod, bez_ladunku=powod == POMINIETE_OBCE
            )
            return {"otrzymano": True, "obsluzone": False, "typ": typ}
        # Stan subskrypcji sprzed zmiany rozstrzyga o wiadomości (zmiana planu, rezygnacja).
        przed = await _migawka_przed(database, identyfikator, uzytkownik)
        await obsluga(database, ustawienia, uzytkownik, obiekt, zdarzenie)
    except Exception as blad:
        logger.exception("Nie udało się przetworzyć zdarzenia Stripe %s (%s)", identyfikator, typ)
        await _oznacz(database, identyfikator, STAN_BLAD, str(blad))
        raise
    await _oznacz(database, identyfikator, STAN_PRZETWORZONE)
    await powiadomienia.po_zdarzeniu(database, ustawienia, zdarzenie, uzytkownik, przed)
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
    settings: Any, database: Database, ustawienia: UstawieniaPlatnosci | None = None
) -> dict[str, int]:
    """Krok pętli procesu roboczego: zdarzenia z błędem i osierocone przetwarza jeszcze raz.

    Działa tylko na produkcji (``NEXUS_PETLE_PRODUKCYJNE``) — przedsionek dzieli z nią bazę.
    Ładunek zdarzenia leży w dzienniku, więc ponowienie nie potrzebuje Stripe. Po zmianie
    subskrypcji uzgadnia limit chmury konta, tak jak robi to webhook.
    """
    from nexus.platnosci.konfiguracja import ustawienia_platnosci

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
        if odpowiedz.get("obsluzone") and rekord.typ.startswith(("customer.subscription.", "checkout.")):
            await _uzgodnij_chmure(settings, database, zdarzenie)
    return wynik


async def _uzgodnij_chmure(settings: Any, database: Database, zdarzenie: dict[str, Any]) -> None:
    """Limit chmury idzie za planem (jak po webhooku); błąd chmury nie cofa zdarzenia."""
    try:
        from nexus.chmura_konta import uzgodnij_limit_po_zmianie_planu

        owner = await wlasciciel_zdarzenia(database, zdarzenie)
        if owner is not None:
            await uzgodnij_limit_po_zmianie_planu(settings, database, owner)
    except Exception:  # noqa: BLE001
        logger.warning(
            "Nie udało się uzgodnić limitu chmury po zdarzeniu %s", zdarzenie.get("id"), exc_info=True
        )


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
