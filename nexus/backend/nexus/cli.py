"""Polecenia administracyjne: ``python -m nexus.cli set-password``, ``doctor``,
``konto-testowe``, ``materialy-portalu``, ``eksport-tresci-portalu``, ``zmiana-dokumentow``
``schemat --indeksy``, ``poczta-testowa``, ``subskrypcje-osierocone``, ``oidc-klucze`` oraz ``lejek``
(widoki zestawień i konta testowe, ``nexus.lejek.polecenia``)."""

from __future__ import annotations

import argparse
import asyncio
import getpass
import json
import os
import sys
import uuid
from datetime import date
from pathlib import Path
from typing import Any

from nexus.api.auth import DEFAULT_USERNAME, set_admin_credentials
from nexus.config import get_settings
from nexus.db import Database
from nexus.doctor import run_checks
from nexus.lejek import polecenia as lejek_polecenia


async def _set_password(username: str, password: str, wyloguj_wszedzie: bool) -> None:
    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
        await set_admin_credentials(database, username, password, wyloguj_wszedzie=wyloguj_wszedzie)
    finally:
        await database.close()


async def _aktywuj_plan_konta_testowego(database: Database, konto: uuid.UUID, plan: str) -> None:
    """Zakłada aktywną subskrypcję planu bez Stripe: konto testowe ma usługę Nexus jak płacący klient.

    Subskrypcji z identyfikatorami Stripe nie nadpisuje — to płatność prawdziwego klienta.
    Bez ``okres_do`` nie powstają wiadomości o odnowieniu.
    """
    from nexus.platnosci.model import STATUS_AKTYWNA, Subskrypcja
    from nexus.platnosci.uslugi import zmien_rekord_subskrypcji

    def zmiana(rekord: Subskrypcja) -> bool:
        if rekord.stripe_subscription_id or rekord.stripe_customer_id:
            raise ValueError("Konto ma subskrypcję powiązaną ze Stripe – plan zmienia się przez płatność.")
        rekord.plan_kod = plan
        rekord.status = STATUS_AKTYWNA
        rekord.okres = ""
        rekord.okres_od = None
        rekord.okres_do = None
        rekord.anuluj_na_koniec = False
        return True

    await zmien_rekord_subskrypcji(database, str(konto), zmiana)


async def _konto_testowe(email: str, haslo: str, plan: str, kredyty_dodatkowe: int) -> str:
    """Zakłada konto klienta z kredytami i aktywną subskrypcją planu, z pominięciem płatności.

    Do wydania testerom i na własne konto właściciela: pełna przestrzeń i pełne możliwości,
    bez przechodzenia przez Stripe. Konto jest zwykłym kontem portalu – testerzy pracują
    dokładnie tak, jak będą pracować klienci, także w aplikacji Nexus One (usługa Nexus
    wymaga aktywnego planu płatnego).
    """
    from nexus.lejek import konta_testowe
    from nexus.platnosci import kredyty
    from nexus.platnosci.plany import pozycja_katalogu
    from nexus.portal.konta import BladKonta, utworz_konto, znajdz_konto

    pozycja = pozycja_katalogu(plan)
    if pozycja is None:
        raise ValueError(f"Nieznany plan „{plan}”.")
    plan = pozycja.kod
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.create_schema()
        async with database.session() as session:
            istniejace = await znajdz_konto(session, email.strip().lower())
            if istniejace is not None:
                user = istniejace
                utworzone = False
            else:
                try:
                    user = await utworz_konto(session, email=email, haslo=haslo, name="Konto testowe")
                except BladKonta as error:
                    raise ValueError(str(error)) from error
                utworzone = True
        await _aktywuj_plan_konta_testowego(database, user.id, plan)
        await kredyty.przydziel_z_planu(database, user.id, plan, "konto-testowe")
        # Konto testowe nie wchodzi do zestawień lejka (plan lejka S17).
        await konta_testowe.oznacz(database, user.id, konta_testowe.POWOD_POLECENIE)
        if kredyty_dodatkowe > 0:
            await kredyty.przydziel(database, user.id, kredyty_dodatkowe, "konto-testowe", "Przydział ręczny")
        saldo = (await kredyty.stan(database, user.id)).saldo
    finally:
        await database.close()
    stan_konta = "założone" if utworzone else "już istniało"
    return f"Konto {email} ({stan_konta}). Plan {plan}, saldo kredytów: {saldo}."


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


