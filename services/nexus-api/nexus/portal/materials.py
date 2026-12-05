# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/materials.py
# Responsibility:   Implements materials.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wczytywanie materiałów portalu z plików Markdown do bazy treści.

Blog, centrum wiedzy i dokumentacja trzymają treść w bazie (``portal_content``), a nie na dysku,
bo portal buduje z niej adresy, zajawki, indeks wyszukiwania i mapę witryny. Materiały powstają
jednak w repozytorium — jako pliki, które da się przejrzeć w historii zmian. Ten moduł przenosi
jedne w drugie: czyta katalog plików ``NN-adres.md`` i zapisuje je jako pozycje wybranego rodzaju.

Zapis jest powtarzalny: pozycja o tym samym rodzaju i adresie zostaje nadpisana, a nie powielona,
więc poprawiony plik wystarczy wczytać ponownie. Domyślnie materiał ląduje jako szkic — publikacja
jest osobną decyzją (``--opublikuj`` albo panel administratora).
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from nexus.db import Database
from nexus.models.portal import PortalContent
from nexus.portal import content as tresc
from nexus.portal import repository as repozytorium
from nexus.portal.repository import BrakTresci, DaneTresci
from nexus.repo_layout import CODE_ROOT

# Nazwa pliku: dwucyfrowy numer porządkowy, myślnik, adres pozycji. Numer ustala kolejność
# w spisie dokumentacji; pozostałe rodzaje sortują się datą, więc tam jest tylko informacją.
NAZWA = re.compile(r"^(?P<numer>\d{2})-(?P<slug>[a-z0-9-]+)\.md$")
# Pliki katalogu, które nie są materiałem (opis katalogu dla człowieka).
POMIJANE = frozenset({"README.md"})


class BladMaterialu(ValueError):
    """Plik nie nadaje się na pozycję treści portalu."""


#: Pola metadanych, które plik może podać w bloku ``---`` na początku (klucz: opis).
#: Wyszukiwarka pokazuje tytuł SEO i opis zamiast nagłówka i zajawki z treści — bez nich
#: wynik miał tytuł pisany dla czytelnika portalu, a opis ucięty z pierwszego akapitu.
POLA_METADANYCH = {
    "seo_tytul": "tytuł w wynikach wyszukiwania (ok. 50–60 znaków)",
    "seo_opis": "opis w wynikach wyszukiwania (ok. 120–155 znaków)",
    "zajawka": "zajawka na listach portalu",
    "znaczniki": "znaczniki po przecinku",
    "autor": "podpis pod pozycją",
    "opublikowano": "data publikacji RRRR-MM-DD (datePublished); bez niej — chwila pierwszego wczytania",
    "zmieniono": "data zmiany treści RRRR-MM-DD (lastmod, dateModified); bez niej — data publikacji",
}


@dataclass(frozen=True)
class Material:
    """Pozycja treści odczytana z pliku, gotowa do zapisu."""

    rodzaj: str
    slug: str
    tytul: str
    tresc_md: str
    pozycja: int
    zajawka: str = ""
    seo_tytul: str = ""
    seo_opis: str = ""
    znaczniki: tuple[str, ...] = ()
    autor: str = ""
    #: Daty z nagłówka materiału. ``lastmod`` w mapie witryny i ``datePublished`` w danych
    #: strukturalnych mają opisywać treść, a nie chwilę, w której ktoś ją wczytał do bazy.
    opublikowano: datetime | None = None
    zmieniono: datetime | None = None


def _data(plik: Path, klucz: str, wartosc: str) -> datetime | None:
    """Data z nagłówka: ``RRRR-MM-DD`` albo pełny znacznik ISO; brak strefy znaczy UTC."""
    if not wartosc:
        return None
    try:
        data = datetime.fromisoformat(wartosc)
    except ValueError as blad:
        raise BladMaterialu(
            f"{plik.name}: pole „{klucz}” ma mieć postać RRRR-MM-DD, jest „{wartosc}”."
        ) from blad
    return data if data.tzinfo else data.replace(tzinfo=UTC)


def _metadane(plik: Path, wiersze: list[str]) -> tuple[dict[str, str], list[str]]:
    """Blok ``---`` z wierszami ``klucz: wartość`` na początku pliku i reszta wierszy."""
    if not wiersze or wiersze[0].strip() != "---":
        return {}, wiersze
    koniec = next((i for i, wiersz in enumerate(wiersze[1:], 1) if wiersz.strip() == "---"), None)
    if koniec is None:
        raise BladMaterialu(f"{plik.name}: blok metadanych „---” nie ma zamknięcia.")
    pola: dict[str, str] = {}
    for wiersz in wiersze[1:koniec]:
        if not wiersz.strip():
            continue
        klucz, dwukropek, wartosc = wiersz.partition(":")
        klucz = klucz.strip()
        if not dwukropek or klucz not in POLA_METADANYCH:
            znane = ", ".join(POLA_METADANYCH)
            raise BladMaterialu(f"{plik.name}: nieznane pole metadanych „{klucz}” (dozwolone: {znane}).")
        pola[klucz] = wartosc.strip()
    return pola, wiersze[koniec + 1 :]


