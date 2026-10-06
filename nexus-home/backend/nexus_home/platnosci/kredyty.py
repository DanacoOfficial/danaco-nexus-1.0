"""Kredyty konta: przydział z planu, naliczanie za pracę agenta i historia zmian.

Kredyt jest jednostką pracy, nie pieniądzem. Konto dostaje przydział z planu (przy zakupie
i przy każdym odnowieniu), a każdy zakończony przebieg agenta pomniejsza saldo o koszt
policzony ze zużycia modelu. Saldo bliskie zeru zatrzymuje kolejne zlecenia, zanim zaczną
się liczyć — inaczej użytkownik dowiadywałby się o braku środków w połowie pracy.

Każda zmiana salda ma wpis w księdze (``RuchKredytow``): kiedy, ile, za co i z jakim saldem
po operacji. Bez księgi nie da się odpowiedzieć na pytanie „za co zeszły mi kredyty”, a to
pierwsze pytanie, jakie zadaje płacący użytkownik.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import BigInteger, Index, Integer, String, Uuid, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column

from nexus.db import ADMIN_OWNER, Base, Database, JsonType, UtcDateTime, utcnow

# --- cennik kredytów -------------------------------------------------------------------
#
# To jest **nasz** przelicznik, niezależny od tego, jak rozliczamy się z dostawcą modelu.
# Użytkownik płaci nam za kredyty i zużywa je według poniższych stawek; limity i koszty po
# stronie silnika są sprawą między nami a dostawcą i nigdzie nie wychodzą na wierzch.
#
# Stawki są w kredytach i całkowite, żeby saldo liczyło się dokładnie, bez ułamków groszy.
# Każdą z nich można zmienić zmienną środowiskową bez wydawania nowej wersji.

def stawka(nazwa: str, domyslna: int) -> int:
    """Stawka cennika ze zmiennej środowiskowej (albo wartość domyślna).

    Odczyt przy każdym użyciu, a nie raz przy imporcie: zmiana cennika ma działać po
    restarcie usługi, bez wydawania nowej wersji i bez przeładowywania modułu.
    """
    surowa = os.environ.get(f"NEXUS_KREDYT_{nazwa}", "")
    try:
        return max(int(surowa), 0) if surowa else domyslna
    except ValueError:
        return domyslna


# Za tysiąc żetonów wysłanych do modelu (treść rozmowy, fragmenty plików, kontekst).
DOMYSLNIE_1K_WEJSCIE = 1
# Za tysiąc żetonów wygenerowanych przez model. Droższe, bo droższe jest też u dostawcy.
DOMYSLNIE_1K_WYJSCIE = 5
# Za tysiąc żetonów zapisanych przez model do pamięci podręcznej (np. instrukcja na początku
# rozmowy). Zapis zużywa limit kont silnika jak zwykłe wejście.
DOMYSLNIE_1K_ZAPIS_PAMIECI = 1
# Najmniejsza opłata za przebieg: nawet krótka odpowiedź zajmuje maszynę.
DOMYSLNIE_MINIMUM = 1
# Dopłata za czas pracy narzędzia: kredyt za każde pełne ``KROK`` sekund ponad ``PROG`` sekund.
# Obejmuje każde narzędzie, także dodane w przyszłości — żadne nie zostaje bez ceny.
DOMYSLNIE_CZAS_PROG_S = 10
DOMYSLNIE_CZAS_KROK_S = 10
# Maszyny wirtualne narzędzia ``srodowisko``: kredyty za rozpoczętą minutę pracy w przebiegu.
DOMYSLNIE_MASZYNA_ZA_MINUTE = {"windows": 5, "android": 5, "linux": 2}
#: Operacje ``srodowisko``, które nie korzystają z maszyny (informacja o strefie).
OPERACJE_BEZ_MASZYNY = frozenset({"stan", "wykaz", "instrukcja"})
# Poniżej tej wartości nie przyjmujemy nowego zlecenia.
PROG_ZLECENIA = 1
#: Udział zużycia, od którego dostęp „dobiega końca” (pasek w aplikacji, wiadomość e-mail).
PROG_OSTRZEZENIA = 0.85
#: Pole ``szczegoly`` wpisu za przebieg: najwyższy identyfikator rozliczonego wywołania narzędzia.
KLUCZ_NARZEDZIA_DO = "narzedzia_do_id"

# Narzędzia, których koszt to czas maszyny, a nie żetony. Powiększanie zdjęcia siecią
# Real-ESRGAN na procesorze potrafi liczyć minuty, a w rozmowie zostawia dwa zdania —
# bez tej tabeli byłoby dla użytkownika praktycznie darmowe.
KOSZT_NARZEDZI: dict[str, int] = {
    "upscale_image": 20,
    "enhance_photo": 8,
    "retouch_portrait": 8,
    "remove_background": 6,
    "change_background": 6,
    "erase_objects": 10,
    "transcribe_audio": 15,
    "ocr_documents": 8,
    "enhance_document_scan": 6,
    "index_documents": 5,
    "translate_document": 5,
    "scholar_search": 4,
    "web_search": 2,
    "web_fetch_page": 2,
}


#: Powody wpisów, które są przydziałem z planu albo startu. Tylko one odbierają kontu
#: przydział startowy i zakres próbny — zakup (``zakup``) i praca (``przebieg``) nie.
POWODY_PRZYDZIALU = ("start", "okres-probny", "plan", "odnowienie", "konto-testowe")


class SaldoKredytow(Base):
    """Bieżące saldo kredytów konta."""

    __tablename__ = "platnosci_kredyty"

    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    saldo: Mapped[int] = mapped_column(BigInteger, default=0)
    przydzielone: Mapped[int] = mapped_column(BigInteger, default=0)
    zuzyte: Mapped[int] = mapped_column(BigInteger, default=0)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class RuchKredytow(Base):
    """Wpis księgi kredytów: przydział, zużycie albo korekta."""

    __tablename__ = "platnosci_kredyty_ruchy"
    # Jeden przydział na obiekt Stripe (fakturę, sesję zakupu): ponowione zdarzenie webhooka
    # i drugie zdarzenie o tej samej fakturze nie dopisują kredytów drugi raz. Częściowy,
    # bo praca agenta i przydziały spoza Stripe klucza nie mają.
    __table_args__ = (
        Index(
            "ix_platnosci_kredyty_ruchy_klucz_stripe",
            "klucz_stripe",
            unique=True,
            postgresql_where=text("klucz_stripe IS NOT NULL"),
            sqlite_where=text("klucz_stripe IS NOT NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # Dodatnia zmiana to przydział, ujemna to zużycie.
    zmiana: Mapped[int] = mapped_column(Integer)
    saldo_po: Mapped[int] = mapped_column(BigInteger)
    powod: Mapped[str] = mapped_column(String(40))
    opis: Mapped[str] = mapped_column(String(200), default="")
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    #: Obiekt Stripe, z którego pochodzi przydział (``in_…`` faktura, ``cs_…`` sesja zakupu).
    klucz_stripe: Mapped[str | None] = mapped_column(String(80), nullable=True)


#: Nagłówek odmowy 402 z braku środków: interfejs pokazuje przy nim przejście do dokupienia
#: dostępu i zmiany planu. Inne odmowy 402 (limity planu) go nie mają.
NAGLOWEK_BRAKU_SRODKOW = {"X-Nexus-Odmowa": "brak-srodkow"}
KOMUNIKAT_WYCZERPANY = (
    "Środki na tym koncie się wyczerpały. Dokup dostęp albo przejdź na wyższy plan, "
    "a zadania ruszą od razu."
)
KOMUNIKAT_ZA_MALO = (
    "Środki na koncie nie wystarczą na to zadanie. Dokup dostęp albo przejdź na wyższy plan "
    "i uruchom je ponownie."
)


class BrakKredytow(Exception):
    """Konto nie ma środków na kolejne zlecenie: wyczerpane albo za małe na jego koszt.

    Komunikat nie mówi o kredytach: jednostka rozliczeniowa jest nasza, nie użytkownika.
    Ma on wiedzieć, że praca stanęła i jak ją wznowić — liczba, której nigdzie nie widział,
    niczego by tu nie wyjaśniła. ``koszt`` podaje się, gdy saldo jest dodatnie, ale mniejsze
    od kosztu zadania — wtedy konto się nie wyczerpało i komunikat nie może tak twierdzić.
    """

    def __init__(self, saldo: int, koszt: int | None = None) -> None:
        za_malo = koszt is not None and saldo >= PROG_ZLECENIA
        super().__init__(KOMUNIKAT_ZA_MALO if za_malo else KOMUNIKAT_WYCZERPANY)
        self.saldo = saldo
        # 402 Payment Required: dalsza praca wymaga doładowania.
        self.status = 402


@dataclass(frozen=True)
class StanKredytow:
    """Saldo konta w postaci przekazywanej do interfejsu."""

    saldo: int
    przydzielone: int
    zuzyte: int

    def mapa(self) -> dict[str, int]:
        return {"saldo": self.saldo, "przydzielone": self.przydzielone, "zuzyte": self.zuzyte}


@dataclass(frozen=True)
class WywolanieNarzedzia:
    """Wywołanie narzędzia do rozliczenia: nazwa, czas pracy i (dla maszyn) operacja i strefa."""

    nazwa: str
    czas_ms: int = 0
    poczatek: datetime | None = None
    argumenty: dict[str, Any] = field(default_factory=dict)


def doplata_czasowa(czas_ms: int) -> int:
    """Kredyty za czas pracy narzędzia ponad próg (pełne kroki)."""
    prog = stawka("CZAS_PROG_S", DOMYSLNIE_CZAS_PROG_S)
    krok = max(stawka("CZAS_KROK_S", DOMYSLNIE_CZAS_KROK_S), 1)
    return max(czas_ms // 1000 - prog, 0) // krok


def koszt_maszyn(wywolania: Iterable[WywolanieNarzedzia]) -> int:
    """Minuty maszyn wirtualnych w przebiegu: od pierwszej do ostatniej operacji na strefie."""
    okna: dict[str, tuple[datetime, datetime]] = {}
    for w in wywolania:
        strefa = str(w.argumenty.get("strefa") or "")
        operacja = str(w.argumenty.get("operacja") or "")
        if w.nazwa != "srodowisko" or w.poczatek is None or operacja in OPERACJE_BEZ_MASZYNY:
            continue
        koniec = w.poczatek + timedelta(milliseconds=w.czas_ms)
        od, do = okna.get(strefa, (w.poczatek, koniec))
        okna[strefa] = (min(od, w.poczatek), max(do, koniec))
    suma = 0
    for strefa, (od, do) in okna.items():
        minuty = -(-int((do - od).total_seconds()) // 60) or 1
        domyslna = DOMYSLNIE_MASZYNA_ZA_MINUTE.get(strefa, max(DOMYSLNIE_MASZYNA_ZA_MINUTE.values()))
        suma += minuty * stawka(f"MASZYNA_{strefa.upper()}", domyslna)
    return suma


def koszt_narzedzi(wywolania: Iterable[str | WywolanieNarzedzia]) -> int:
    """Dopłata za narzędzia liczone czasem maszyny, a nie żetonami.

    Narzędzie z tabeli kosztuje swoją stawkę albo dopłatę czasową, wyższą z nich; pozostałe —
    samą dopłatę czasową. Maszyny wirtualne liczą się minutami (``koszt_maszyn``). Sama nazwa
    (bez czasu) to dawny zapis: liczy się wtedy tylko stawka z tabeli.
    """
    lista = [w if isinstance(w, WywolanieNarzedzia) else WywolanieNarzedzia(w) for w in wywolania]
    za_narzedzia = sum(
        max(KOSZT_NARZEDZI.get(w.nazwa, 0), doplata_czasowa(w.czas_ms))
        for w in lista
        if w.nazwa != "srodowisko"
    )
    return za_narzedzia + koszt_maszyn(lista)


def koszt_przebiegu(uzycie: dict[str, Any] | None, narzedzia: Iterable[str | WywolanieNarzedzia] = ()) -> int:
    """Koszt przebiegu w kredytach: żetony modelu plus dopłata za ciężkie narzędzia.

    Brak danych o zużyciu nie może oznaczać pracy za darmo — wtedy liczy się opłata
    minimalna, tak samo jak przy bardzo krótkiej odpowiedzi. Zaokrąglamy w górę do
    pełnego kredytu; ułamki działałyby na naszą niekorzyść przy tysiącach przebiegów.
    """
    dane = uzycie or {}
    wejscie = int(dane.get("input_tokens") or 0) + int(dane.get("cache_read_input_tokens") or 0)
    zapis = int(dane.get("cache_creation_input_tokens") or 0)
    wyjscie = int(dane.get("output_tokens") or 0)
    za_wejscie = wejscie * stawka("1K_WEJSCIE", DOMYSLNIE_1K_WEJSCIE)
    za_zapis = zapis * stawka("1K_ZAPIS_PAMIECI", DOMYSLNIE_1K_ZAPIS_PAMIECI)
    za_wyjscie = wyjscie * stawka("1K_WYJSCIE", DOMYSLNIE_1K_WYJSCIE)
    za_zetony = (za_wejscie + za_zapis + za_wyjscie + 999) // 1000
    return max(za_zetony + koszt_narzedzi(narzedzia), stawka("MINIMUM", DOMYSLNIE_MINIMUM))


async def stan(database: Database, owner: uuid.UUID) -> StanKredytow:
    """Saldo konta; konto bez wpisu ma saldo zerowe."""
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner)
        if rekord is None:
            return StanKredytow(0, 0, 0)
        return StanKredytow(int(rekord.saldo), int(rekord.przydzielone), int(rekord.zuzyte))


async def _juz_zaksiegowane(database: Database, klucz_stripe: str) -> bool:
    async with database.session() as session:
        return (
            await session.scalar(select(RuchKredytow.id).where(RuchKredytow.klucz_stripe == klucz_stripe))
        ) is not None


async def _zapisz(
    database: Database,
    owner: uuid.UUID,
    zmiana: int,
    powod: str,
    opis: str = "",
    run_id: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
    klucz_stripe: str | None = None,
) -> int:
    """Zmienia saldo i dopisuje wpis do księgi; zwraca saldo po operacji.

    ``klucz_stripe`` czyni zapis idempotentnym: przydział z tego samego obiektu Stripe
    (ponowione zdarzenie, dwa zdarzenia o jednej fakturze) jest już zaksięgowany, więc
    saldo zostaje bez zmian. Wyścig dwóch zapisów rozstrzyga indeks unikalny.
    """
    if not klucz_stripe:
        return await _zapisz_ruch(database, owner, zmiana, powod, opis, run_id, szczegoly, None)
    try:
        return await _zapisz_ruch(database, owner, zmiana, powod, opis, run_id, szczegoly, klucz_stripe)
    except IntegrityError:
        # Drugi zapis tego samego obiektu przegrał wyścig — albo naruszenie dotyczyło czegoś
        # innego (np. równoległe założenie salda konta), i wtedy błąd musi wyjść.
        if await _juz_zaksiegowane(database, klucz_stripe):
            return (await stan(database, owner)).saldo
        raise


async def _zapisz_ruch(
    database: Database,
    owner: uuid.UUID,
    zmiana: int,
    powod: str,
    opis: str,
    run_id: uuid.UUID | None,
    szczegoly: dict[str, Any] | None,
    klucz_stripe: str | None,
) -> int:
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner, with_for_update=True)
        if klucz_stripe is not None and (
            await session.scalar(select(RuchKredytow.id).where(RuchKredytow.klucz_stripe == klucz_stripe))
        ) is not None:
            return int(rekord.saldo) if rekord is not None else 0
        if rekord is None:
            rekord = SaldoKredytow(owner_id=owner, saldo=0, przydzielone=0, zuzyte=0)
            session.add(rekord)
            await session.flush()
        # Saldo nie schodzi poniżej zera: przebieg, który przekroczył przydział, kosztuje
        # tyle, ile zostało. Dług na koncie byłby dla użytkownika niezrozumiały.
        faktyczna = zmiana if zmiana >= 0 else -min(-zmiana, int(rekord.saldo))
        rekord.saldo = int(rekord.saldo) + faktyczna
        if faktyczna >= 0:
            rekord.przydzielone = int(rekord.przydzielone) + faktyczna
        else:
            rekord.zuzyte = int(rekord.zuzyte) - faktyczna
        rekord.updated_at = utcnow()
        session.add(
            RuchKredytow(
                owner_id=owner,
                zmiana=faktyczna,
                saldo_po=int(rekord.saldo),
                powod=powod,
                opis=opis[:200],
                run_id=run_id,
                szczegoly=szczegoly or {},
                klucz_stripe=klucz_stripe,
            )
        )
        return int(rekord.saldo)


async def przydziel(
    database: Database,
    owner: uuid.UUID,
    ile: int,
    powod: str,
    opis: str = "",
    klucz_stripe: str | None = None,
) -> int:
    """Dopisuje kredyty do konta (zakup, odnowienie planu, konto testowe, korekta).

    ``klucz_stripe`` — obiekt Stripe przydziału (faktura, sesja zakupu): drugi przydział
    z tego samego obiektu nic nie zmienia.
    """
    if ile <= 0:
        return (await stan(database, owner)).saldo
    return await _zapisz(database, owner, ile, powod, opis, klucz_stripe=klucz_stripe)


async def obciaz(
    database: Database,
    owner: uuid.UUID,
    ile: int,
    run_id: uuid.UUID,
    uzycie: dict[str, Any] | None = None,
    narzedzia_do: int | None = None,
    opis: str = "Praca agenta",
) -> int:
    """Pomniejsza saldo o koszt zakończonego przebiegu (albo jego części przed wznowieniem).

    ``narzedzia_do`` — najwyższy identyfikator wywołania narzędzia objętego tym obciążeniem:
    wznowiony przebieg rozlicza już tylko wywołania o wyższym (``rozliczone_narzedzia``).
    ``opis`` — wpis w historii konta (zadanie modułu twórczego ma własny).
    """
    if ile <= 0:
        return (await stan(database, owner)).saldo
    szczegoly: dict[str, Any] = {"uzycie": uzycie or {}}
    if narzedzia_do is not None:
        szczegoly[KLUCZ_NARZEDZIA_DO] = narzedzia_do
    saldo = await _zapisz(database, owner, -ile, "przebieg", opis, run_id, szczegoly)
    await _powiadom_o_dostepie(database, owner)
    return saldo


async def rozliczone_narzedzia(database: Database, run_id: uuid.UUID) -> int:
    """Najwyższy identyfikator wywołania narzędzia rozliczonego już w przebiegu (0, gdy żadnego)."""
    async with database.session() as session:
        wpisy = (
            await session.scalars(
                select(RuchKredytow.szczegoly).where(
                    RuchKredytow.run_id == run_id, RuchKredytow.powod == "przebieg"
                )
            )
        ).all()
    return max(
        (int(wpis.get(KLUCZ_NARZEDZIA_DO) or 0) for wpis in wpisy if isinstance(wpis, dict)), default=0
    )


async def _powiadom_o_dostepie(database: Database, owner: uuid.UUID) -> None:
    """Wiadomość o kończącym się albo wyczerpanym dostępie (najwyżej raz na okres rozliczeniowy)."""
    from nexus.platnosci.powiadomienia import po_obciazeniu

    await po_obciazeniu(database, owner)


async def przydziel_z_planu(
    database: Database,
    owner: uuid.UUID,
    plan_kod: str,
    powod: str = "plan",
    probny: bool = False,
    klucz_stripe: str | None = None,
) -> int:
    """Dopisuje kredyty wynikające z planu (uruchomienie subskrypcji, odnowienie okresu).

    ``probny`` daje zakres okresu próbnego (``probny_kredyty``), który obiecuje cennik.
    Plan bez okresu próbnego nie ma węższego zakresu i dostaje pełny przydział.
    """
    from nexus.platnosci.plany import PLAN_DOMYSLNY, pozycja_katalogu

    pozycja = pozycja_katalogu(plan_kod) or pozycja_katalogu(PLAN_DOMYSLNY)
    if pozycja is None:
        return (await stan(database, owner)).saldo
    if probny and pozycja.okres_probny_dni > 0 and pozycja.probny_kredyty > 0:
        opis = f"Plan {pozycja.nazwa}, okres próbny"
        return await przydziel(database, owner, pozycja.probny_kredyty, powod, opis, klucz_stripe)
    opis = f"Plan {pozycja.nazwa}"
    return await przydziel(database, owner, pozycja.kredyty_okresowo, powod, opis, klucz_stripe)


async def pierwszy_przydzial(
    database: Database,
    owner: uuid.UUID,
    plan_kod: str = "",
    powod: str = "start",
    probny: bool = True,
    klucz_stripe: str | None = None,
) -> int:
    """Przydział startowy dla konta, które nigdy żadnego nie dostało.

    Bez tego świeżo założone konto — również konto administratora po instalacji — nie mogłoby
    zlecić ani jednego zadania. Przydział jest jednorazowy: liczy się wcześniejszy przydział
    (``POWODY_PRZYDZIALU``), a nie zerowe saldo po zużyciu. Zakup i wpis zerowy go nie blokują.

    Start to zakres okresu próbnego, nie pełny plan: pełny przydział przychodzi z pierwszą
    opłaconą fakturą. Tej samej funkcji używa faktura otwierająca okres próbny, więc konto,
    które zleciło pracę przed jej nadejściem, nie dostaje zakresu próbnego drugi raz.
    ``probny=False`` daje pełny plan (właściciel instalacji).
    """
    from nexus.platnosci.plany import PLAN_DOMYSLNY

    async with database.session() as session:
        byly_przydzialy = await session.scalar(
            select(func.count())
            .select_from(RuchKredytow)
            .where(
                RuchKredytow.owner_id == owner,
                RuchKredytow.powod.in_(POWODY_PRZYDZIALU),
                RuchKredytow.zmiana > 0,
            )
        )
    if byly_przydzialy:
        return (await stan(database, owner)).saldo
    return await przydziel_z_planu(
        database, owner, plan_kod or PLAN_DOMYSLNY, powod, probny=probny, klucz_stripe=klucz_stripe
    )


async def mial_przydzial(database: Database, owner: uuid.UUID, powod: str) -> bool:
    """Czy konto dostało już przydział z tym powodem (np. „okres-probny”)."""
    async with database.session() as session:
        liczba = await session.scalar(
            select(func.count())
            .select_from(RuchKredytow)
            .where(RuchKredytow.owner_id == owner, RuchKredytow.powod == powod, RuchKredytow.zmiana > 0)
        )
    return bool(liczba)


async def uzupelnij_do(
    database: Database,
    owner: uuid.UUID,
    cel: int,
    powod: str,
    opis: str = "",
    klucz_stripe: str | None = None,
) -> int:
    """Uzupełnia saldo do ``cel`` (saldo := max(saldo, cel)); zwraca saldo po zmianie.

    Okres próbny z kartą ma dać zakres próbny także kontu, które zużyło już start — bez
    dokładania go do resztki startu. ``klucz_stripe`` (faktura otwierająca okres próbny) czyni
    uzupełnienie jednorazowym: ponowione zdarzenie nic nie dopisuje.
    """
    biezace = await stan(database, owner)
    brakuje = cel - biezace.saldo
    if brakuje <= 0:
        return biezace.saldo
    return await przydziel(database, owner, brakuje, powod, opis, klucz_stripe=klucz_stripe)


async def sprawdz_przed_zleceniem(database: Database, owner: uuid.UUID) -> None:
    """Zatrzymuje zlecenie, gdy konto nie ma już kredytów."""
    biezace = await stan(database, owner)
    if biezace.saldo >= PROG_ZLECENIA:
        return
    # Konto bez historii dostaje przydział startowy zamiast odmowy. Właściciel instalacji
    # dostaje pełny plan: nie ma okresu próbnego ani faktury, która by go potem uzupełniła.
    saldo = await pierwszy_przydzial(database, owner, probny=owner != ADMIN_OWNER)
    if saldo < PROG_ZLECENIA:
        await _powiadom_o_dostepie(database, owner)
        raise BrakKredytow(saldo)


async def historia(database: Database, owner: uuid.UUID, limit: int = 50) -> list[dict[str, Any]]:
    """Ostatnie zmiany salda — odpowiedź na pytanie „za co zeszły mi kredyty”."""
    async with database.session() as session:
        wiersze = (
            await session.scalars(
                select(RuchKredytow)
                .where(RuchKredytow.owner_id == owner)
                .order_by(RuchKredytow.created_at.desc())
                .limit(min(limit, 200))
            )
        ).all()
    return [
        {
            "id": str(wiersz.id),
            "zmiana": int(wiersz.zmiana),
            "saldo_po": int(wiersz.saldo_po),
            "powod": wiersz.powod,
            "opis": wiersz.opis,
            "run_id": str(wiersz.run_id) if wiersz.run_id else None,
            "kiedy": wiersz.created_at.isoformat(),
        }
        for wiersz in wiersze
    ]


# --- Doładowanie dostępu kwotą, a nie pakietem ---------------------------------------
#
# Użytkownik nie kupuje „kredytów” i nie widzi ich liczby: wybiera kwotę z cennika, za jaką
# chce przedłużyć pracę z Nexusem. Kredyt zostaje jednostką wewnętrzną — tak samo jak koszt
# maszyny nie jest pozycją na paragonie w kawiarni. Przelicznik trzymamy po naszej
# stronie, żeby dało się go zmienić bez tłumaczenia się użytkownikowi z liczb, których
# nigdy nie widział.

#: Kwoty doładowania w groszach według cennika: tylko te pięć, bez kwoty wpisywanej ręcznie.
KWOTY_DOLADOWANIA_GR: tuple[int, ...] = (2_000, 5_000, 10_000, 15_000, 20_000)

#: Przelicznik doładowania: tyle kredytów za złotówkę, jednakowo dla każdej kwoty.
KREDYTY_ZA_ZLOTOWKE = 30

#: Najniższa i najwyższa kwota z cennika oraz kwoty wyboru pokazywane w interfejsie.
MINIMUM_DOLADOWANIA_GR = KWOTY_DOLADOWANIA_GR[0]
MAKSIMUM_DOLADOWANIA_GR = KWOTY_DOLADOWANIA_GR[-1]
KWOTY_SZYBKIE_GR: tuple[int, ...] = KWOTY_DOLADOWANIA_GR


def kredyty_za_kwote(kwota_gr: int) -> int:
    """Ile kredytów dopisujemy za wpłatę w groszach: tylko kwoty z cennika, 30 kredytów za złotówkę."""
    if kwota_gr not in KWOTY_DOLADOWANIA_GR:
        return 0
    return kwota_gr * KREDYTY_ZA_ZLOTOWKE // 100


def udzial_zuzycia(stan_konta: StanKredytow) -> float:
    """Jaka część przydziału została zużyta — liczba od 0 do 1, bez wartości bezwzględnych.

    Interfejs pokazuje z tego pasek. Gdy konto nie dostało jeszcze żadnego przydziału,
    nie ma czego dzielić i pasek stoi na zerze zamiast na „pełnym zużyciu”.
    """
    if stan_konta.przydzielone <= 0:
        return 0.0
    return min(1.0, stan_konta.zuzyte / stan_konta.przydzielone)
