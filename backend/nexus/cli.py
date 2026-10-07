"""Polecenia administracyjne: ``python -m nexus.cli doctor``, ``materialy-portalu``,
``eksport-tresci-portalu``, ``schemat --indeksy``, ``poczta-testowa``, ``sync-sekret``, ``home-klucz``,
``usun-dane-konta`` i ``tabele-kont`` (konta prowadzi Nexus Home)."""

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
    from nexus.portal import repozytorium

    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
        async with database.session() as session:
            return await repozytorium.eksport_dla_witryny(session)
    finally:
        await database.close()


async def _prerender_po_publikacji() -> str:
    """Odświeża prerender wszystkich stron z mapy witryny po wczytaniu opublikowanych materiałów.

    Dane skrypt czyta z działającej instancji (``NEXUS_PRERENDER_BAZA``, domyślnie 127.0.0.1:8930),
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
    from nexus.portal.materialy import BladMaterialu, wczytaj_katalog, zapisz

    try:
        materialy = wczytaj_katalog(katalog, rodzaj)
    except BladMaterialu as error:
        raise ValueError(str(error)) from error
    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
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

    from nexus.knowledge import KnowledgeBase
    from nexus.models.research import KnowledgeNote, KnowledgeSource
    from nexus.research import store

    settings = get_settings()
    database = Database(settings.database_url)
    baza = KnowledgeBase(
        settings.qdrant_url,
        settings.qdrant_collection,
        settings.embedding_model,
        settings.cache_dir / "fastembed",
    )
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

    Najpierw zwykłe uzgodnienie schematu (tabele i kolumny), bo indeks może dotyczyć kolumny,
    którą dopisuje dopiero ``create_schema``. Zwraca raport i to, czy wszystko się udało.
    """
    from nexus import indeksy

    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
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