async def _zmiana_dokumentow(zapowiedz: Any, wyslij: bool) -> str:
    """Zapowiedź zmiany dokumentów: bez ``wyslij`` tylko liczba odbiorców i temat wiadomości."""
    from nexus.db import utcnow
    from nexus.portal import formaty_poczty, korespondencja, zmiana_dokumentow
    from nexus.portal.poczta_portalu import NadawcaDoDziennika, nadawca
    from nexus.portal.ustawienia import portal_settings

    zmiana_dokumentow.sprawdz(zapowiedz, utcnow().astimezone(formaty_poczty.STREFA).date())
    settings = get_settings()
    portal = portal_settings(settings)
    # Bez wysyłki SMTP kolejka odda wiadomości do dziennika — klienci niczego nie dostaną.
    uwaga = (
        "UWAGA: poczta nie wychodzi (NEXUS_PORTAL_MAIL_NADAWCA albo konto SMTP) — wiadomości trafią "
        "do dziennika, nie do klientów.\n"
        if isinstance(nadawca(settings, portal), NadawcaDoDziennika)
        else ""
    )
    zmienne = zmiana_dokumentow.zmienne(zapowiedz, portal.base_url)
    zmienne.update(email="klient@example.com", imie="")
    temat = korespondencja.zbuduj("zmiana-dokumentow", portal, **zmienne).temat
    database = Database(settings.database_url)
    try:
        await database.create_schema()
        if not wyslij:
            liczba = len(await zmiana_dokumentow.odbiorcy(database))
            konta = formaty_poczty.liczebnik(liczba, "konto", "konta", "kont")
            return f"{uwaga}Podgląd: wiadomość „{temat}” dla {konta}. Dodaj --wyslij, żeby ją zakolejkować."
        liczba, dodane = await zmiana_dokumentow.zakolejkuj(database, zapowiedz, portal.base_url)
    finally:
        await database.close()
    return (
        f"{uwaga}Wiadomość „{temat}” w kolejce: dodano {dodane}, odbiorców {liczba}, wcześniej "
        f"zakolejkowane {liczba - dodane}. Wysyła proces roboczy, paczkami."
    )


async def _subskrypcje_osierocone(usun: bool) -> str:
    """Rekordy subskrypcji bez konta i bez Stripe: podgląd (plan i stan), z ``usun`` — usunięcie."""
    from collections import Counter

    from nexus.usuwanie_konta import osierocone_subskrypcje, usun_osierocone_subskrypcje

    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
        rekordy = await osierocone_subskrypcje(database)
        podzial = Counter(f"{rekord.plan_kod or '—'}/{rekord.status}" for rekord in rekordy)
        opis = ", ".join(f"{klucz}: {liczba}" for klucz, liczba in sorted(podzial.items())) or "brak"
        if not usun:
            return (
                f"Podgląd: rekordów subskrypcji bez konta i bez Stripe: {len(rekordy)} ({opis}). "
                "Dodaj --usun, żeby je usunąć."
            )
        usuniete = await usun_osierocone_subskrypcje(database)
        zostalo = len(await osierocone_subskrypcje(database))
    finally:
        await database.close()
    return f"Usunięto rekordów subskrypcji bez konta i bez Stripe: {usuniete} ({opis}); zostało: {zostalo}."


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


def _klucze_oidc(dzialanie: str) -> str:
    """Stan, rotacja albo sprzątanie kluczy ES256 w katalogu konfiguracji etapu."""
    from nexus.oidc.klucze import magazyn

    klucze = magazyn(get_settings().oidc_klucze_dir)
    if dzialanie == "rotuj":
        return f"Nowy aktywny klucz: {klucze.rotuj()}. Poprzednie zostają w JWKS przez dobę."
    if dzialanie == "sprzataj":
        usuniete = klucze.sprzataj()
        return f"Usunięte klucze: {', '.join(usuniete)}." if usuniete else "Nie ma kluczy do usunięcia."
    aktywny = klucze.aktywny().kid
    opublikowane = ", ".join(klucz.kid for klucz in klucze.opublikowane())
    return f"Katalog: {klucze.katalog}\nAktywny: {aktywny}\nW JWKS: {opublikowane}"


