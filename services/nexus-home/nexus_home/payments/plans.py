# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/plans.py
# Responsibility:   Implements plans.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog planów platformy: jedyne miejsce, w którym opisany jest plan i jego cena.

Katalog rozstrzyga nazwy, opisy, kwoty netto, usługi, krotność pracy agenta, przydział kredytów,
przestrzeń i limity. Strony i aplikacje biorą to wszystko z ``GET /api/account/payments/pricing`` i niczego
o planach nie dopisują od siebie (umowa planów z 07.10.2026, plany jak w Nexus 2.0 bez planu Business).

Kwoty są netto w groszach; brutto liczy się ze stawki VAT, a rok to 11 × cena miesięczna.
Identyfikatory cen Stripe (klucze wyszukiwania) ustala konfiguracja (``konfiguracja.KLUCZE_CEN``),
nie katalog: cena w Stripe jest rzeczą środowiska, a kwota — decyzją o produkcie.

Nexus Home prowadzi przydział kredytów (``kredyty_okresowo``, ``nexus_home/payments/credits.py``).
Pozostałe limity (zadania naraz, przestrzeń, skrzynki, automatyzacje) egzekwują aplikacje: dostają
plan, usługi i krotność w oświadczeniach tokenu, a limity z ``/api/access/accounts/{id}/settlement``.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select

from nexus_home.db import Database, utcnow
from nexus_home.payments.configuration import UstawieniaPlatnosci
from nexus_home.payments.model import Plan

PLAN_DOMYSLNY = "free"
STAWKA_VAT = 23
MIESIECY_ZA_ROK = 11
MIESIECY_PRZYDZIALU_ROK = 12
#: Usługa asystenta Nexus (rozmowy, zlecenia). Bez niej aplikacja Nexus odmawia pracy agenta.
USLUGA_AGENT = "agent"
#: Kredyty okresu planu z krotnością ×1. Podstawą jest zakres dawnego planu „Osobisty”
#: (decyzja właściciela z 07.10.2026), więc dotychczasowi testerzy nie tracą zakresu pracy.
KREDYTY_PODSTAWY = 4_000


def brutto(netto_gr: int, stawka_vat: int = STAWKA_VAT) -> int:
    """Kwota brutto w groszach, zaokrąglona handlowo; stawka z konfiguracji płatności (domyślnie 23%)."""
    wynik = Decimal(netto_gr) * (100 + stawka_vat) / 100
    return int(wynik.quantize(Decimal(1), rounding=ROUND_HALF_UP))


@dataclass(frozen=True)
class PlanKatalogu:
    """Opis planu w katalogu."""

    kod: str
    nazwa: str
    opis: str
    cena_miesiac_gr: int
    # Krotność pracy agenta względem Personal Premium; 0 = plan bez asystenta Nexus.
    krotnosc_agenta: int
    # Przestrzeń konta w MB na pliki w aplikacjach (0 = bez przestrzeni plików).
    przestrzen_mb: int
    # Limity egzekwowane przez aplikacje; wersjonowanie i synchronizacja plików Nexusa jako 0/1.
    limity: dict[str, int]
    zawartosc: tuple[str, ...]
    kolejnosc: int
    znacznik: str = ""
    # Plan nadawany ręcznie (właściciel instalacji): poza cennikiem, poza Stripe, nie do kupienia.
    wewnetrzny: bool = False
    # Kredyty okresu podane wprost; bez tego wynikają z krotności agenta.
    kredyty_wprost: int | None = None

    @property
    def bezplatny(self) -> bool:
        return self.cena_miesiac_gr == 0 and not self.wewnetrzny

    @property
    def cena_rok_gr(self) -> int:
        return self.cena_miesiac_gr * MIESIECY_ZA_ROK

    @property
    def uslugi(self) -> tuple[str, ...]:
        return (USLUGA_AGENT,) if self.krotnosc_agenta > 0 else ()

    @property
    def kredyty_okresowo(self) -> int:
        """Kredyty dopisywane przy uruchomieniu planu i każdym odnowieniu (jednostka pracy agenta)."""
        if self.kredyty_wprost is not None:
            return self.kredyty_wprost
        return KREDYTY_PODSTAWY * self.krotnosc_agenta

    def kredyty_za_okres(self, okres: str) -> int:
        """Kredyty faktury za okres (rok = 12 przydziałów)."""
        return self.kredyty_okresowo * (MIESIECY_PRZYDZIALU_ROK if okres == "rok" else 1)

    def cena_gr(self, okres: str) -> int:
        """Kwota netto planu za okres rozliczeniowy (``miesiac`` albo ``rok``)."""
        return self.cena_rok_gr if okres == "rok" else self.cena_miesiac_gr


