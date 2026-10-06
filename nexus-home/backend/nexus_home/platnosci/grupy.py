"""Grupa: wspólna pula dostępu, miejsca i przekazanie roli założyciela.

Plan „Grupa” kosztuje za każdego użytkownika, a dostęp kupuje jeden — założyciel. Tutaj
leży mechanika, która to realizuje. Najważniejsza jest jedna funkcja:
``konto_rozliczeniowe`` — konto, z którego schodzi praca. Dla osoby prywatnej to ona sama,
dla członka grupy to założyciel. Wszystko inne (zaproszenia, miejsca, przekazanie roli)
obsługuje ten sam plik, żeby reguły grupy nie rozłaziły się po module płatności.

Zasady, których pilnują funkcje niżej:

* konto należy najwyżej do jednej grupy (warunek jednoznaczności w tabeli);
* liczba miejsc bierze się z planu założyciela, nie z ustawienia w grupie;
* założyciel jest dokładnie jeden — przekazanie roli zamienia ją z członkiem, a nie dodaje
  drugiego założyciela;
* zaproszenie jest jednorazowe, wygasa i w bazie leży wyłącznie jako skrót tokenu;
* przyjmuje je wyłącznie konto o adresie z zaproszenia i tylko wtedy, gdy w grupie jest
  wolne miejsce; odsyłacz do przyjęcia powstaje w jednym miejscu (``odsylacz_zaproszenia``).
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from urllib.parse import urlencode

from sqlalchemy import delete, select

from nexus.db import Database, utcnow
from nexus.models.grupy import (
    MIEJSC_DOMYSLNIE,
    ROLA_CZLONEK,
    ROLA_ZALOZYCIEL,
    WAZNOSC_ZAPROSZENIA_DNI,
    CzlonekGrupy,
    Grupa,
    ZaproszenieGrupy,
)
from nexus.models.portal import PortalUser
from nexus.platnosci.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus.platnosci.plany import pozycja_katalogu

#: Plan, który w ogóle pozwala założyć grupę.
PLAN_GRUPY = "zespol"

#: Adres w aplikacji, pod którym zaproszony przyjmuje zaproszenie: moduł Płatności, sekcja Grupa.
ADRES_PRZYJECIA = "/m/platnosci"
#: Parametr odsyłacza z tokenem zaproszenia; ten sam czyta interfejs (`platnosci/Grupa.tsx`).
PARAMETR_ZAPROSZENIA = "zaproszenie"


class BladGrupy(Exception):
    """Powód odmowy opisany dla użytkownika (trafia do interfejsu bez zmian)."""


@dataclass(frozen=True)
class CzlonekOpis:
    """Członek grupy w postaci pokazywanej w interfejsie."""

    uzytkownik_id: uuid.UUID
    email: str
    nazwa: str
    rola: str


@dataclass(frozen=True)
class PodgladZaproszenia:
    """Zaproszenie tak, jak widzi je zaproszony, zanim je przyjmie."""

    grupa: str
    zalozyciel: str
    zalozyciel_email: str
    email: str
    wygasa_at: datetime


@dataclass(frozen=True)
class PlanGrupyCzlonka:
    """Plan Grupa, na którym pracuje członek opłaconej grupy — kupił go założyciel."""

    grupa: str
    zalozyciel: str
    zalozyciel_email: str
    subskrypcja: Subskrypcja

    @property
    def opis_zalozyciela(self) -> str:
        """Założyciel tak, jak nazywa go komunikat: nazwa konta, bez niej adres e-mail."""
        return self.zalozyciel or self.zalozyciel_email


def _skrot(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def odsylacz_zaproszenia(token: str, adres_bazowy: str = "") -> str:
    """Odsyłacz, którym zaproszony przyjmuje zaproszenie — jedyne miejsce, w którym powstaje.

    Bez ``adres_bazowy`` zwraca ścieżkę w tej witrynie (interfejs dokleja do niej swój adres),
    z nim adres pełny, np. do wiadomości e-mail: ``odsylacz_zaproszenia(token, settings.public_url)``.

    Token stoi we fragmencie (``#zaproszenie=…``), nie w zapytaniu: przeglądarka nie wysyła
    fragmentu do serwera, więc token nie trafia do dziennika dostępu bramy ani do nagłówka
    Referer. Interfejs czyta go z fragmentu i przyjmuje zaproszenie żądaniem POST; stare
    odsyłacze z ``?zaproszenie=`` obsługuje nadal przez okres ważności zaproszeń.
    """
    fragment = urlencode({PARAMETR_ZAPROSZENIA: token})
    return f"{adres_bazowy.rstrip('/')}{ADRES_PRZYJECIA}#{fragment}"


def miejsca_planu(plan_kod: str) -> int:
    """Ile kont mieści się w grupie przy tym planie (gdy nie ma opłaconej subskrypcji)."""
    pozycja = pozycja_katalogu(plan_kod)
    if pozycja is None:
        return MIEJSC_DOMYSLNIE
    return int(pozycja.limity.get("konta") or MIEJSC_DOMYSLNIE)


async def miejsca_grupy(database: Database, zalozyciel: uuid.UUID) -> int:
    """Liczba miejsc, za które naprawdę zapłacono.

    Plan „Grupa” kosztuje za każdego użytkownika i liczbę miejsc ustala kupujący w kasie
    Stripe. Bierzemy ją z subskrypcji, a nie z limitu planu — limit jest tylko wartością
    zastępczą, dopóki subskrypcji nie ma (konto testowe, okres przed pierwszą płatnością).
    """
    async with database.session() as session:
        rekord = await session.scalar(
            select(Subskrypcja).where(Subskrypcja.uzytkownik == str(zalozyciel))
        )
    if rekord is not None and rekord.plan_kod == PLAN_GRUPY and rekord.miejsca > 1:
        return rekord.miejsca
    return miejsca_planu(PLAN_GRUPY)


async def czlonkostwo(database: Database, uzytkownik: uuid.UUID) -> CzlonekGrupy | None:
    """Wpis przynależności konta do grupy albo ``None``."""
    async with database.session() as session:
        return await session.scalar(
            select(CzlonekGrupy).where(CzlonekGrupy.uzytkownik_id == uzytkownik)
        )


async def konto_rozliczeniowe(database: Database, uzytkownik: uuid.UUID) -> uuid.UUID:
    """Konto, z którego schodzi praca tego użytkownika.

    Dla osoby poza grupą — ona sama. Dla członka grupy — założyciel, bo to jego pulę
    dostępu kupiono dla całej grupy. Założyciel rozlicza się sam ze sobą.
    """
    wpis = await czlonkostwo(database, uzytkownik)
    if wpis is None:
        return uzytkownik
    async with database.session() as session:
        grupa = await session.get(Grupa, wpis.grupa_id)
    return grupa.zalozyciel_id if grupa is not None else uzytkownik


async def oplacony_plan_grupy(database: Database, konto: uuid.UUID) -> Subskrypcja | None:
    """Własna subskrypcja planu Grupa konta, o ile uprawnia do planu, albo ``None``."""
    # Odczyt bez ``subskrypcja_uzytkownika``: ta zakłada brakujący rekord, a tu tylko pytamy.
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto)))
    if rekord is None or rekord.plan_kod != PLAN_GRUPY or rekord.status not in STATUSY_UPRAWNIAJACE:
        return None
    return rekord


async def subskrypcja_grupy(database: Database, uzytkownik: uuid.UUID) -> Subskrypcja | None:
    """Opłacona subskrypcja planu Grupa, na której pracuje członek grupy, albo ``None``.

    Członek nie kupuje planu — kupił go założyciel dla całej grupy, więc limity planu
    (przestrzeń, zadania naraz, synchronizacja) członek bierze z jego subskrypcji. Założyciel
    i konto spoza grupy dostają ``None``: rozstrzyga ich własna subskrypcja. Po wyjściu
    z grupy albo po wygaśnięciu subskrypcji założyciela członek wraca do własnego planu.
    """
    zalozyciel = await konto_rozliczeniowe(database, uzytkownik)
    if zalozyciel == uzytkownik:
        return None
    return await oplacony_plan_grupy(database, zalozyciel)


async def plan_grupy_czlonka(database: Database, uzytkownik: uuid.UUID | str) -> PlanGrupyCzlonka | None:
    """Plan Grupa członka opłaconej grupy: nazwa grupy, założyciel i jego subskrypcja.

    Rozstrzyga ten sam warunek co limity (``subskrypcja_grupy``), więc widok planu i odmowa
    zakupu zmieniają się dokładnie wtedy, gdy limity. Założyciel, konto spoza grupy, członek
    grupy bez opłaty i klucz niebędący identyfikatorem konta dostają ``None``.
    """
    if isinstance(uzytkownik, str):
        try:
            uzytkownik = uuid.UUID(uzytkownik)
        except ValueError:
            return None
    subskrypcja = await subskrypcja_grupy(database, uzytkownik)
    if subskrypcja is None:
        return None
    grupa = await grupa_uzytkownika(database, uzytkownik)
    if grupa is None:
        return None
    async with database.session() as session:
        zalozyciel = await session.get(PortalUser, grupa.zalozyciel_id)
    return PlanGrupyCzlonka(
        grupa=(grupa.nazwa or "").strip(),
        zalozyciel=(zalozyciel.name or "").strip() if zalozyciel is not None else "",
        zalozyciel_email=(zalozyciel.email or "").strip() if zalozyciel is not None else "",
        subskrypcja=subskrypcja,
    )


async def konta_wspolnego_limitu_zadan(database: Database, uzytkownik: uuid.UUID) -> list[uuid.UUID]:
    """Konta, których trwające zadania liczą się razem do limitu „zadania naraz”.

    Plan Grupa obiecuje zadania naraz dla całej grupy („kilka osób pracuje jednocześnie”),
    więc w opłaconej grupie liczą się przebiegi wszystkich członków i założyciela. Poza grupą
    i w grupie bez opłaconego planu (każdy ma wtedy limit własnego planu) — samo konto.
    """
    grupa = await grupa_uzytkownika(database, uzytkownik)
    if grupa is None or await oplacony_plan_grupy(database, grupa.zalozyciel_id) is None:
        return [uzytkownik]
    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(CzlonekGrupy.uzytkownik_id).where(CzlonekGrupy.grupa_id == grupa.id)
                )
            ).all()
        )


async def grupa_uzytkownika(database: Database, uzytkownik: uuid.UUID) -> Grupa | None:
    """Grupa, do której należy konto (jako założyciel albo członek)."""
    wpis = await czlonkostwo(database, uzytkownik)
    if wpis is None:
        return None
    async with database.session() as session:
        return await session.get(Grupa, wpis.grupa_id)


async def czlonkowie(database: Database, grupa_id: uuid.UUID) -> list[CzlonekOpis]:
    """Skład grupy z adresami i nazwami kont; założyciel zawsze pierwszy."""
    async with database.session() as session:
        wpisy = (
            await session.scalars(select(CzlonekGrupy).where(CzlonekGrupy.grupa_id == grupa_id))
        ).all()
        konta = {
            konto.id: konto
            for konto in (
                await session.scalars(
                    select(PortalUser).where(PortalUser.id.in_([w.uzytkownik_id for w in wpisy]))
                )
            ).all()
        }
    opisy = [
        CzlonekOpis(
            uzytkownik_id=wpis.uzytkownik_id,
            email=konta[wpis.uzytkownik_id].email if wpis.uzytkownik_id in konta else "",
            nazwa=konta[wpis.uzytkownik_id].name if wpis.uzytkownik_id in konta else "",
            rola=wpis.rola,
        )
        for wpis in wpisy
    ]
    return sorted(opisy, key=lambda o: (o.rola != ROLA_ZALOZYCIEL, o.email))


async def zaloz(database: Database, zalozyciel: uuid.UUID, nazwa: str = "") -> Grupa:
    """Zakłada grupę. Wymaga planu grupowego i wolnego konta (nikt nie jest w dwóch grupach)."""
    async with database.session() as session:
        konto = await session.get(PortalUser, zalozyciel)
    if konto is None:
        # Konto administratora instalacji nie jest kontem klienta: nie ma planu, nie ma
        # subskrypcji i nie ma czego rozliczać. Grupę zakłada się z konta założonego
        # w portalu — to ono kupuje plan i to z jego puli schodzi praca grupy.
        raise BladGrupy(
            "Grupę zakłada się z konta klienta założonego w portalu, na planie Grupa. "
            "To konto nie jest kontem klienta."
        )
    # Plan Grupa rozstrzyga opłacona subskrypcja (zakup w kasie albo zmiana planu w aplikacji);
    # ``PortalUser.plan`` zostaje dla kont, którym plan nadano ręcznie — webhook go nie ustawia.
    na_planie_grupy = (konto.plan or "").strip().lower() == PLAN_GRUPY
    if not na_planie_grupy and await oplacony_plan_grupy(database, zalozyciel) is None:
        raise BladGrupy("Grupę zakłada się na planie Grupa — najpierw zmień plan.")
    if await czlonkostwo(database, zalozyciel) is not None:
        raise BladGrupy("To konto już należy do grupy.")
    grupa = Grupa(zalozyciel_id=zalozyciel, nazwa=(nazwa or "").strip()[:120])
    async with database.session() as session:
        session.add(grupa)
        await session.flush()
        session.add(
            CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=zalozyciel, rola=ROLA_ZALOZYCIEL)
        )
    return grupa


async def _sprawdz_zalozyciela(database: Database, grupa: Grupa, kto: uuid.UUID) -> None:
    if grupa.zalozyciel_id != kto:
        raise BladGrupy("To może zrobić wyłącznie założyciel grupy.")


async def zapros(database: Database, grupa: Grupa, zapraszajacy: uuid.UUID, email: str) -> str:
    """Tworzy jednorazowe zaproszenie i zwraca token do wysłania na podany adres."""
    await _sprawdz_zalozyciela(database, grupa, zapraszajacy)
    adres = (email or "").strip().lower()
    if "@" not in adres or len(adres) > 320:
        raise BladGrupy("Podaj poprawny adres e-mail.")

    miejsca = await miejsca_grupy(database, grupa.zalozyciel_id)
    obecni = await czlonkowie(database, grupa.id)
    oczekujace = await zaproszenia_oczekujace(database, grupa.id)
    if len(obecni) + len(oczekujace) >= miejsca:
        raise BladGrupy(
            f"Grupa ma {miejsca} miejsc i wszystkie są zajęte albo zaproszone. "
            "Usuń kogoś albo odwołaj zaproszenie."
        )
    if any(pozycja.email == adres for pozycja in obecni):
        raise BladGrupy("Ta osoba już jest w grupie.")

    token = secrets.token_urlsafe(32)
    async with database.session() as session:
        session.add(
            ZaproszenieGrupy(
                token_hash=_skrot(token),
                grupa_id=grupa.id,
                email=adres,
                zaprosil_id=zapraszajacy,
                wygasa_at=utcnow() + timedelta(days=WAZNOSC_ZAPROSZENIA_DNI),
            )
        )
    return token


async def zaproszenia_oczekujace(database: Database, grupa_id: uuid.UUID) -> list[ZaproszenieGrupy]:
    """Zaproszenia jeszcze nieprzyjęte i jeszcze ważne."""
    teraz = utcnow()
    async with database.session() as session:
        wszystkie = (
            await session.scalars(
                select(ZaproszenieGrupy).where(ZaproszenieGrupy.grupa_id == grupa_id)
            )
        ).all()
    return [z for z in wszystkie if z.przyjete_at is None and z.wygasa_at > teraz]


async def _zaproszenie_do_przyjecia(
    database: Database, token: str, uzytkownik: uuid.UUID
) -> tuple[ZaproszenieGrupy, Grupa]:
    """Zaproszenie i jego grupa, o ile to konto może je teraz przyjąć; inaczej ``BladGrupy``.

    Podgląd i przyjęcie sprawdzają to samo w tej samej kolejności, więc odmowa brzmi tak samo
    przed kliknięciem i po nim. Adres konta idzie przed grupą: nazwy grupy ani założyciela nie
    dostaje konto, na którego adres zaproszenia nie wystawiono.
    """
    async with database.session() as session:
        zaproszenie = await session.get(ZaproszenieGrupy, _skrot(token))
    if zaproszenie is None:
        raise BladGrupy("Zaproszenie jest nieznane albo zostało już wykorzystane.")
    if zaproszenie.przyjete_at is not None:
        raise BladGrupy("To zaproszenie zostało już wykorzystane.")
    if zaproszenie.wygasa_at <= utcnow():
        raise BladGrupy("Zaproszenie straciło ważność — poproś o nowe.")

    async with database.session() as session:
        konto = await session.get(PortalUser, uzytkownik)
        grupa = await session.get(Grupa, zaproszenie.grupa_id)
    if konto is None:
        raise BladGrupy("Nie znaleziono konta.")
    # Zaproszenie idzie na konkretny adres; przyjęcie z innego konta byłoby
    # wejściem do cudzej grupy na cudzy rachunek. Adres przed przynależnością: członek innej
    # grupy z cudzym odsyłaczem ma usłyszeć „inny adres”, a nie „najpierw wyjdź z grupy”.
    if konto.email.strip().lower() != zaproszenie.email:
        raise BladGrupy("Zaproszenie wystawiono na inny adres e-mail.")
    if await czlonkostwo(database, uzytkownik) is not None:
        raise BladGrupy("To konto już należy do grupy — najpierw z niej wyjdź.")
    if grupa is None:
        raise BladGrupy("Grupa już nie istnieje.")
    # Miejsca sprawdza już zapraszanie, ale ich liczba potrafi potem spaść: założyciel
    # zmniejsza ją w portalu Stripe albo subskrypcja wygasa i zostaje limit planu.
    if len(await czlonkowie(database, grupa.id)) >= await miejsca_grupy(database, grupa.zalozyciel_id):
        raise BladGrupy(
            "Wszystkie miejsca w grupie są już zajęte — poproś założyciela o zwolnienie "
            "albo dokupienie miejsca."
        )
    return zaproszenie, grupa


async def podglad_zaproszenia(
    database: Database, token: str, uzytkownik: uuid.UUID
) -> PodgladZaproszenia:
    """Grupa, założyciel i termin ważności — to, co zaproszony widzi przed przyjęciem.

    Warunki są te same co przy przyjęciu, więc odmowa pada już tutaj, zanim ktoś kliknie
    „Przyjmij”, a dane grupy dostaje wyłącznie konto, na którego adres wystawiono zaproszenie.
    """
    zaproszenie, grupa = await _zaproszenie_do_przyjecia(database, token, uzytkownik)
    async with database.session() as session:
        zalozyciel = await session.get(PortalUser, grupa.zalozyciel_id)
    return PodgladZaproszenia(
        grupa=grupa.nazwa,
        zalozyciel=zalozyciel.name if zalozyciel is not None else "",
        zalozyciel_email=zalozyciel.email if zalozyciel is not None else "",
        email=zaproszenie.email,
        wygasa_at=zaproszenie.wygasa_at,
    )


async def przyjmij(database: Database, token: str, uzytkownik: uuid.UUID) -> Grupa:
    """Przyjmuje zaproszenie: konto wchodzi do grupy i od tej chwili pracuje na jej puli."""
    zaproszenie, grupa = await _zaproszenie_do_przyjecia(database, token, uzytkownik)
    async with database.session() as session:
        # Stan zaproszenia jeszcze raz w sesji zapisu: przyjęte między sprawdzeniem a zapisem
        # (druga karta, drugie kliknięcie) kończy się czytelną odmową.
        wpis = await session.get(ZaproszenieGrupy, zaproszenie.token_hash)
        if wpis is None:
            raise BladGrupy("Zaproszenie jest nieznane albo zostało już wykorzystane.")
        if wpis.przyjete_at is not None:
            raise BladGrupy("To zaproszenie zostało już wykorzystane.")
        session.add(CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=uzytkownik, rola=ROLA_CZLONEK))
        wpis.przyjete_at = utcnow()
    return grupa


async def usun_czlonka(database: Database, grupa: Grupa, kto: uuid.UUID, kogo: uuid.UUID) -> None:
    """Usuwa członka z grupy. Założyciela nie da się usunąć — najpierw przekazuje rolę."""
    if kto != kogo:
        await _sprawdz_zalozyciela(database, grupa, kto)
    if kogo == grupa.zalozyciel_id:
        raise BladGrupy(
            "Założyciel nie może wyjść z grupy, dopóki nie przekaże roli komuś innemu."
        )
    async with database.session() as session:
        await session.execute(
            delete(CzlonekGrupy).where(
                CzlonekGrupy.grupa_id == grupa.id, CzlonekGrupy.uzytkownik_id == kogo
            )
        )


async def przekaz_zalozyciela(database: Database, grupa: Grupa, kto: uuid.UUID, komu: uuid.UUID) -> None:
    """Przekazuje rolę założyciela innemu członkowi grupy (role się zamieniają).

    Od tej chwili to nowy założyciel płaci i jego pula obsługuje grupę — dlatego rola
    wędruje w całości, a nie w postaci drugiego założyciela obok pierwszego. Subskrypcja
    Stripe nie przechodzi razem z rolą, więc odbiorca musi mieć własny opłacony plan Grupa:
    inaczej członkowie straciliby limity planu, a płacący zostałby zwykłym członkiem.
    """
    await _sprawdz_zalozyciela(database, grupa, kto)
    if komu == kto:
        raise BladGrupy("Ta osoba już jest założycielem.")
    wpis = await czlonkostwo(database, komu)
    if wpis is None or wpis.grupa_id != grupa.id:
        raise BladGrupy("Ta osoba nie należy do grupy.")
    if await oplacony_plan_grupy(database, komu) is None:
        raise BladGrupy(
            "Rolę założyciela można przekazać tylko osobie, która ma własny, opłacony plan Grupa. "
            "Subskrypcja opłacająca grupę zostaje na Twoim koncie, więc bez niej grupa straciłaby "
            "limity planu i wspólną pulę pracy."
        )
    async with database.session() as session:
        nowy = await session.scalar(
            select(CzlonekGrupy).where(
                CzlonekGrupy.grupa_id == grupa.id, CzlonekGrupy.uzytkownik_id == komu
            )
        )
        if nowy is None:
            raise BladGrupy("Ta osoba nie należy do grupy.")
        stary = await session.scalar(
            select(CzlonekGrupy).where(
                CzlonekGrupy.grupa_id == grupa.id, CzlonekGrupy.uzytkownik_id == kto
            )
        )
        nowy.rola = ROLA_ZALOZYCIEL
        if stary is not None:
            stary.rola = ROLA_CZLONEK
        rekord = await session.get(Grupa, grupa.id)
        if rekord is not None:
            rekord.zalozyciel_id = komu
            rekord.updated_at = utcnow()


@dataclass(frozen=True)
class RozwiazanaGrupa:
    """Grupa rozwiązana przy zmianie planu: nazwa i konta członków do powiadomienia."""

    grupa_id: uuid.UUID
    nazwa: str
    czlonkowie: list[uuid.UUID]


async def czlonkowie_do_odlaczenia(database: Database, zalozyciel: uuid.UUID) -> list[uuid.UUID]:
    """Członkowie grupy założyciela (bez niego), którzy stracą wspólny plan przy wyjściu z Grupy."""
    grupa = await grupa_uzytkownika(database, zalozyciel)
    if grupa is None or grupa.zalozyciel_id != zalozyciel:
        return []
    return [c.uzytkownik_id for c in await czlonkowie(database, grupa.id) if c.uzytkownik_id != zalozyciel]


async def rozwiaz_po_zmianie_planu(database: Database, zalozyciel: uuid.UUID) -> RozwiazanaGrupa | None:
    """Założyciel przeszedł z planu Grupa na plan jednoosobowy: grupa przestaje istnieć.

    Plan bez opłaty za miejsca nie utrzymuje grupy (``zaloz`` wymaga planu Grupa), więc członkowie
    wracają do własnych planów od razu, a nie dopiero wtedy, gdy ktoś zauważy pustą grupę.
    ``None`` — konto nie jest założycielem żadnej grupy.
    """
    grupa = await grupa_uzytkownika(database, zalozyciel)
    if grupa is None or grupa.zalozyciel_id != zalozyciel:
        return None
    odlaczani = await czlonkowie_do_odlaczenia(database, zalozyciel)
    await rozwiaz(database, grupa, zalozyciel)
    return RozwiazanaGrupa(grupa.id, (grupa.nazwa or "").strip(), odlaczani)


async def rozwiaz(database: Database, grupa: Grupa, kto: uuid.UUID) -> None:
    """Rozwiązuje grupę — członkowie wracają do rozliczania się na własnych kontach."""
    await _sprawdz_zalozyciela(database, grupa, kto)
    async with database.session() as session:
        await session.execute(delete(CzlonekGrupy).where(CzlonekGrupy.grupa_id == grupa.id))
        await session.execute(delete(ZaproszenieGrupy).where(ZaproszenieGrupy.grupa_id == grupa.id))
        rekord = await session.get(Grupa, grupa.id)
        if rekord is not None:
            await session.delete(rekord)
