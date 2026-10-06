"""Limity planu konta rozstrzygane po stronie serwera Nexus Home.

Limity rozstrzyga aktywna subskrypcja konta, nigdy dane przysłane przez klienta. Członek
opłaconej grupy bierze je z subskrypcji założyciela (``limity_uzytkownika``). Nexus Home
egzekwuje przydział kredytów (``nexus_home/platnosci/kredyty.py``) i liczbę miejsc grupy;
pozostałe limity egzekwują aplikacje, które dostają je w odpowiedzi
``GET /api/konto/platnosci/subskrypcja``.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from nexus_home.db import Database
from nexus_home.platnosci.grupy import subskrypcja_grupy
from nexus_home.platnosci.model import STATUS_PROBNA, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.platnosci.plany import PLAN_DOMYSLNY, limity_pozycji, pozycja_katalogu
from nexus_home.platnosci.uslugi import subskrypcja_uzytkownika


@dataclass(frozen=True)
class Limity:
    """Limity obowiązujące użytkownika wraz z planem, z którego wynikają."""

    plan: str
    nazwa_planu: str
    status: str
    zadania_rownolegle: int
    automatyzacje: int
    konta: int
    # Przestrzeń konta w MB — wspólna dla plików, chmury i skrzynek pocztowych.
    przestrzen_mb: int = 0
    skrzynki: int = 0
    wersjonowanie: bool = False
    synchronizacja: bool = False
    # Czy konto jest w okresie próbnym: zakres jest wtedy węższy niż w opłaconym planie.
    probny: bool = False

    def mapa(self) -> dict[str, int]:
        """Limity jako słownik (odpowiedź API, interfejs)."""
        return {
            "zadania_rownolegle": self.zadania_rownolegle,
            "automatyzacje": self.automatyzacje,
            "konta": self.konta,
            "przestrzen_mb": self.przestrzen_mb,
            "skrzynki": self.skrzynki,
            "wersjonowanie": int(self.wersjonowanie),
            "synchronizacja": int(self.synchronizacja),
        }


def opis_przestrzeni(mb: int) -> str:
    """Przestrzeń w postaci, w jakiej mówi o niej człowiek: „100 MB”, „1 GB”, „10 GB”."""
    if mb < 1024:
        return f"{mb} MB"
    gb = mb / 1024
    return f"{gb:.0f} GB" if gb == int(gb) else f"{gb:.1f} GB"


def limity_planu(kod: str, status: str) -> Limity:
    """Limity dla kodu planu; nieznany plan i brak opłaty dają plan domyślny.

    Okres próbny (``status`` = ``probna``) nie jest osobnym planem: to ten sam plan
    z węższym zakresem. Poczta i wersje plików są wtedy wyłączone, a przestrzeń
    zmniejszona — darmowa skrzynka zakładana samoobsługowo jest dokładnie tym, co
    spamerzy biorą masowo, a blokada domeny dotyka wszystkich użytkowników naraz.
    """
    uprawniony = status in STATUSY_UPRAWNIAJACE
    pozycja = pozycja_katalogu(kod) if uprawniony else None
    if pozycja is None:
        pozycja = pozycja_katalogu(PLAN_DOMYSLNY)
    assert pozycja is not None  # katalog zawsze zawiera plan domyślny
    wartosci = limity_pozycji(pozycja)
    # Konto bez opłaconego planu ma ten sam wąski zakres co okres próbny. Żaden plan nie
    # jest już bezpłatny, więc rezygnacja albo brak zakupu nie może zostawiać pełnego
    # miejsca ani skrzynki pocztowej.
    probny = not uprawniony or (status == STATUS_PROBNA and pozycja.okres_probny_dni > 0)
    return Limity(
        plan=pozycja.kod,
        nazwa_planu=pozycja.nazwa,
        status=status,
        zadania_rownolegle=int(wartosci.get("zadania_rownolegle", 1)),
        automatyzacje=0 if probny else int(wartosci.get("automatyzacje", 0)),
        konta=int(wartosci.get("konta", 1)),
        przestrzen_mb=(pozycja.probny_przestrzen_mb if probny else pozycja.przestrzen_mb),
        skrzynki=0 if probny else pozycja.skrzynki_poczty,
        wersjonowanie=pozycja.wersjonowanie and not probny,
        synchronizacja=pozycja.synchronizacja and not probny,
        probny=probny,
    )


def limity_subskrypcji(subskrypcja: Subskrypcja | None) -> Limity:
    """Limity wynikające z rekordu subskrypcji (brak rekordu = plan domyślny)."""
    if subskrypcja is None:
        return limity_planu(PLAN_DOMYSLNY, "brak")
    return limity_planu(subskrypcja.plan_kod, subskrypcja.status)


async def limity_uzytkownika(database: Database, uzytkownik: str) -> Limity:
    """Limity konta o podanym identyfikatorze.

    Członek opłaconej grupy ma limity planu Grupa z subskrypcji założyciela
    (``grupy.subskrypcja_grupy``) — tak jak założyciel, choć sam planu nie kupował.
    """
    try:
        konto: uuid.UUID | None = uuid.UUID(uzytkownik)
    except ValueError:
        konto = None
    grupowa = await subskrypcja_grupy(database, konto) if konto is not None else None
    if grupowa is not None:
        return limity_subskrypcji(grupowa)
    return limity_subskrypcji(await subskrypcja_uzytkownika(database, uzytkownik))