async def _poczta_testowa(adres: str) -> str:
    """Wiadomość testowa nadawcą poczty systemowej — do sprawdzenia SPF, DKIM i DMARC u odbiorcy.

    Wychodzi tą samą drogą co korespondencja stała (konto systemowe, nagłówek From, Reply-To),
    ale bez szablonu i bez danych klientów. Wynik ocenia się w nagłówku Authentication-Results
    wiadomości odebranej w skrzynce zewnętrznej.
    """
    from html import escape

    from nexus.portal import formaty_poczty, poczta_portalu
    from nexus.portal.korespondencja import Wiadomosc
    from nexus.portal.ustawienia import portal_settings

    settings = get_settings()
    portal = portal_settings(settings)
    nadawca = poczta_portalu.nadawca(settings, portal)
    if isinstance(nadawca, poczta_portalu.NadawcaDoDziennika):
        raise ValueError(
            "Poczta systemowa nie wysyła (NEXUS_PORTAL_MAIL_NADAWCA albo konto SMTP) — wiadomość "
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


def _sekret_sync(dzialanie: str) -> str:
    """Zakłada albo rotuje sekret ``X-Nexus-One-Sekret`` (plik 0600); wartości nie wypisuje."""
    import secrets

    from nexus.nexus_one_sync import sekret

    ustawienia = get_settings()
    plik = ustawienia.sync_nexus_one_sekret_file
    istnieje = bool(sekret(ustawienia))
    if dzialanie == "pokaz" or (dzialanie == "zaloz" and istnieje):
        return f"Sekret {'jest' if istnieje else 'nie jest'} ustawiony: {plik}."
    plik.parent.mkdir(parents=True, exist_ok=True)
    tymczasowy = plik.with_name(plik.name + ".nowy")
    tymczasowy.unlink(missing_ok=True)
    with os.fdopen(os.open(tymczasowy, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as zapis:
        zapis.write(secrets.token_urlsafe(48) + "\n")
    tymczasowy.replace(plik)
    return (
        f"Zapisano nowy sekret: {plik} (prawa 0600). "
        "Kopię dla serwera Sync zapisuje deploy/nexus-one/sekret-sync.sh (kopiuj)."
    )


def _home_klucz(dzialanie: str, wejscie: str = "") -> str:
    """Klucz aplikacji Nexus Home w pliku 0600: ``pokaz`` (bez wartości) albo ``zapisz`` z wejścia.

    Wejściem może być całe wyjście ``nexus-home-cli klucz-aplikacji nexus`` — brany jest wiersz z kluczem.
    """
    from nexus.home.klient import klucz_aplikacji

    ustawienia = get_settings()
    plik = ustawienia.home_klucz_file
    if dzialanie == "pokaz":
        return f"Klucz aplikacji {'jest' if klucz_aplikacji(ustawienia) else 'nie jest'} zapisany: {plik}."
    klucz = next((wiersz.strip() for wiersz in wejscie.splitlines() if wiersz.strip().startswith("nxa_")), "")
    if not klucz:
        raise ValueError("Na wejściu nie ma klucza aplikacji (wiersz zaczynający się od nxa_).")
    plik.parent.mkdir(parents=True, exist_ok=True)
    tymczasowy = plik.with_name(plik.name + ".nowy")
    tymczasowy.unlink(missing_ok=True)
    with os.fdopen(os.open(tymczasowy, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as zapis:
        zapis.write(klucz + "\n")
    tymczasowy.replace(plik)
    return f"Zapisano klucz aplikacji Nexus Home: {plik} (prawa 0600)."


async def _usun_dane_konta(konto: uuid.UUID, wykonaj: bool) -> str:
    """Dane konta w Nexusie po usunięciu konta w Home; Home musi odpowiadać, że konta nie zna."""
    from nexus.home import klient
    from nexus.usuwanie_konta import usun_dane_konta

    settings = get_settings()
    odpowiedz = await klient.dostep_konta(settings, konto)
    if odpowiedz.get("powod") != "konto_nieznane":
        raise ValueError(f"Konto {konto} istnieje w Nexus Home — usuń je najpierw w Home.")
    if not wykonaj:
        return f"Podgląd: konta {konto} nie ma w Home. Dodaj --wykonaj, żeby usunąć jego dane w Nexusie."
    database = Database(settings.database_url)
    try:
        await database.create_schema()
        wynik = await usun_dane_konta(settings, database, konto)
    finally:
        await database.close()
    return f"Usunięto dane konta {konto}: {wynik}."


async def _tabele_kont(usun: bool) -> tuple[str, bool]:
    """Pozostałe tabele kont, OIDC i płatności: podgląd albo usunięcie (gdy każde konto jest w Home)."""
    from nexus.home import migracja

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
        default="docs/portal/tresci-startowe",
        help="Katalog z plikami „NN-adres.md” (domyślnie docs/portal/tresci-startowe)",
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
        "schemat", help="Uzgodnij schemat bazy poza startem usług (indeksy zadeklarowane w modelach)"
    )
    schemat.add_argument(
        "--indeksy",
        action="store_true",
        required=True,
        help="Załóż brakujące indeksy (PostgreSQL: CONCURRENTLY, bez blokady zapisu)",
    )
    schemat.add_argument("--podglad", action="store_true", help="Tylko wypisz brakujące i nieważne indeksy")
    poczta_testowa = commands.add_parser(
        "poczta-testowa",
        help="Wyślij wiadomość testową pocztą systemową (sprawdzenie SPF, DKIM i DMARC u odbiorcy)",
    )
    poczta_testowa.add_argument("--do", required=True, help="Adres odbiorcy (np. skrzynka zewnętrzna)")
    sekret_sync = commands.add_parser(
        "sync-sekret", help="Sekret współdzielony z serwerem Sync Nexus One: zaloz (brakujący), rotuj, pokaz"
    )
    sekret_sync.add_argument("dzialanie", choices=("zaloz", "rotuj", "pokaz"))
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

    if arguments.command == "sync-sekret":
        print(_sekret_sync(arguments.dzialanie))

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
        raport, udane = asyncio.run(_schemat_indeksy(arguments.podglad))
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