def _limity(
    zadania: int, automatyzacje: int, *, wersje: bool = False, synchronizacja: bool = False
) -> dict[str, int]:
    # Jedna skrzynka w każdym planie; poczta nie ma limitów wysyłania ani odbierania.
    return {
        "zadania_rownolegle": zadania,
        "automatyzacje": automatyzacje,
        "konta": 1,
        "skrzynki": 1,
        "wersjonowanie": int(wersje),
        "synchronizacja": int(synchronizacja),
    }


KATALOG: tuple[PlanKatalogu, ...] = (
    PlanKatalogu(
        kod="free",
        nazwa="Nexus Free",
        opis="Konto Nexus Home z przeglądarką Nexus One i pocztą Nexus Mail — bez opłat.",
        cena_miesiac_gr=0,
        krotnosc_agenta=0,
        przestrzen_mb=0,
        limity=_limity(0, 0),
        zawartosc=(
            "Konto Nexus Home",
            "Przeglądarka Nexus One z synchronizacją zakładek i haseł – w przygotowaniu",
            "Adres e-mail @nexus.mail.pl – w przygotowaniu",
        ),
        kolejnosc=10,
    ),
    PlanKatalogu(
        kod="standard",
        nazwa="Personal Standard",
        opis="Wszystkie aplikacje Nexus z miejscem na pliki.",
        cena_miesiac_gr=850,
        krotnosc_agenta=0,
        przestrzen_mb=100,
        limity=_limity(0, 0),
        zawartosc=(
            "Wszystko z planu Nexus Free",
            "100 MB na pliki w aplikacjach Nexus",
        ),
        kolejnosc=20,
    ),
    PlanKatalogu(
        kod="premium",
        nazwa="Personal Premium",
        opis="Asystent Nexus do pracy i do domu: rozmowa, dokumenty, zdjęcia i nagrania.",
        cena_miesiac_gr=8_900,
        krotnosc_agenta=1,
        przestrzen_mb=1_024,
        limity=_limity(4, 20),
        zawartosc=(
            "Asystent Nexus: rozmowa, także głosowa, i zlecenia",
            "Dokumenty, zdjęcia i nagrania – wynikiem jest plik",
            "OCR skanów z językiem polskim",
            "Miesięczny zakres pracy asystenta na codzienne sprawy",
            "Cztery zadania naraz",
            "1 GB na pliki",
        ),
        kolejnosc=30,
        znacznik="Polecany",
    ),
    PlanKatalogu(
        kod="professional",
        nazwa="Professional",
        opis="Do codziennej pracy: pięć razy większy zakres pracy asystenta i wersje plików.",
        cena_miesiac_gr=24_900,
        krotnosc_agenta=5,
        przestrzen_mb=2_048,
        limity=_limity(8, 100, wersje=True, synchronizacja=True),
        zawartosc=(
            "Wszystko z planu Personal Premium",
            "Pięć razy większy zakres pracy asystenta niż w Personal Premium",
            "Osiem zadań naraz",
            "Wersje plików i synchronizacja z komputerem",
            "2 GB na pliki",
        ),
        kolejnosc=40,
    ),
    PlanKatalogu(
        kod="ultra",
        nazwa="Ultra AI",
        opis="Największy zakres pracy asystenta Nexus — dwadzieścia razy więcej niż w Personal Premium.",
        cena_miesiac_gr=88_900,
        krotnosc_agenta=20,
        przestrzen_mb=2_048,
        limity=_limity(8, 100, wersje=True, synchronizacja=True),
        zawartosc=(
            "Wszystko z planu Professional",
            "Dwadzieścia razy większy zakres pracy asystenta niż w Personal Premium",
            "2 GB na pliki",
        ),
        kolejnosc=50,
    ),
)
#: Plan właściciela instalacji. Nie jest w ``KATALOG``, więc nie trafia do cennika ani do planów
#: w bazie, a ``do_kupienia`` go odrzuca. Nadaje się go ręcznie subskrypcją konta; limity są tak
#: wysokie, że o pracy rozstrzyga pojemność serwera, a nie plan.
PLAN_BEZ_LIMITU = PlanKatalogu(
    kod="bez_limitu",
    nazwa="Właściciel",
    opis="Konto właściciela instalacji – bez limitów planu.",
    cena_miesiac_gr=0,
    krotnosc_agenta=20,
    przestrzen_mb=10_000_000,
    limity={
        "zadania_rownolegle": 1_000,
        "automatyzacje": 100_000,
        "konta": 1_000,
        "skrzynki": 1_000,
        "wersjonowanie": 1,
        "synchronizacja": 1,
    },
    zawartosc=("Bez limitów planu",),
    kolejnosc=999,
    wewnetrzny=True,
    kredyty_wprost=1_000_000,
)
#: Plan gościnny z uprawnieniami i limitami planu Professional: nadawany tylko przez
#: administratora (``nexus-home-cli konto plan`` i ``konta-startowe``), bez subskrypcji i płatności,
#: poza cennikiem i stroną planów. Przydziały kredytów odnawia co miesiąc ``plany_reczne``;
#: plan nie wygasa, a brak opłaty go nie dotyczy.
_PROFESSIONAL = next(pozycja for pozycja in KATALOG if pozycja.kod == "professional")
PLAN_PRO_GOSCINNY = PlanKatalogu(
    kod="pro_goscinny",
    nazwa="Pro-gościnny",
    opis="Konto gościnne z uprawnieniami i limitami planu Professional, bez płatności.",
    cena_miesiac_gr=0,
    krotnosc_agenta=_PROFESSIONAL.krotnosc_agenta,
    przestrzen_mb=_PROFESSIONAL.przestrzen_mb,
    limity=dict(_PROFESSIONAL.limity),
    zawartosc=("Uprawnienia i limity planu Professional", "Bez płatności i bez daty końca"),
    kolejnosc=998,
    wewnetrzny=True,
)
#: Plany nadawane ręcznie przez administratora: nie ma ich w cenniku i nie kupuje się ich.
PLANY_RECZNE: dict[str, PlanKatalogu] = {
    PLAN_BEZ_LIMITU.kod: PLAN_BEZ_LIMITU,
    PLAN_PRO_GOSCINNY.kod: PLAN_PRO_GOSCINNY,
}
#: Kod planu widziany przez aplikacje (``Dostep``, oświadczenia OIDC): plan gościnny jest dla nich planem
#: Professional, bo umowa ``konta`` (``KodPlanu``) nie zna osobnego kodu.
KOD_DLA_APLIKACJI: dict[str, str] = {PLAN_PRO_GOSCINNY.kod: _PROFESSIONAL.kod}
KATALOG_WG_KODU: dict[str, PlanKatalogu] = {
    pozycja.kod: pozycja for pozycja in (*KATALOG, *PLANY_RECZNE.values())
}