def _rozbierz(plik: Path, rodzaj: str) -> Material:
    """Materiał z pojedynczego pliku; tytuł bierze z nagłówka ``# ``, resztę traktuje jako treść.

    Plik może zaczynać się blokiem metadanych (``POLA_METADANYCH``) między wierszami ``---``.
    """
    nazwa = NAZWA.match(plik.name)
    if nazwa is None:
        raise BladMaterialu(f"{plik.name}: nazwa musi mieć postać „NN-adres.md”.")
    pola, wiersze = _metadane(plik, plik.read_text(encoding="utf-8").splitlines())
    naglowek = next((i for i, wiersz in enumerate(wiersze) if wiersz.startswith("# ")), None)
    if naglowek is None:
        raise BladMaterialu(f"{plik.name}: brak nagłówka „# Tytuł” w pierwszych wierszach.")
    tytul = wiersze[naglowek][2:].strip()
    if not tytul:
        raise BladMaterialu(f"{plik.name}: nagłówek „# ” jest pusty.")
    # Tytuł rysuje strona pozycji osobno (``frontend/src/portal/pages/entry.tsx``), więc treść
    # zaczyna się dopiero pod nagłówkiem — inaczej czytelnik zobaczyłby go dwa razy.
    body = "\n".join(wiersze[naglowek + 1 :]).strip()
    if not body:
        raise BladMaterialu(f"{plik.name}: pod nagłówkiem nie ma treści.")
    znaczniki = tuple(z.strip() for z in pola.get("znaczniki", "").split(",") if z.strip())
    return Material(
        rodzaj=tresc.sprawdz_rodzaj(rodzaj),
        slug=tresc.sprawdz_slug(nazwa.group("slug")),
        tytul=tytul[:200],
        tresc_md=body,
        pozycja=int(nazwa.group("numer")),
        zajawka=pola.get("zajawka", ""),
        seo_tytul=pola.get("seo_tytul", ""),
        seo_opis=pola.get("seo_opis", ""),
        znaczniki=znaczniki,
        autor=pola.get("autor", ""),
        opublikowano=_data(plik, "opublikowano", pola.get("opublikowano", "")),
        zmieniono=_data(plik, "zmieniono", pola.get("zmieniono", "")),
    )


# Korzeń repozytorium: ``backend/nexus/portal/materials.py`` → trzy poziomy w górę.
KORZEN = CODE_ROOT


def rozwin_katalog(podany: Path) -> Path:
    """Katalog względem bieżącego miejsca, a gdy tam go nie ma — względem korzenia repozytorium.

    Usługa pracuje w ``backend/``, a materiały leżą w ``dokumentacja/`` obok niego, więc ścieżka
    „taka, jak w dokumentacji” nie trafiałaby w cel przy uruchomieniu z katalogu usługi.
    """
    if podany.is_absolute() or podany.is_dir():
        return podany
    zapasowy = KORZEN / podany
    return zapasowy if zapasowy.is_dir() else podany


def wczytaj_katalog(katalog: Path, rodzaj: str) -> list[Material]:
    """Materiały z katalogu, w kolejności numerów w nazwach plików."""
    katalog = rozwin_katalog(katalog)
    if not katalog.is_dir():
        raise BladMaterialu(f"{katalog}: nie ma takiego katalogu.")
    pliki = sorted(p for p in katalog.glob("*.md") if p.name not in POMIJANE)
    if not pliki:
        raise BladMaterialu(f"{katalog}: brak plików „NN-adres.md”.")
    materialy = [_rozbierz(plik, rodzaj) for plik in pliki]
    # Dwa pliki o tym samym adresie (na przykład „01-start.md” i „02-start.md”) nie są błędem dla
    # repozytorium, ale byłyby nim w portalu: drugi dostałby od niego adres „start-2”,
    # inny niż nazwa pliku. Lepiej powiedzieć to teraz niż zostawić rozjazd w bazie.
    adresy = [material.slug for material in materialy]
    powtorzone = sorted({adres for adres in adresy if adresy.count(adres) > 1})
    if powtorzone:
        raise BladMaterialu(f"{katalog}: ten sam adres w kilku plikach: {', '.join(powtorzone)}.")
    return materialy