def main(argv: list[str] | None = None) -> int:
    """Punkt wejścia poleceń administracyjnych."""
    parser = argparse.ArgumentParser(prog="nexus.cli", description="Administracja Danaco Nexus")
    commands = parser.add_subparsers(dest="command", required=True)
    set_password = commands.add_parser("set-password", help="Ustaw login i hasło administratora")
    set_password.add_argument("--username", default=DEFAULT_USERNAME)
    set_password.add_argument(
        "--wyloguj-wszedzie",
        action="store_true",
        help="Wyloguj wszystkie sesje i cofnij klucze urządzeń administratora",
    )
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
    konto = commands.add_parser(
        "konto-testowe", help="Załóż konto z kredytami bez przechodzenia przez płatność"
    )
    konto.add_argument("--email", required=True)
    konto.add_argument("--plan", default="pro", help="Kod planu z katalogu (domyślnie pro)")
    konto.add_argument(
        "--kredyty", type=int, default=0, help="Kredyty ponad przydział planu (domyślnie 0)"
    )
    lejek_polecenia.dodaj_parser(commands)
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
    dokumenty = commands.add_parser(
        "zmiana-dokumentow",
        help="Zapowiedz wszystkim kontom zmianę regulaminu albo polityki prywatności (min. 14 dni wcześniej)",
    )
    dokumenty.add_argument("--od", required=True, help="Data wejścia w życie, RRRR-MM-DD")
    dokumenty.add_argument(
        "--dokument",
        action="append",
        required=True,
        help="regulamin=WERSJA albo prywatnosc=WERSJA (można powtórzyć)",
    )
    dokumenty.add_argument(
        "--zmiana", action="append", required=True, help="Zdanie o zmianie (od 1 do 5 razy)"
    )
    dokumenty.add_argument(
        "--odsylacz", default="", help="Adres dokumentu (domyślnie strona pierwszego z nich)"
    )
    dokumenty.add_argument(
        "--wyslij",
        action="store_true",
        help="Dodaj wiadomości do kolejki (bez tego: podgląd liczby odbiorców)",
    )
    osierocone = commands.add_parser(
        "subskrypcje-osierocone",
        help="Rekordy subskrypcji bez konta portalu i bez Stripe (po skasowanych kontach): "
        "podgląd albo --usun",
    )
    osierocone.add_argument("--usun", action="store_true", help="Usuń rekordy (bez tego: podgląd)")
    klucze_oidc = commands.add_parser(
        "oidc-klucze", help="Klucze podpisu tokenów OIDC: pokaz (zakłada pierwszy), rotuj, sprzataj"
    )
    klucze_oidc.add_argument("dzialanie", choices=("pokaz", "rotuj", "sprzataj"))
    sekret_sync = commands.add_parser(
        "sync-sekret", help="Sekret współdzielony z serwerem Sync Nexus One: zaloz (brakujący), rotuj, pokaz"
    )
    sekret_sync.add_argument("dzialanie", choices=("zaloz", "rotuj", "pokaz"))
    arguments = parser.parse_args(argv)

    if arguments.command == "oidc-klucze":
        print(_klucze_oidc(arguments.dzialanie))

    if arguments.command == "sync-sekret":
        print(_sekret_sync(arguments.dzialanie))

    if arguments.command == "subskrypcje-osierocone":
        print(asyncio.run(_subskrypcje_osierocone(arguments.usun)))

    if arguments.command == "zmiana-dokumentow":
        from nexus.portal.zmiana_dokumentow import BladZapowiedzi, Zapowiedz

        try:
            zapowiedz = Zapowiedz(
                data_wejscia=date.fromisoformat(arguments.od),
                dokumenty=dict(pozycja.partition("=")[::2] for pozycja in arguments.dokument),
                zmiany=list(arguments.zmiana),
                odsylacz=arguments.odsylacz,
            )
            print(asyncio.run(_zmiana_dokumentow(zapowiedz, arguments.wyslij)))
        except (BladZapowiedzi, ValueError) as error:
            print(str(error), file=sys.stderr)
            return 1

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

    if arguments.command == "set-password":
        password = getpass.getpass("Nowe hasło (min. 12 znaków): ")
        if password != getpass.getpass("Powtórz hasło: "):
            print("Hasła nie są identyczne.", file=sys.stderr)
            return 1
        try:
            asyncio.run(_set_password(arguments.username.strip(), password, arguments.wyloguj_wszedzie))
        except ValueError as error:
            print(str(error), file=sys.stderr)
            return 1
        if arguments.wyloguj_wszedzie:
            print(f"Ustawiono hasło administratora „{arguments.username}”. Wszystkie sesje wylogowano.")
        else:
            print(f"Ustawiono hasło administratora „{arguments.username}”. Sesji nie wylogowano.")

    if arguments.command == "konto-testowe":
        haslo = getpass.getpass("Hasło konta (min. 12 znaków): ")
        if haslo != getpass.getpass("Powtórz hasło: "):
            print("Hasła nie są identyczne.", file=sys.stderr)
            return 1
        try:
            print(
                asyncio.run(
                    _konto_testowe(arguments.email, haslo, arguments.plan, max(arguments.kredyty, 0))
                )
            )
        except ValueError as error:
            print(str(error), file=sys.stderr)
            return 1

    if arguments.command == "lejek":
        kod, komunikat = lejek_polecenia.wykonaj(arguments)
        print(komunikat, file=sys.stderr if kod else sys.stdout)
        return kod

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