def kod_dla_aplikacji(kod: str) -> str:
    """Kod planu w odpowiedziach dla aplikacji: plan gościnny występuje jako ``professional``."""
    return KOD_DLA_APLIKACJI.get(kod, kod)


#: Plany sprzed 07.10.2026 i ich odpowiedniki (umowa planów: przeniesienie kont testowych).
DAWNE_PLANY: dict[str, str] = {"osobisty": "premium", "pro": "professional", "zespol": "professional"}


def pozycja_katalogu(kod: str) -> PlanKatalogu | None:
    """Plan z katalogu albo ``None``, gdy kod jest nieznany."""
    return KATALOG_WG_KODU.get(kod.strip().lower())


def obecny_kod(kod: str) -> str:
    """Kod planu z katalogu; kod dawnego planu daje jego odpowiednik, nieznany — pusty napis.

    Metadane subskrypcji Stripe sprzed zmiany planów wciąż niosą dawne kody.
    """
    czysty = kod.strip().lower()
    czysty = DAWNE_PLANY.get(czysty, czysty)
    return czysty if czysty in KATALOG_WG_KODU else ""


def limity_pozycji(pozycja: PlanKatalogu) -> dict[str, int]:
    """Limity planu zapisywane w bazie i podawane w cenniku.

    Rozmiar jednego pliku nie jest cechą planu, tylko ustawieniem serwera aplikacji wspólnym
    dla wszystkich planów, więc go tu nie ma.
    """
    return dict(pozycja.limity)