def _daty_z_naglowka(record: PortalContent, material: Material, opublikowana: bool) -> None:
    """Nadpisuje daty pozycji tymi z nagłówka materiału (gdy je podano).

    Data publikacji obowiązuje tylko pozycję opublikowaną; data zmiany, gdy jej brak, to data
    publikacji. Bez żadnej z dat zostaje to, co ustawiło repozytorium (chwila zapisu).
    """
    if opublikowana and material.opublikowano is not None:
        record.published_at = material.opublikowano
    zmieniono = material.zmieniono or material.opublikowano
    if zmieniono is not None:
        record.updated_at = zmieniono


async def zapisz(
    database: Database,
    materialy: list[Material],
    *,
    opublikuj: bool = False,
    autor: str = "",
    synchronizuj: bool = False,
) -> list[tuple[str, str]]:
    """Zapisuje materiały; zwraca pary ``(adres, „nowa”, „zmieniona” albo „usunięta”)``.

    Przy ``synchronizuj`` katalog jest jedynym źródłem prawdy dla swojego rodzaju: pozycje
    tego rodzaju, których nie ma wśród plików, zostają usunięte z bazy. Bez tej opcji
    wczytanie tylko dokłada i nadpisuje, a materiał wycofany z repozytorium zostaje
    w portalu — co przy poprawianiu treści łatwo przeoczyć.
    """
    status = "opublikowany" if opublikuj else "szkic"
    wynik: list[tuple[str, str]] = []
    async with database.session() as session:
        for material in materialy:
            seo = {
                klucz: wartosc
                for klucz, wartosc in (
                    ("meta_title", material.seo_tytul),
                    ("meta_description", material.seo_opis),
                )
                if wartosc
            }
            dane = DaneTresci(
                kind=material.rodzaj,
                slug=material.slug,
                title=material.tytul,
                excerpt=material.zajawka,
                body=material.tresc_md,
                # Podpis z pliku ma pierwszeństwo przed wspólnym ``--autor`` całego wczytania.
                author=material.autor or autor,
                tags=list(material.znaczniki),
                status=status,
                seo=seo,
                position=material.pozycja,
            )
            try:
                istniejaca = await repozytorium.pobierz(
                    session, material.rodzaj, material.slug, tylko_opublikowane=False
                )
            except BrakTresci:
                zapisana = await repozytorium.utworz(session, dane)
                _daty_z_naglowka(zapisana, material, opublikuj)
                wynik.append((f"{material.rodzaj}/{material.slug}", "nowa"))
            else:
                przed = (istniejaca.updated_at, istniejaca.published_at)
                await repozytorium.zmien(session, istniejaca, dane)
                # Zapis bez zmiany treści nie przesuwa daty zmiany (``repozytorium._uzupelnij``);
                # to, czy treść się zmieniła, widać przed nadpisaniem daty z nagłówka materiału.
                tresc_zmieniona = istniejaca.updated_at != przed[0]
                _daty_z_naglowka(istniejaca, material, opublikuj)
                zmiana = tresc_zmieniona or (istniejaca.updated_at, istniejaca.published_at) != przed
                wynik.append((f"{material.rodzaj}/{material.slug}", "zmieniona" if zmiana else "bez zmian"))
        if synchronizuj:
            wynik.extend(await _usun_spoza_katalogu(session, materialy))
    return wynik


async def _usun_spoza_katalogu(
    session: AsyncSession, materialy: list[Material]
) -> list[tuple[str, str]]:
    """Usuwa pozycje rodzaju, których nie ma wśród wczytanych plików."""
    rodzaje = {material.rodzaj for material in materialy}
    zachowane = {(material.rodzaj, material.slug) for material in materialy}
    usuniete: list[tuple[str, str]] = []
    for rodzaj in sorted(rodzaje):
        # Spis jest stronicowany, a rodzaj może mieć więcej pozycji niż jedna strona.
        # Zbieramy wszystkie przed usuwaniem: kasowanie w trakcie przewijania przesuwałoby
        # kolejne strony i część pozycji przepadłaby z pola widzenia.
        obce: list[tuple[str, str]] = []
        strona_nr = 1
        while True:
            strona = await repozytorium.lista(
                session,
                kind=rodzaj,
                tylko_opublikowane=False,
                strona=strona_nr,
                na_stronie=repozytorium.MAX_NA_STRONIE,
            )
            obce.extend(
                (str(pozycja["id"]), str(pozycja["slug"]))
                for pozycja in strona["items"]
                if (rodzaj, pozycja["slug"]) not in zachowane
            )
            if strona_nr >= int(strona["pages"]):
                break
            strona_nr += 1
        for identyfikator, slug in obce:
            await repozytorium.usun(session, uuid.UUID(identyfikator))
            usuniete.append((f"{rodzaj}/{slug}", "usunięta"))
    return usuniete

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
