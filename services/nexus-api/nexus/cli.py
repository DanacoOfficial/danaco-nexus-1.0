# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/cli.py
# Responsibility:   Implements cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Polecenia administracyjne: ``python -m nexus.cli doctor``, ``materialy-portalu``,
``eksport-tresci-portalu``, ``schemat`` (``--migruj``, ``--stan``, ``--sql``, ``--indeksy``),
``pobieranie --sumy``, ``alerts``, ``migracja-plikow``, ``porzadki``, ``kolejka``, ``baza-polaczenia``,
``poczta-testowa``,
``home-klucz``, ``usun-dane-konta``
i ``tabele-kont`` (konta prowadzi Nexus Home).

Żadne polecenie nie zmienia schematu bazy poza ``schemat --migruj`` — reszta wymaga, żeby
baza była już na rewizji, której oczekuje kod (``Database.wymagaj_aktualnego_schematu``)."""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import uuid
from pathlib import Path
from typing import Any

from nexus.config import get_settings
from nexus.db import Database
from nexus.doctor import run_checks


async def _eksport_tresci_portalu() -> dict[str, Any]:
    """Opublikowane treści portalu do budowy witryny (osobne repozytorium)."""
    from nexus.portal import repository as repozytorium

    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        async with database.session() as session:
            return await repozytorium.eksport_dla_witryny(session)
    finally:
        await database.close()


async def _prerender_po_publikacji() -> str:
    """Odświeża prerender wszystkich stron z mapy witryny po wczytaniu opublikowanych materiałów.

    Dane skrypt czyta z działającej instancji (``DANACO_NEXUS_1_PRERENDER_DATABASE``, domyślnie
    127.0.0.1:8930),
    a wynik zapisuje w katalogu danych, z którego serwer podaje go z pierwszeństwem.
    Brak środowiska albo błąd skryptu to ostrzeżenie: materiały są już w bazie i opublikowane.
    """
    from nexus.portal import prerender

    wynik = await prerender.uruchom(get_settings(), prerender.baza_dla_polecenia())
    stan = "OSTRZEŻENIE: prerender nie odświeżony" if not wynik.ok else "Prerender odświeżony"
    return f"{stan} ({wynik.komunikat})"


async def _materialy_portalu(
    katalog: Path, rodzaj: str, opublikuj: bool, autor: str, synchronizuj: bool
) -> str:
    """Wczytuje materiały z katalogu plików Markdown do treści portalu."""
    from nexus.portal.materials import BladMaterialu, wczytaj_katalog, zapisz

    try:
        materialy = wczytaj_katalog(katalog, rodzaj)
    except BladMaterialu as error:
        raise ValueError(str(error)) from error
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wynik = await zapisz(
            database, materialy, opublikuj=opublikuj, autor=autor, synchronizuj=synchronizuj
        )
    finally:
        await database.close()
    stan = "opublikowane" if opublikuj else "zapisane jako szkice"
    wiersze = [f"  {adres} — {co}" for adres, co in wynik]
    # Usunięcia liczą się osobno: zdanie „materiały opublikowane (7)” byłoby nieprawdziwe,
    # gdyby dwie z tych siedmiu pozycji zniknęły z portalu.
    zapisane = sum(1 for _, co in wynik if co != "usunięta")
    usuniete = len(wynik) - zapisane
    naglowek = f"Materiały {stan} ({zapisane})"
    if usuniete:
        naglowek += f", usunięte spoza katalogu ({usuniete})"
    return f"{naglowek}:\n" + "\n".join(wiersze)


async def _przeindeksuj_wiedze() -> str:
    """Indeksuje od nowa wszystkie źródła i notatki bazy wiedzy — z właścicielem kolekcji.

    Wyszukiwanie filtruje po koncie, a starsze wpisy w Qdrancie nie mają konta, więc bez
    ponownego indeksowania nie znajduje ich nic. Polecenie wystarczy puścić raz.
    """
    from sqlalchemy import select

    from nexus.knowledge import baza_wiedzy
    from nexus.models.research import KnowledgeNote, KnowledgeSource
    from nexus.research import store

    settings = get_settings()
    database = Database(settings.database_url)
    baza = baza_wiedzy(settings)
    wynik = {"źródła": 0, "notatki": 0, "błędy": 0}
    try:
        for model, klucz in ((KnowledgeSource, "źródła"), (KnowledgeNote, "notatki")):
            async with database.session() as session:
                identyfikatory = list((await session.scalars(select(model.id))).all())
            for identyfikator in identyfikatory:
                blad = await store.index_entry(database, baza, model, identyfikator)
                wynik["błędy" if blad else klucz] += 1
    finally:
        await database.close()
    return ", ".join(f"{nazwa}: {liczba}" for nazwa, liczba in wynik.items())


async def _schemat_indeksy(podglad: bool) -> tuple[str, bool]:
    """Brakujące indeksy schematu: podgląd albo założenie (poza startem usług).

    Wymaga schematu na ostatniej rewizji, bo indeks może dotyczyć kolumny dodanej dopiero przez
    migrację. Zwraca raport i to, czy wszystko się udało.
    """
    from nexus import indexes as indeksy

    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if podglad:
            braki = await indeksy.brakujace(database)
            niewazne = await indeksy.niewazne(database)
            wiersze = [f"  {indeks.name} ({indeks.table.name})" for indeks in braki]
            wiersze += [f"  nieważny: {nazwa}" for nazwa in niewazne]
            naglowek = f"Brakujące indeksy: {len(braki)}; nieważne: {len(niewazne)}."
            return "\n".join([naglowek, *wiersze]), not braki and not niewazne
        wynik = await indeksy.uzgodnij(database)
    finally:
        await database.close()
    if wynik.zajete:
        return "Indeksy uzgadnia już inny proces — spróbuj po jego zakończeniu.", False
    wiersze = [
        f"  {pozycja.nazwa} ({pozycja.tabela}): "
        + (f"założony w {pozycja.sekundy:.1f} s" if pozycja.stan == "zalozony" else f"BŁĄD — {pozycja.opis}")
        for pozycja in wynik.wyniki
    ]
    wiersze += [f"  nieważny w bazie: {nazwa}" for nazwa in wynik.niewazne]
    naglowek = f"Uzgodnione indeksy: {len(wynik.wyniki)}" if wynik.wyniki else "Brakujących indeksów nie ma."
    return "\n".join([naglowek, *wiersze]), wynik.udane


async def _schemat_migruj() -> str:
    """Krok wdrożenia: doprowadza schemat bazy do ostatniej rewizji kodu tej wersji."""
    from nexus import migrations as migracje

    database = Database(get_settings().database_url)
    try:
        wynik = await migracje.migruj(database)
    finally:
        await database.close()
    przed = wynik.przed or "brak schematu"
    if not wynik.zmieniono:
        return f"Schemat bazy jest już w rewizji {wynik.po}."
    return f"Schemat bazy: {przed} → {wynik.po}."


async def _schemat_stan() -> tuple[str, bool]:
    """Rewizja bazy i rewizja kodu, bez zmian; ``False``, gdy kod nie może pracować na tej bazie."""
    from nexus import migrations as migracje

    database = Database(get_settings().database_url)
    try:
        biezaca = await migracje.rewizja_bazy(database)
    finally:
        await database.close()
    docelowa = migracje.rewizja_docelowa()
    zgodna = migracje.kod_obsluzy_rewizje(biezaca, docelowa)
    opis = f"Rewizja bazy: {biezaca or 'brak schematu'}; rewizja kodu: {docelowa}."
    return (opis if zgodna else f"{opis} Wykonaj: {migracje.POLECENIE_MIGRACJI}"), zgodna


async def _alerts() -> tuple[str, bool]:
    """Ocena reguł alarmowych: tekst do dziennika jednostki i znacznik aktywnego alarmu."""
    from nexus import alerts

    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wyniki = await alerts.ocen(settings, database)
    finally:
        await database.close()
    return alerts.raport(wyniki)


async def _migracja_plikow(wykonaj: bool) -> tuple[str, bool]:
    """Pliki z dysku do kubełka S3 z weryfikacją SHA-256; bez ``wykonaj`` podgląd bez zapisu."""
    from nexus.migration_files import migruj_pliki

    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wynik = await migruj_pliki(settings, database, wykonaj)
    finally:
        await database.close()
    return wynik.raport(wykonaj), wynik.udana


async def _porzadki() -> str:
    """Jednorazowy przebieg porządków (to, co cyklicznie robi proces porządków)."""
    from nexus.process_cleanup import wykonaj_porzadki
    from nexus.storage import create_storage

    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wynik = await wykonaj_porzadki(settings, database, create_storage(settings))
    finally:
        await database.close()
    return "Porządki: " + ", ".join(f"{nazwa}: {liczba}" for nazwa, liczba in wynik.items()) + "."


async def _baza_polaczenia() -> tuple[str, bool]:
    """Suma połączeń wszystkich procesów z ustawień a ``max_connections`` działającej bazy PostgreSQL."""
    from sqlalchemy import text

    from nexus import pool_connections as pula_polaczen

    settings = get_settings()
    database = Database(settings.database_url)
    try:
        async with database.engine.connect() as polaczenie:
            limit = int(await polaczenie.scalar(text("SELECT current_setting('max_connections')::int")) or 0)
            otwarte = int(await polaczenie.scalar(text("SELECT count(*) FROM pg_stat_activity")) or 0)
    finally:
        await database.close()
    budzet = pula_polaczen.wylicz(settings, limit)
    return f"{budzet.raport()}\nOtwarte teraz: {otwarte}.", budzet.miesci_sie


async def _kolejka(ponow: uuid.UUID | None) -> tuple[str, bool]:
    """Stan kolejki przebiegów i kolejka zadań martwych; ``--ponow`` zwraca zadanie martwe do kolejki."""
    from nexus import queue_tasks as kolejka_zadan

    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if ponow is not None:
            if not await kolejka_zadan.ponow_martwe(database, ponow):
                return f"Przebieg {ponow} nie jest w kolejce zadań martwych.", False
            return f"Przebieg {ponow} wrócił do kolejki.", True
        migawka = await kolejka_zadan.migawka_kolejki(database)
        martwe = await kolejka_zadan.zadania_martwe(database)
    finally:
        await database.close()
    wiersze = [
        f"Gotowe do podjęcia: {migawka.glebokosc}, najstarsze czeka {migawka.najstarsze_s:.0f} s, "
        f"czekające na ponowienie: {migawka.opoznione}.",
        f"Według priorytetu: {migawka.wedlug_priorytetu or 'brak'}; "
        f"według puli: {migawka.wedlug_puli or 'brak'}.",
        f"Zadania martwe: {migawka.martwe} ({migawka.martwe_doba} z ostatniej doby).",
    ]
    wiersze += [
        f"  {run.id}  rozmowa {run.conversation_id}  próby {run.proby}  {run.martwe_at:%Y-%m-%d %H:%M}"
        for run in martwe
    ]
    return "\n".join(wiersze), True


def _pobieranie_sumy() -> str:
    """Publikacja instalatorów z katalogu danych: sumy SHA-256 do ``SUMY.json`` (nie liczy ich API)."""
    from nexus.api.modules import download as pobieranie

    katalog = get_settings().downloads_dir
    sumy = pobieranie.zapisz_sumy(katalog)
    wiersze = [f"  {nazwa}: {wpis['sha256']}" for nazwa, wpis in sumy.items()]
    return "\n".join([f"Opublikowane instalatory w {katalog}: {len(sumy)}.", *wiersze])


async def _poczta_testowa(adres: str) -> str:
    """Wiadomość testowa nadawcą poczty systemowej — do sprawdzenia SPF, DKIM i DMARC u odbiorcy.

    Wychodzi tą samą drogą co korespondencja stała (konto systemowe, nagłówek From, Reply-To),
    ale bez szablonu i bez danych klientów. Wynik ocenia się w nagłówku Authentication-Results
    wiadomości odebranej w skrzynce zewnętrznej.
    """
    from html import escape

    from nexus.portal import formats_mail as formaty_poczty
    from nexus.portal import mail_portal as poczta_portalu
    from nexus.portal.correspondence import Wiadomosc
    from nexus.portal.settings import portal_settings

    settings = get_settings()
    portal = portal_settings(settings)
    nadawca = poczta_portalu.nadawca(settings, portal)
    if isinstance(nadawca, poczta_portalu.NadawcaDoDziennika):
        raise ValueError(
            "Poczta systemowa nie wysyła (DANACO_NEXUS_1_PORTAL_MAIL_SENDER albo konto SMTP) — wiadomość "
            "trafiłaby wyłącznie do dziennika."
        )
    from nexus.db import utcnow

    kiedy = formaty_poczty.data_czas(utcnow())
    tekst = (
        f"Wiadomość testowa poczty systemowej Danaco Nexus ({kiedy}).\n\n"
        "Sprawdź w nagłówku Authentication-Results: spf=pass, dkim=pass, dmarc=pass.\n"
        "Na tę wiadomość nie trzeba odpowiadać.\n"
    )
    html = "".join(f"<p>{escape(akapit)}</p>" for akapit in tekst.strip().split("\n\n"))
    temat = f"Danaco Nexus — wiadomość testowa ({kiedy})"
    wiadomosc = Wiadomosc(kod="test-dostarczalnosci", temat=temat, tekst=tekst, html=html)
    await asyncio.to_thread(nadawca.wyslij, adres, wiadomosc)
    konto = poczta_portalu.konto_wysylki(settings, portal)
    return f"Wysłano wiadomość testową na {adres} z konta {konto}. Sprawdź nagłówek Authentication-Results."


def _home_klucz(dzialanie: str, wejscie: str = "") -> str:
    """Klucz aplikacji Nexus Home w pliku 0600: ``pokaz`` (bez wartości) albo ``zapisz`` z wejścia.

    Wejściem może być całe wyjście ``nexus-home-cli klucz-aplikacji nexus`` — brany jest wiersz z kluczem.
    """
    from nexus.home.client import klucz_aplikacji

    ustawienia = get_settings()
    plik = ustawienia.home_klucz_file
    if dzialanie == "pokaz":
        return f"Klucz aplikacji {'jest' if klucz_aplikacji(ustawienia) else 'nie jest'} zapisany: {plik}."
    klucz = next((wiersz.strip() for wiersz in wejscie.splitlines() if wiersz.strip().startswith("nxa_")), "")
    if not klucz:
        raise ValueError("Na wejściu nie ma klucza aplikacji (wiersz zaczynający się od nxa_).")
    if plik.is_file() and os.access(plik, os.W_OK) and not os.access(plik.parent, os.W_OK):
        # Katalog sekretów etapu należy do roota, a plik do konta usług: zapis w miejscu.
        with plik.open("w", encoding="utf-8") as zapis:
            zapis.write(klucz + "\n")
        return f"Zapisano klucz aplikacji Nexus Home: {plik} (prawa bez zmian)."
    plik.parent.mkdir(parents=True, exist_ok=True)
    tymczasowy = plik.with_name(plik.name + ".nowy")
    tymczasowy.unlink(missing_ok=True)
    with os.fdopen(os.open(tymczasowy, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as zapis:
        zapis.write(klucz + "\n")
    tymczasowy.replace(plik)
    return f"Zapisano klucz aplikacji Nexus Home: {plik} (prawa 0600)."


async def _usun_dane_konta(konto: uuid.UUID, wykonaj: bool) -> str:
    """Dane konta w Nexusie po usunięciu konta w Home; Home musi odpowiadać, że konta nie zna."""
    from nexus.deletion_accounts import usun_dane_konta
    from nexus.home import client as klient

    settings = get_settings()
    odpowiedz = await klient.dostep_konta(settings, konto)
    if odpowiedz.get("powod") != "konto_nieznane":
        raise ValueError(f"Konto {konto} istnieje w Nexus Home — usuń je najpierw w Home.")
    if not wykonaj:
        return f"Podgląd: konta {konto} nie ma w Home. Dodaj --wykonaj, żeby usunąć jego dane w Nexusie."
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wynik = await usun_dane_konta(settings, database, konto)
    finally:
        await database.close()
    return f"Usunięto dane konta {konto}: {wynik}."


async def _tabele_kont(usun: bool) -> tuple[str, bool]:
    """Pozostałe tabele kont, OIDC i płatności: podgląd albo usunięcie (gdy każde konto jest w Home)."""
    from nexus.home import migration as migracja

    settings = get_settings()
    database = Database(settings.database_url)
    try:
        stan = await migracja.stan(settings, database)
        opis = ", ".join(f"{tabela}: {liczba}" for tabela, liczba in stan.wiersze.items()) or "brak"
        raport = (
            f"Tabele do usunięcia: {opis}.\nKonta portalu sprawdzone w Home: {stan.sprawdzone}, "
            f"nieznane w Home: {len(stan.nieprzeniesione)}"
        )
        if stan.nieprzeniesione:
            lista = ", ".join(str(konto) for konto in stan.nieprzeniesione[:10])
            return f"{raport} ({lista}). Uruchom nexus-home-cli przenies-konta przed usunięciem.", False
        if not usun:
            return f"{raport}.\nDodaj --usun, żeby usunąć tabele (nieodwracalne).", True
        usuniete = await migracja.usun(database)
    finally:
        await database.close()
    return f"{raport}.\nUsunięte tabele: {', '.join(usuniete) or 'żadne'}.", True


def main(argv: list[str] | None = None) -> int:
    """Punkt wejścia poleceń administracyjnych."""
    parser = argparse.ArgumentParser(prog="nexus.cli", description="Administracja Danaco Nexus")
    commands = parser.add_subparsers(dest="command", required=True)
    doctor = commands.add_parser("doctor", help="Sprawdź bazę, usługi, narzędzia i Claude Code CLI")
    tryb_doctor = doctor.add_mutually_exclusive_group()
    tryb_doctor.add_argument(
        "--online",
        action="store_true",
        help="Wykonaj krótkie zapytanie testowe przez Claude Code CLI",
    )
    tryb_doctor.add_argument(
        "--cykliczny",
        action="store_true",
        help="Tylko kontrole lekkie, bez modelu i ciężkich programów (kontrola z timera); "
        "kod wyjścia 1 przy błędzie",
    )
    materialy = commands.add_parser(
        "materialy-portalu", help="Wczytaj materiały portalu z plików Markdown do bazy treści"
    )
    materialy.add_argument(
        "--katalog",
        default="docs/architecture/nexus/portal/content-starter",
        help="Katalog z plikami „NN-adres.md” (domyślnie docs/architecture/nexus/portal/content-starter)",
    )
    materialy.add_argument("--rodzaj", default="dokumentacja", help="blog | wiedza | dokumentacja | strona")
    materialy.add_argument("--autor", default="", help="Podpis pod pozycją (domyślnie bez podpisu)")
    materialy.add_argument(
        "--opublikuj",
        action="store_true",
        help="Zapisz od razu jako opublikowane (domyślnie: szkice do przejrzenia)",
    )
    materialy.add_argument(
        "--synchronizuj",
        action="store_true",
        help="Usuń z portalu pozycje tego rodzaju, których nie ma w katalogu",
    )
    materialy.add_argument(
        "--bez-prerenderu",
        action="store_true",
        help="Z --opublikuj: nie odświeżaj prerenderu stron (domyślnie odświeżany po wczytaniu)",
    )
    eksport = commands.add_parser(
        "eksport-tresci-portalu",
        help="Zapisz opublikowane treści portalu (JSON) do budowy witryny rodziny Nexus",
    )
    eksport.add_argument("--do", default="-", help="Plik wynikowy (domyślnie wyjście standardowe)")
    commands.add_parser(
        "przeindeksuj-wiedze", help="Zaindeksuj od nowa bazę wiedzy (źródła i notatki z właścicielem)"
    )
    schemat = commands.add_parser(
        "schemat",
        help="Schemat bazy poza startem usług: migracje (Alembic) i indeksy zadeklarowane w modelach",
    )
    tryb_schematu = schemat.add_mutually_exclusive_group(required=True)
    tryb_schematu.add_argument(
        "--migruj",
        action="store_true",
        help="Doprowadź schemat do ostatniej rewizji (krok wdrożenia, jedyne polecenie zmieniające schemat)",
    )
    tryb_schematu.add_argument(
        "--stan", action="store_true", help="Pokaż rewizję bazy i kodu; kod 1, gdy kod nie obsłuży bazy"
    )
    tryb_schematu.add_argument(
        "--sql", action="store_true", help="Wypisz SQL migracji od pustej bazy (bez łączenia się z bazą)"
    )
    tryb_schematu.add_argument(
        "--indeksy",
        action="store_true",
        help="Załóż brakujące indeksy (PostgreSQL: CONCURRENTLY, bez blokady zapisu)",
    )
    schemat.add_argument("--podglad", action="store_true", help="Z --indeksy: tylko wypisz brakujące indeksy")
    pobieranie_parser = commands.add_parser("pobieranie", help="Instalatory udostępniane pod /pobierz")
    pobieranie_parser.add_argument(
        "--sumy", action="store_true", required=True, help="Policz SHA-256 instalatorów i zapisz SUMY.json"
    )
    commands.add_parser(
        "alerts", help="Oceń reguły alarmowe (kolejka, błędy, usługi, limit konta); kod 1 przy alarmie"
    )
    commands.add_parser(
        "baza-polaczenia", help="Policz połączenia wszystkich procesów i porównaj z max_connections bazy"
    )
    commands.add_parser("porzadki", help="Jednorazowy przebieg porządków: stare zdarzenia, katalogi, pliki")
    kolejka = commands.add_parser("kolejka", help="Stan kolejki przebiegów i zadania martwe")
    kolejka.add_argument("--ponow", type=uuid.UUID, help="Zwróć zadanie martwe (identyfikator) do kolejki")
    migracja_plikow = commands.add_parser(
        "migracja-plikow",
        help="Przenieś pliki z dysku do magazynu S3 z weryfikacją SHA-256 (bez --wykonaj: podgląd)",
    )
    migracja_plikow.add_argument("--wykonaj", action="store_true", help="Skopiuj i zweryfikuj pliki")
    poczta_testowa = commands.add_parser(
        "poczta-testowa",
        help="Wyślij wiadomość testową pocztą systemową (sprawdzenie SPF, DKIM i DMARC u odbiorcy)",
    )
    poczta_testowa.add_argument("--do", required=True, help="Adres odbiorcy (np. skrzynka zewnętrzna)")
    home_klucz = commands.add_parser(
        "home-klucz", help="Klucz aplikacji Nexus Home (plik 0600): pokaz albo zapisz (z wejścia)"
    )
    home_klucz.add_argument("dzialanie", choices=("pokaz", "zapisz"))
    usun_dane = commands.add_parser(
        "usun-dane-konta", help="Usuń dane konta w Nexusie po usunięciu konta w Nexus Home"
    )
    usun_dane.add_argument("konto", type=uuid.UUID, help="Identyfikator konta (sub)")
    usun_dane.add_argument("--wykonaj", action="store_true", help="Usuń (bez tego: podgląd)")
    tabele = commands.add_parser(
        "tabele-kont", help="Tabele kont, OIDC i płatności po przejściu na Nexus Home: podgląd albo --usun"
    )
    tabele.add_argument("--usun", action="store_true", help="Usuń tabele (nieodwracalne)")
    arguments = parser.parse_args(argv)

    if arguments.command == "home-klucz":
        try:
            wejscie = sys.stdin.read() if arguments.dzialanie == "zapisz" else ""
            print(_home_klucz(arguments.dzialanie, wejscie))
        except ValueError as error:
            print(str(error), file=sys.stderr)
            return 1

    if arguments.command == "usun-dane-konta":
        try:
            print(asyncio.run(_usun_dane_konta(arguments.konto, arguments.wykonaj)))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1

    if arguments.command == "tabele-kont":
        try:
            raport, udane = asyncio.run(_tabele_kont(arguments.usun))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1
        print(raport)
        return 0 if udane else 1

    if arguments.command == "eksport-tresci-portalu":
        dane = asyncio.run(_eksport_tresci_portalu())
        tekst = json.dumps(dane, ensure_ascii=False, indent=2) + "\n"
        if arguments.do == "-":
            sys.stdout.write(tekst)
        else:
            Path(arguments.do).write_text(tekst, encoding="utf-8")
            liczba = sum(len(pozycje) for pozycje in dane["rodzaje"].values())
            print(f"Zapisano {liczba} opublikowanych pozycji do {arguments.do}.", file=sys.stderr)

    if arguments.command == "przeindeksuj-wiedze":
        print(asyncio.run(_przeindeksuj_wiedze()))

    if arguments.command == "schemat":
        try:
            if arguments.migruj:
                print(asyncio.run(_schemat_migruj()))
                return 0
            if arguments.sql:
                from nexus import migrations as migracje

                print(migracje.sql_migracji(get_settings().database_url))
                return 0
            raport, udane = (
                asyncio.run(_schemat_stan())
                if arguments.stan
                else asyncio.run(_schemat_indeksy(arguments.podglad))
            )
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1
        print(raport)
        return 0 if udane else 1

    if arguments.command == "pobieranie":
        print(_pobieranie_sumy())

    if arguments.command == "alerts":
        try:
            raport, alarm = asyncio.run(_alerts())
        except Exception as error:  # noqa: BLE001 - niedostępna baza też jest alarmem (kod 1)
            print(f"ALARM  nie udało się ocenić reguł: {str(error) or error.__class__.__name__}")
            return 1
        print(raport)
        return 1 if alarm else 0

    if arguments.command == "baza-polaczenia":
        try:
            raport, miesci_sie = asyncio.run(_baza_polaczenia())
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1
        print(raport)
        return 0 if miesci_sie else 1

    if arguments.command == "porzadki":
        try:
            print(asyncio.run(_porzadki()))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1

    if arguments.command == "kolejka":
        try:
            raport, udane = asyncio.run(_kolejka(arguments.ponow))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1
        print(raport)
        return 0 if udane else 1

    if arguments.command == "migracja-plikow":
        try:
            raport, udane = asyncio.run(_migracja_plikow(arguments.wykonaj))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1
        print(raport)
        return 0 if udane else 1

    if arguments.command == "poczta-testowa":
        try:
            print(asyncio.run(_poczta_testowa(arguments.do.strip())))
        except Exception as error:  # noqa: BLE001 - komunikat dla operatora zamiast śladu stosu
            print(str(error) or error.__class__.__name__, file=sys.stderr)
            return 1

    if arguments.command == "doctor":
        results = run_checks(get_settings(), online=arguments.online, cykliczny=arguments.cykliczny)
        width = max(len(check.name) for check in results)
        for check in results:
            etykieta = "BŁĄD" if not check.ok else "UWAGA" if check.ostrzezenie else "OK  "
            print(f"{etykieta}  {check.name.ljust(width)}  {check.detail}")
        failed = sum(not check.ok for check in results)
        uwagi = sum(check.ok and check.ostrzezenie for check in results)
        dopisek = f", {uwagi} z ostrzeżeniem" if uwagi else ""
        print(f"\nKontrole: {len(results) - failed} poprawnych{dopisek}, {failed} z błędem.")
        return 1 if failed else 0

    if arguments.command == "materialy-portalu":
        try:
            print(
                asyncio.run(
                    _materialy_portalu(
                        Path(arguments.katalog),
                        arguments.rodzaj,
                        arguments.opublikuj,
                        arguments.autor.strip(),
                        arguments.synchronizuj,
                    )
                )
            )
        except ValueError as error:
            print(str(error), file=sys.stderr)
            return 1
        if arguments.opublikuj and not arguments.bez_prerenderu:
            komunikat = asyncio.run(_prerender_po_publikacji())
            print(komunikat, file=sys.stderr if komunikat.startswith("OSTRZ") else sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