async def synchronizuj_plany(database: Database) -> None:
    """Zapisuje katalog planów w bazie; plany spoza katalogu (dawne Osobisty, Pro, Grupa) wyłącza."""
    async with database.session() as session:
        istniejace = {row.kod: row for row in (await session.scalars(select(Plan))).all()}
        for pozycja in KATALOG:
            rekord = istniejace.get(pozycja.kod)
            if rekord is None:
                rekord = Plan(kod=pozycja.kod)
                session.add(rekord)
            rekord.nazwa = pozycja.nazwa
            rekord.opis = pozycja.opis
            rekord.limity = limity_pozycji(pozycja)
            rekord.kolejnosc = pozycja.kolejnosc
            rekord.aktywny = True
            rekord.cena_miesiac_gr = pozycja.cena_miesiac_gr
            rekord.cena_rok_gr = pozycja.cena_rok_gr
            rekord.updated_at = utcnow()
        for kod, rekord in istniejace.items():
            if kod not in KATALOG_WG_KODU:
                rekord.aktywny = False


async def zapamietaj_cene(database: Database, plan: str, okres: str, cena: str) -> None:
    """Zapisuje identyfikator ceny Stripe planu i okresu, poznany po kluczu wyszukiwania."""
    if not cena or okres not in ("miesiac", "rok"):
        return
    async with database.session() as session:
        rekord = await session.get(Plan, plan)
        if rekord is None:
            return
        if okres == "miesiac" and rekord.stripe_cena_miesiac != cena:
            rekord.stripe_cena_miesiac = cena
        elif okres == "rok" and rekord.stripe_cena_rok != cena:
            rekord.stripe_cena_rok = cena


async def plan_dla_ceny(database: Database, cena: str) -> tuple[str, str] | None:
    """Plan i okres dla identyfikatora ceny Stripe zapamiętanego przez ``zapamietaj_cene``."""
    if not cena:
        return None
    async with database.session() as session:
        rekord = await session.scalar(
            select(Plan).where((Plan.stripe_cena_miesiac == cena) | (Plan.stripe_cena_rok == cena))
        )
    if rekord is None:
        return None
    return rekord.kod, "miesiac" if rekord.stripe_cena_miesiac == cena else "rok"


def do_kupienia(pozycja: PlanKatalogu, okres: str, ustawienia: UstawieniaPlatnosci) -> bool:
    """Czy plan można kupić: sprzedaż włączona, plan płatny i ma klucz ceny Stripe.

    Brak klucza Stripe (także nieczytelny plik klucza) zatrzymuje zakup w API, więc
    znacznik „Dostępny” nie może się wtedy pojawić przy żadnym planie.
    """
    if pozycja.bezplatny or pozycja.wewnetrzny or not ustawienia.skonfigurowane:
        return False
    return pozycja.cena_gr(okres) > 0 and bool(ustawienia.klucz_ceny(pozycja.kod, okres))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
