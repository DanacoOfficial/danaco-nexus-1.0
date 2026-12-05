# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/cli.py
# Responsibility:   Implements cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Polecenia Nexus Home: ``schemat``, ``oidc-klucze``, ``klucz-aplikacji``, ``przenies-konta``,
``plany-platformy``, ``subskrypcje-brutto``, ``lejek``, ``platnosci``, ``usuwanie-sync``, ``poczta``,
``zmiana-dokumentow``, ``konto``, ``mfa-klucz``, ``kontrola``.

Wyjście podaje identyfikatory kluczy (``kid``), identyfikatory obiektów Stripe i liczby wierszy — nigdy
treści kluczy OIDC ani danych kont. Wyjątki: ``klucz-aplikacji`` drukuje nowy klucz aplikacji jeden raz,
a ``konto pokaz`` podaje dane wskazanego konta administratorowi.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import secrets
import sys
from collections.abc import Coroutine
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from nexus_accounts import admin as administracja_kont
from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts import backchannel_logout as wylogowanie_zaplecza
from nexus_accounts import starter_accounts as konta_startowe
from nexus_accounts import sync_deletion as sync_usuwanie
from nexus_accounts.account_migration import BladPrzeniesienia, opis_wyniku, przenies_konta
from nexus_accounts.mail import document_changes as zmiana_dokumentow
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka_poczty
from nexus_accounts.mail import smtp
from nexus_accounts.oidc.clients import APLIKACJE
from nexus_accounts.oidc.keys import RETENCJA, magazyn
from nexus_accounts.two_factor import secret as sekret
from nexus_home import account_directory, migrations
from nexus_home import account_tables_removal as usuniecie_tabel
from nexus_home import behavior_data as zachowanie_danych
from nexus_home import funnel as lejek
from nexus_home import plans_manual as plany_reczne
from nexus_home.access import PREFIKS_KLUCZA, skrot_klucza
from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.move_plans import opis_wyniku as opis_planow
from nexus_home.move_plans import przenies_plany
from nexus_home.payments import margin as marza
from nexus_home.payments.alarm_allocation import platnosci_bez_przydzialu
from nexus_home.payments.client import BladStripe
from nexus_home.payments.configuration import ustawienia_platnosci
from nexus_home.payments.events import ponow_zdarzenia, stan_dziennika
from nexus_home.payments.prices_stripe import cofnij_na_ceny_netto, przenies_na_ceny_brutto
from nexus_home.service_auth import client_from_settings

ZMIENNA_ZRODLA = "DANACO_NEXUS_1_HOME_SOURCE_DATABASE_URL"
ZMIENNA_BAZY_KONT = "DANACO_NEXUS_1_ACCOUNTS_DATABASE_URL"
#: Tyle płatności bez przydziału wypisuje kontrola; resztę podaje liczbą.
POKAZ_PRZYPADKOW = 5
WYSYLKA_WYLACZONA = (
    "Wysyłka wyłączona: brak DANACO_NEXUS_1_HOME_SYNC_URL albo pliku DANACO_NEXUS_1_HOME_SYNC_SECRET_FILE."
)


def _w_home[T](korutyna: Coroutine[Any, Any, T]) -> T:
    """Polecenie planów i płatności; katalog kont przez program kont przy
    ``DANACO_NEXUS_1_HOME_ACCOUNTS_URL``."""

    async def przebieg() -> T:
        settings = get_settings()
        klient = client_from_settings(settings.accounts_url, settings.internal_key_file)
        account_directory.connect(klient)
        try:
            return await korutyna
        finally:
            if klient is not None:
                account_directory.disconnect()
                await klient.close()

    return asyncio.run(przebieg())


def _klucze_oidc(dzialanie: str, zrodlo: Path | None) -> str:
    klucze = magazyn(get_settings().oidc_klucze_dir)
    if dzialanie == "przenies":
        if zrodlo is None or not zrodlo.is_dir():
            raise SystemExit("oidc-klucze przenies: wskaż katalog kluczy Nexusa (--z KATALOG).")
        przyjete = klucze.przyjmij(zrodlo)
        aktywny = klucze.aktywny().kid
        return f"Przeniesione klucze: {', '.join(przyjete) or 'brak nowych'}.\nAktywny: {aktywny}"
    if dzialanie == "rotuj":
        return f"Nowy aktywny klucz: {klucze.rotuj()}. Poprzednie zostają w JWKS przez {RETENCJA.days} dni."
    if dzialanie == "sprzataj":
        usuniete = klucze.sprzataj()
        return f"Usunięte klucze: {', '.join(usuniete)}." if usuniete else "Nie ma kluczy do usunięcia."
    aktywny = klucze.aktywny().kid
    opublikowane = ", ".join(klucz.kid for klucz in klucze.opublikowane())
    return f"Katalog: {klucze.katalog}\nAktywny: {aktywny}\nW JWKS: {opublikowane}"


def _klucz_aplikacji(aplikacja: str) -> str:
    klucz = PREFIKS_KLUCZA + secrets.token_urlsafe(32)
    return (
        f"Klucz aplikacji (dla jej serwera, nie zostanie pokazany ponownie):\n{klucz}\n"
        f'Wpis w DANACO_NEXUS_1_HOME_KEYS_APP:\n"{aplikacja}": "{skrot_klucza(klucz)}"'
    )


def _mfa_klucz(dzialanie: str) -> str:
    plik = get_settings().mfa_klucz_plik
    if dzialanie == "utworz":
        try:
            sekret.utworz_klucz(plik)
        except FileExistsError:
            return f"Klucz już istnieje: {plik} (nie nadpisano — zmiana klucza unieważniłaby sekrety kont)."
        return f"Utworzono klucz: {plik} (prawa 0600)."
    try:
        sekret.wczytaj_klucz(plik)
    except sekret.BrakKluczaMfa as blad:
        return f"Brak poprawnego klucza: {blad}"
    return f"Klucz jest poprawny: {plik}"


async def _schemat_migruj() -> str:
    """Krok wdrożenia (hak wydania): schemat bazy do ostatniej rewizji kodu tej wersji."""
    database = Database(get_settings().database_url)
    try:
        wynik = await migrations.migruj(database)
    finally:
        await database.close()
    if not wynik.zmieniono:
        return f"Schemat bazy Nexus Home jest już w rewizji {wynik.po}."
    return f"Schemat bazy Nexus Home: {wynik.przed or 'brak schematu'} → {wynik.po}."


async def _schemat_stan() -> tuple[str, bool]:
    """Rewizja bazy i kodu bez zmian; ``False``, gdy kod nie może pracować na tej bazie."""
    database = Database(get_settings().database_url)
    try:
        biezaca = await migrations.rewizja_bazy(database)
    finally:
        await database.close()
    docelowa = migrations.rewizja_docelowa()
    zgodna = migrations.kod_obsluzy_rewizje(biezaca, docelowa)
    opis = f"Rewizja bazy: {biezaca or 'brak schematu'}; rewizja kodu: {docelowa}."
    return (opis if zgodna else f"{opis} Wykonaj: {migrations.POLECENIE_MIGRACJI}"), zgodna


async def _tabele_kont(usun: bool, adres_kont: str, wykonaj: bool, mimo_roznic: bool) -> tuple[str, int]:
    """Usunięcie tabel kont z bazy Home po kontroli zgodności z bazą programu kont albo ich odtworzenie."""
    home = Database(get_settings().database_url)
    try:
        if not usun:
            if not wykonaj:
                return "Odtworzenie pustych tabel kont: ta sama komenda z --wykonaj.", 0
            odtworzone = await usuniecie_tabel.odtworz_tabele_kont(home)
            return ("Odtworzono puste tabele kont." if odtworzone else "Tabel kont nie usuwano."), 0
        if not adres_kont:
            return f"Podaj adres bazy programu kont: --baza-kont albo {ZMIENNA_BAZY_KONT}.", 2
        konta = Database(adres_kont)
        try:
            raport = await usuniecie_tabel.usun_tabele_kont(home, konta, wykonaj, mimo_roznic)
        except usuniecie_tabel.BladUsuniecia as blad:
            return str(blad), 1
        finally:
            await konta.close()
    finally:
        await home.close()
    return usuniecie_tabel.opis(raport), 0 if raport.zgodne or raport.wykonano or raport.juz_usuniete else 1


async def _przenies_konta(adres_zrodla: str, proba: bool) -> str:
    zrodlo, cel = Database(adres_zrodla), Database(get_settings().database_url)
    try:
        return opis_wyniku(await przenies_konta(zrodlo, cel, proba), proba)
    finally:
        await zrodlo.close()
        await cel.close()


async def _plany_platformy(wykonaj: bool) -> str:
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        return opis_planow(await przenies_plany(database, wykonaj), wykonaj)
    finally:
        await database.close()


async def _lejek(okres: str, liczba: int | None) -> str:
    """Zestawienie lejka (rejestracje, aktywacje, zakupy, rezygnacje) jako tekst; te same dane co panel."""
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        return "\n".join(lejek.opis_tekstowy(await lejek.zestawienie(database, okres, liczba)))
    finally:
        await database.close()


async def _subskrypcje_brutto(wykonaj: bool, cofnij: bool = False) -> int:
    """Ceny brutto planów w Stripe i przeniesienie subskrypcji z cen netto z ``automatic_tax``; ``cofnij``
    przywraca subskrypcje z dziennika na dawną cenę i ustawienie podatku."""
    database = Database(get_settings().database_url)
    try:
        if cofnij:
            return await cofnij_na_ceny_netto(database, ustawienia_platnosci(), wykonaj, print)
        return await przenies_na_ceny_brutto(database, ustawienia_platnosci(), wykonaj, print)
    except BladStripe as blad:
        print(f"subskrypcje-brutto: {blad}", file=sys.stderr)
        return 1
    finally:
        await database.close()


async def _platnosci(dzialanie: str) -> tuple[str, int]:
    """``ponow`` przetwarza zdarzenia Stripe z błędem i osierocone; ``kontrola`` zgłasza kodem 1
    zdarzenia wymagające uwagi i płatności bez przydziału kredytów starsze niż godzina."""
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "ponow":
            wynik = await ponow_zdarzenia(database)
            return f"Ponowione zdarzenia Stripe: {wynik['przetworzone']}, z błędem: {wynik['bledy']}.", 0
        dziennik = await stan_dziennika(database)
        braki = await platnosci_bez_przydzialu(database)
    finally:
        await database.close()
    wiersze = [
        f"Zdarzenia Stripe: z błędem {dziennik['blad']}, porzucone {dziennik['porzucone']}, "
        f"osierocone {dziennik['osierocone']}.",
        f"Płatności bez przydziału kredytów: {len(braki)}.",
    ]
    wiersze += [
        f"  {brak.rodzaj} {brak.obiekt} (zdarzenie {brak.zdarzenie}, {brak.minut} min)"
        for brak in braki[:POKAZ_PRZYPADKOW]
    ]
    if len(braki) > POKAZ_PRZYPADKOW:
        wiersze.append(f"  i {len(braki) - POKAZ_PRZYPADKOW} innych — sprawdź platnosci_zdarzenia.")
    return "\n".join(wiersze), 1 if braki or any(dziennik.values()) else 0


async def _usuwanie_sync(dzialanie: str) -> tuple[str, int]:
    """``ponow`` wysyła od razu wszystkie oczekujące usunięcia danych Sync (także te w przerwie);
    ``kontrola`` zgłasza kodem 1 wpisy zaległe dłużej niż ``ALARM_PO`` i po ``MAKS_PROB`` próbach."""
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "ponow":
            if not sync_usuwanie.wlaczone(settings):
                return WYSYLKA_WYLACZONA, 1
            wynik = await sync_usuwanie.ponow_oczekujace(settings, database, wszystkie=True)
            opis = f"Wysłane usunięcia danych Sync: {wynik['wykonane']}, z błędem: {wynik['bledy']}."
            return opis, 1 if wynik["bledy"] else 0
        stan = await sync_usuwanie.stan_kolejki(database)
    finally:
        await database.close()
    wiersze = [
        f"Usunięcia danych Sync: oczekujące {stan['oczekujace']}, "
        f"zaległe (ponad {sync_usuwanie.ALARM_PO_H} h) {stan['zalegle']}, "
        f"po {sync_usuwanie.MAKS_PROB} próbach {stan['po_limicie']}, wykonane {stan['wykonane']}.",
    ]
    if sync_usuwanie.wlaczone(settings):
        wiersze.append(f"Serwer Sync: {await sync_usuwanie.sprawdz_serwer(settings)}")
    else:
        wiersze.append(WYSYLKA_WYLACZONA)
    return "\n".join(wiersze), 1 if stan["zalegle"] or stan["po_limicie"] else 0


async def _poczta(dzialanie: str) -> tuple[str, int]:
    """``ponow`` wysyła od razu wszystkie oczekujące wiadomości systemowe (także te w przerwie);
    ``kontrola`` sprawdza plik konta i logowanie SMTP oraz zgłasza kodem 1 zaległe i nieudane wiadomości."""
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "ponow":
            wynik = await kolejka_poczty.wyslij_oczekujace(settings, database, wszystkie=True)
            opis = f"Wiadomości systemowe: {wynik or 'brak oczekujących'}."
            udane = {kolejka_poczty.STAN_WYSLANA, kolejka_poczty.STAN_PRZETERMINOWANA}
            return opis, 1 if set(wynik) - udane else 0
        stan = await kolejka_poczty.stan_kolejki(database)
    finally:
        await database.close()
    wiersze = [
        f"Wiadomości systemowe: oczekujące {stan['oczekujace']}, zaległe (ponad godzinę) {stan['zalegle']}; "
        f"z ostatniej doby: wysłane {stan['wyslane']}, nieudane {stan['bledy']}, "
        f"przeterminowane {stan['przeterminowane']}."
    ]
    kod = 1 if stan["zalegle"] or stan["bledy"] else 0
    try:
        konto = smtp.wczytaj_konto(settings.poczta_plik)
        await asyncio.to_thread(smtp.sprawdz_logowanie, konto, settings.poczta_czas_polaczenia_s)
    except smtp.BladPoczty as blad:
        wiersze.append(f"Konto SMTP ({settings.poczta_plik}): {blad}.")
        return "\n".join(wiersze), 1
    wiersze.append(
        f"Konto SMTP {konto.login} na {konto.host}:{konto.port} ({konto.bezpieczenstwo}): logowanie działa."
    )
    return "\n".join(wiersze), kod


async def _wylogowania_zaplecza(dzialanie: str) -> tuple[str, int]:
    """``ponow`` wysyła od razu wszystkie oczekujące wywołania wylogowania zaplecza (także te w przerwie);
    ``kontrola`` zgłasza kodem 1 wpisy zaległe ponad ważność tokenu oraz porzucone i odrzucone z doby."""
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "ponow":
            if not settings.oidc_wylogowanie_zaplecza:
                return "Wysyłka wyłączona: brak DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND.", 1
            wynik = await wylogowanie_zaplecza.wyslij_oczekujace(settings, database, wszystkie=True)
            opis = ", ".join(f"{nazwa} {liczba}" for nazwa, liczba in wynik.items() if liczba)
            return f"Wylogowania zaplecza: {opis or 'brak oczekujących'}.", 1 if wynik.get("porzucone") else 0
        stan = await wylogowanie_zaplecza.stan_kolejki(database)
    finally:
        await database.close()
    wiersz = (
        f"Wylogowania zaplecza: oczekujące {stan['oczekujace']}, zaległe {stan['zalegle']}; "
        f"z ostatniej doby: porzucone {stan['porzucone']}, odrzucone {stan['odrzucone']}."
    )
    if not settings.oidc_wylogowanie_zaplecza:
        wiersz += " Adresy klientów (DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND) nie są ustawione."
    return wiersz, 1 if stan["zalegle"] or stan["porzucone"] or stan["odrzucone"] else 0


async def _zdarzenia_aplikacji(dzialanie: str) -> tuple[str, int]:
    """``ponow`` wysyła od razu wszystkie oczekujące zdarzenia konta do aplikacji (także te w przerwie);
    ``kontrola`` zgłasza kodem 1 zdarzenia zaległe ponad dwie doby i te po limicie prób."""
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "ponow":
            wynik = await zdarzenia_aplikacji.ponow_oczekujace(settings, database, wszystkie=True)
            return f"Zdarzenia do aplikacji: {wynik}.", 1 if wynik["bledy"] or wynik["odrzucone"] else 0
        stan = await zdarzenia_aplikacji.stan_kolejki(database)
    finally:
        await database.close()
    dostepne = zdarzenia_aplikacji.cele_dostepne(settings)
    brak = [cel for cel, wlaczony in dostepne.items() if not wlaczony]
    wiersz = (
        f"Zdarzenia do aplikacji: oczekujące {stan['oczekujace']}, zaległe (ponad "
        f"{int(zdarzenia_aplikacji.ALARM_PO.total_seconds() // 3600)} h) {stan['zalegle']}, "
        f"po {zdarzenia_aplikacji.MAKS_PROB} próbach {stan['po_limicie']}, "
        f"wstrzymane do zdjęcia blokady prawnej skrzynki {stan['wstrzymane']}, "
        f"odrzucone na stałe {stan['odrzucone']}, wykonane {stan['wykonane']}."
    )
    if brak:
        wiersz += f" Bez adresu lub sekretu: {', '.join(brak)}."
    zle = stan["zalegle"] or stan["po_limicie"] or stan["odrzucone"]
    return wiersz, 1 if zle else 0


async def _zachowanie_danych(dzialanie: str) -> tuple[str, int]:
    """``wykonaj`` robi przegląd końca zachowania danych teraz (jak pętla usługi);
    ``kontrola`` zgłasza kodem 1 konta po terminie, którym nie zgłoszono usunięcia danych."""
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "wykonaj":
            wynik = await zachowanie_danych.przejrzyj(settings, database)
            odnowione = await plany_reczne.odnow_przydzialy(database)
            return (
                f"Zachowanie danych: {wynik}; przydziały planów ręcznych sprawdzone dla kont: {odnowione}.",
                0,
            )
        stan = await zachowanie_danych.stan(database, settings)
    finally:
        await database.close()
    wiersz = (
        f"Zachowanie danych ({settings.zachowanie_danych_dni} dni po braku opłaty): "
        f"w okresie {stan['zachowane']}, po terminie bez zgłoszenia {stan['zalegle']}, "
        f"usunięcie zgłoszone {stan['zgloszone']}."
    )
    return wiersz, 1 if stan["zalegle"] else 0


async def _konta_startowe(plik: str) -> tuple[str, int]:
    """Zakłada konta z listy etapu (adres i plan); hasła początkowe trafiają wyłącznie do plików 0600."""
    settings = get_settings()
    sciezka = Path(plik) if plik else settings.konta_startowe_plik
    try:
        pozycje = konta_startowe.wczytaj(sciezka, settings)
    except konta_startowe.BladPlikuKont as blad:
        return str(blad), 1
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        wiersze, bledy = await konta_startowe.zaloz_wszystkie(database, settings, pozycje)
    finally:
        await database.close()
    return "\n".join(wiersze), 1 if bledy else 0


async def _zmiana_dokumentow(zapowiedz: zmiana_dokumentow.Zapowiedz, wyslij: bool) -> str:
    """Bez ``wyslij`` tylko temat i liczba odbiorców; z ``wyslij`` zapowiedź trafia do kolejki poczty."""
    zmiana_dokumentow.sprawdz(zapowiedz, zmiana_dokumentow.dzis())
    settings = get_settings()
    uwaga = (
        ""
        if settings.poczta_plik.is_file()
        else f"UWAGA: brak pliku konta SMTP ({settings.poczta_plik}) — wiadomości poczekają w kolejce.\n"
    )
    zmienne = zmiana_dokumentow.zmienne(zapowiedz, settings)
    temat = wiadomosci.zbuduj(
        zmiana_dokumentow.KOD, settings, {**zmienne, "email": "klient@example.com", "imie": ""}
    ).temat
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if not wyslij:
            liczba = len(await zmiana_dokumentow.odbiorcy(database))
            return f"{uwaga}Podgląd: wiadomość „{temat}” dla kont: {liczba}. Zakolejkuje ją --wyslij."
        liczba, dodane = await zmiana_dokumentow.zakolejkuj(database, zapowiedz, settings)
    finally:
        await database.close()
    return (
        f"{uwaga}Wiadomość „{temat}” w kolejce: dodano {dodane}, odbiorców {liczba}, "
        f"wcześniej zakolejkowane {liczba - dodane}."
    )


async def _konto(dzialanie: str, email: str, powod: str, cofnij: bool, plan: str = "bez_limitu") -> str:
    """Czynności administratora na koncie klienta (``administracja_kont``)."""
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if dzialanie == "pokaz":
            return await administracja_kont.pokaz(database, email)
        if dzialanie == "blokuj":
            return await administracja_kont.blokuj(database, email, powod)
        if dzialanie == "odblokuj":
            return await administracja_kont.odblokuj(database, email, powod)
        if dzialanie == "mfa-wylacz":
            return await administracja_kont.wylacz_drugi_skladnik(database, email, powod)
        return await plany_reczne.nadaj_plan(database, email, cofnij=cofnij, plan=plan)
    finally:
        await database.close()


async def _kontrola() -> int:
    """Trzy kontrole cykliczne Home po kolei; kod 1, gdy którakolwiek zgłasza problem."""
    wyniki: list[int] = []
    for nazwa, kontrola in (
        ("platnosci", _platnosci),
        ("usuwanie-sync", _usuwanie_sync),
        ("poczta", _poczta),
        ("wylogowania-zaplecza", _wylogowania_zaplecza),
        ("zdarzenia-aplikacji", _zdarzenia_aplikacji),
        ("zachowanie-danych", _zachowanie_danych),
    ):
        opis, kod = await kontrola("kontrola")
        print(f"[{nazwa}] {'wymaga uwagi' if kod else 'w porządku'}\n{opis}\n")
        wyniki.append(kod)
    return 1 if any(wyniki) else 0


async def _marza(tygodnie: int, ustaw: list[str], usun: list[str], wyslij: bool) -> tuple[str, int]:
    """Raport marży planów; ``ustaw``/``usun`` zmieniają parametry, ``wyslij`` wysyła go właścicielowi."""
    zmiany: dict[str, Decimal | None] = {nazwa: None for nazwa in usun}
    for pozycja in ustaw:
        nazwa, _, surowa = pozycja.partition("=")
        zmiany[nazwa.strip()] = marza.wartosc_parametru(nazwa.strip(), surowa)
    for nazwa in usun:
        marza.wartosc_parametru(nazwa, "0")
    settings = get_settings()
    database = Database(settings.database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
        if zmiany:
            await marza.ustaw_parametry(database, zmiany)
        wiersze = await marza.zestawienie(database, tygodnie)
        wynik = marza.raport(wiersze, await marza.parametry(database), tygodnie)
    finally:
        await database.close()
    if not wyslij:
        return wynik.tekst, 0
    if not settings.raport_marzy_do:
        return "Raport marży: odbiorca wyłączony (pusta DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO).", 1
    try:
        konto = smtp.wczytaj_konto(settings.poczta_plik)
        tresc = wiadomosci.Wiadomosc("raport-marzy", wynik.temat, wynik.tekst, wynik.html)
        od = wiadomosci.nadawca(settings, konto.adres)
        email = wiadomosci.wiadomosc_email(tresc, settings.raport_marzy_do, od, "")
        await asyncio.to_thread(smtp.wyslij, konto, email, settings.poczta_czas_polaczenia_s)
    except smtp.BladPoczty as blad:
        return f"Raport marży nie wyszedł: {blad}.", 1
    return f"Raport marży „{wynik.temat}” wysłany na {settings.raport_marzy_do}.", 0


def _main(argv: list[str] | None) -> int:
    parser = argparse.ArgumentParser(prog="nexus-home-cli", description="Administracja Nexus Home")
    polecenia = parser.add_subparsers(dest="command", required=True)
    schemat = polecenia.add_parser("schemat", help="Schemat bazy: migracje Alembic poza startem usługi")
    tryb_schematu = schemat.add_mutually_exclusive_group(required=True)
    tryb_schematu.add_argument(
        "--migruj", action="store_true", help="Doprowadź schemat do ostatniej rewizji (hak wydania)"
    )
    tryb_schematu.add_argument(
        "--stan", action="store_true", help="Rewizja bazy i kodu; kod 1, gdy kod nie obsłuży bazy"
    )
    tryb_schematu.add_argument(
        "--sql", action="store_true", help="SQL migracji od pustej bazy (bez łączenia się z bazą)"
    )
    tryb_schematu.add_argument(
        "--usun-tabele-kont",
        action="store_true",
        help="Porównaj tabele kont z bazą programu kont; z --wykonaj usuń je z bazy Home (po przełączeniu)",
    )
    tryb_schematu.add_argument(
        "--odtworz-tabele-kont", action="store_true", help="Cofnij usunięcie: puste tabele kont (z --wykonaj)"
    )
    schemat.add_argument(
        "--baza-kont", default="", help=f"Adres bazy programu kont (domyślnie {ZMIENNA_BAZY_KONT})"
    )
    schemat.add_argument(
        "--wykonaj", action="store_true", help="Wykonaj zmianę tabel kont (bez tego: tylko raport)"
    )
    schemat.add_argument(
        "--mimo-roznic", action="store_true", help="Usuń tabele kont mimo różnic liczby wierszy"
    )
    klucze = polecenia.add_parser(
        "oidc-klucze",
        help="Klucze podpisu OIDC: pokaz (zakłada pierwszy), rotuj, sprzataj, przenies (z katalogu Nexusa)",
    )
    klucze.add_argument("dzialanie", choices=("pokaz", "rotuj", "sprzataj", "przenies"))
    klucze.add_argument("--z", dest="zrodlo", type=Path, help="Katalog kluczy Nexusa (dla przenies)")
    klucz = polecenia.add_parser(
        "klucz-aplikacji",
        help="Wygeneruj klucz serwera aplikacji do pytania o dostęp kont; skrót idzie do konfiguracji",
    )
    klucz.add_argument("aplikacja", choices=APLIKACJE)
    konta = polecenia.add_parser(
        "przenies-konta", help=f"Przenieś konta z bazy Nexusa (adres w --z albo {ZMIENNA_ZRODLA})"
    )
    konta.add_argument("--z", dest="zrodlo", default="", help="Adres SQLAlchemy bazy Nexusa")
    konta.add_argument("--proba", action="store_true", help="Policz i wycofaj zapis")
    plany = polecenia.add_parser(
        "plany-platformy",
        help="Przejście na plany z 07.10.2026: dawne plany kont testowych, konta próbne, grupy; "
        "bez --wykonaj tylko pokazuje zmiany",
    )
    plany.add_argument("--wykonaj", action="store_true", help="Zapisz zmiany (bez tego: tryb próbny)")
    lejek_polecenie = polecenia.add_parser(
        "lejek",
        help="Zestawienie lejka: rejestracje, aktywacje, zakupy planów, rezygnacje i przejścia między "
        "planami w okresach (te same dane co panel /administration)",
    )
    lejek_polecenie.add_argument(
        "--okres", choices=tuple(lejek.OKRESY_ZESTAWIENIA), default="tydzien", help="Długość okresu"
    )
    lejek_polecenie.add_argument("--liczba", type=int, default=None, help="Ile ostatnich okresów")
    brutto = polecenia.add_parser(
        "subskrypcje-brutto",
        help="Zakłada brakujące ceny brutto planów w Stripe i przenosi subskrypcje z cen netto z Stripe Tax "
        "na ceny brutto bez Stripe Tax (ten sam okres, bez proporcji); bez --wykonaj tylko pokazuje zmiany",
    )
    brutto.add_argument(
        "--wykonaj", action="store_true", help="Wykonaj zmiany w Stripe (bez tego: tryb próbny)"
    )
    brutto.add_argument(
        "--cofnij",
        action="store_true",
        help="Powrót: przywróć subskrypcje z dziennika na dawną cenę i ustawienie podatku "
        "(zmiany z --cofnij --wykonaj)",
    )
    platnosci = polecenia.add_parser(
        "platnosci",
        help="Zdarzenia Stripe: ponow (z błędem i osierocone), kontrola (kod 1, gdy coś wymaga uwagi)",
    )
    platnosci.add_argument("dzialanie", choices=("ponow", "kontrola"))
    usuwanie = polecenia.add_parser(
        "usuwanie-sync",
        help="Usunięcia danych kont w serwerze Sync: ponow (wszystkie oczekujące teraz), "
        "kontrola (kod 1 przy zaległych)",
    )
    usuwanie.add_argument("dzialanie", choices=("ponow", "kontrola"))
    poczta = polecenia.add_parser(
        "poczta",
        help="Wiadomości systemowe kont: ponow (wszystkie oczekujące teraz), "
        "kontrola (konto SMTP i kolejka; kod 1, gdy coś wymaga uwagi)",
    )
    poczta.add_argument("dzialanie", choices=("ponow", "kontrola"))
    wylogowania = polecenia.add_parser(
        "wylogowania-zaplecza",
        help="Wylogowanie jednokrotne klientów OIDC: ponow (wszystkie oczekujące teraz), "
        "kontrola (kolejka; kod 1 przy zaległych albo porzuconych)",
    )
    wylogowania.add_argument("dzialanie", choices=("ponow", "kontrola"))
    zdarzenia = polecenia.add_parser(
        "zdarzenia-aplikacji",
        help="Zdarzenia konta do Nexusa, Sync i Mail (usunięcie konta, dane ponad plan): ponow (wszystkie "
        "oczekujące teraz), kontrola (kolejka; kod 1 przy zaległych)",
    )
    zdarzenia.add_argument("dzialanie", choices=("ponow", "kontrola"))
    zachowanie = polecenia.add_parser(
        "zachowanie-danych",
        help="Brak opłaty: wykonaj (przegląd końca okresu zachowania danych teraz), "
        "kontrola (kod 1 przy kontach po terminie bez zgłoszenia)",
    )
    zachowanie.add_argument("dzialanie", choices=("wykonaj", "kontrola"))
    dokumenty = polecenia.add_parser(
        "zmiana-dokumentow",
        help="Poinformuj wszystkie konta o nowej wersji regulaminu albo polityki prywatności "
        "(wersja obowiązuje od publikacji; wiadomość jest informacyjna)",
    )
    dokumenty.add_argument(
        "--od", required=True, help="Dzień obowiązywania nowej wersji (nie późniejszy niż dziś), RRRR-MM-DD"
    )
    dokumenty.add_argument(
        "--dokument", action="append", required=True, help="regulamin=WERSJA albo prywatnosc=WERSJA"
    )
    dokumenty.add_argument("--zmiana", action="append", required=True, help="Zdanie o zmianie (1-5 razy)")
    dokumenty.add_argument("--odsylacz", default="", help="Adres dokumentu (domyślnie strona pierwszego)")
    dokumenty.add_argument("--wyslij", action="store_true", help="Zakolejkuj (bez tego: podgląd)")
    startowe = polecenia.add_parser(
        "konta-startowe",
        help="Zakłada konta z listy etapu (adres, plan) przez ścieżkę rejestracji; idempotentne. "
        "Hasła początkowe zapisuje wyłącznie do plików 0600 w katalogu sekretów",
    )
    startowe.add_argument("--plik", default="", help="Lista kont (domyślnie plik konfiguracji etapu)")
    konto = polecenia.add_parser(
        "konto",
        help="Konto klienta: pokaz (stan), blokuj i odblokuj (kończą sesje i logowania aplikacji), "
        "plan (nadaje plan ręczny: --plan bez_limitu albo pro_goscinny; --cofnij przywraca bezpłatny), "
        "mfa-wylacz (zdejmuje drugi składnik klientowi, który stracił telefon i kody zapasowe)",
    )
    konto.add_argument("dzialanie", choices=("pokaz", "blokuj", "odblokuj", "plan", "mfa-wylacz"))
    konto.add_argument("email", help="Adres e-mail konta")
    konto.add_argument("--powod", default="", help="Powód blokady albo odblokowania (zapisany w dzienniku)")
    konto.add_argument("--cofnij", action="store_true", help="Dla plan: przywróć plan bezpłatny")
    konto.add_argument(
        "--plan", default="bez_limitu", help="Dla plan: bez_limitu (domyślnie) albo pro_goscinny"
    )
    mfa_klucz = polecenia.add_parser(
        "mfa-klucz",
        help="Klucz szyfrujący sekrety aplikacji uwierzytelniających: utworz (plik 0600; istniejącego nie "
        "nadpisuje) albo pokaz (czy plik istnieje, bez treści)",
    )
    mfa_klucz.add_argument("dzialanie", choices=("utworz", "pokaz"))
    polecenia.add_parser(
        "kontrola",
        help="Kontrole cykliczne: platnosci, usuwanie-sync, poczta, wylogowania-zaplecza, "
        "zdarzenia-aplikacji i zachowanie-danych po kolei; kod 1 przy problemie",
    )
    raport_marzy = polecenia.add_parser(
        "marza", help="Tygodniowy raport marży planów: tabela na ekran albo e-mailem (--wyslij)"
    )
    raport_marzy.add_argument("--tygodnie", type=int, default=marza.TYGODNIE, help="Ile ostatnich tygodni")
    raport_marzy.add_argument("--ustaw", action="append", default=[], help="Parametr NAZWA=WARTOŚĆ")
    raport_marzy.add_argument("--usun", action="append", default=[], help="Usuń zapisany parametr NAZWA")
    raport_marzy.add_argument(
        "--wyslij",
        action="store_true",
        help="Wyślij na DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO (bez tego: ekran)",
    )
    argumenty = parser.parse_args(argv)

    if argumenty.command == "schemat":
        if argumenty.migruj:
            print(asyncio.run(_schemat_migruj()))
        elif argumenty.sql:
            print(migrations.sql_migracji(get_settings().database_url))
        elif argumenty.usun_tabele_kont or argumenty.odtworz_tabele_kont:
            adres_kont = argumenty.baza_kont or os.environ.get(ZMIENNA_BAZY_KONT, "")
            opis, kod = asyncio.run(
                _tabele_kont(argumenty.usun_tabele_kont, adres_kont, argumenty.wykonaj, argumenty.mimo_roznic)
            )
            print(opis, file=sys.stdout if kod == 0 else sys.stderr)
            return kod
        else:
            opis, zgodna = asyncio.run(_schemat_stan())
            print(opis)
            return 0 if zgodna else 1
    elif argumenty.command == "klucz-aplikacji":
        print(_klucz_aplikacji(argumenty.aplikacja))
    elif argumenty.command == "oidc-klucze":
        print(_klucze_oidc(argumenty.dzialanie, argumenty.zrodlo))
    elif argumenty.command == "plany-platformy":
        print(_w_home(_plany_platformy(argumenty.wykonaj)))
    elif argumenty.command == "lejek":
        try:
            print(_w_home(_lejek(argumenty.okres, argumenty.liczba)))
        except lejek.BladZestawienia as blad:
            print(str(blad), file=sys.stderr)
            return 1
    elif argumenty.command == "subskrypcje-brutto":
        return _w_home(_subskrypcje_brutto(argumenty.wykonaj, argumenty.cofnij))
    elif argumenty.command == "platnosci":
        opis, kod = _w_home(_platnosci(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "usuwanie-sync":
        opis, kod = asyncio.run(_usuwanie_sync(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "poczta":
        opis, kod = asyncio.run(_poczta(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "wylogowania-zaplecza":
        opis, kod = asyncio.run(_wylogowania_zaplecza(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "zdarzenia-aplikacji":
        opis, kod = asyncio.run(_zdarzenia_aplikacji(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "zachowanie-danych":
        opis, kod = _w_home(_zachowanie_danych(argumenty.dzialanie))
        print(opis)
        return kod
    elif argumenty.command == "konta-startowe":
        opis, kod = asyncio.run(_konta_startowe(argumenty.plik))
        print(opis)
        return kod
    elif argumenty.command == "kontrola":
        return asyncio.run(_kontrola())
    elif argumenty.command == "mfa-klucz":
        try:
            print(_mfa_klucz(argumenty.dzialanie))
        except OSError as blad:
            print(f"mfa-klucz: {blad.strerror or blad}", file=sys.stderr)
            return 1
    elif argumenty.command == "konto":
        try:
            print(
                _w_home(
                    _konto(
                        argumenty.dzialanie,
                        argumenty.email,
                        argumenty.powod,
                        argumenty.cofnij,
                        argumenty.plan,
                    )
                )
            )
        except administracja_kont.BladAdministracji as blad:
            print(str(blad), file=sys.stderr)
            return 1
    elif argumenty.command == "marza":
        try:
            opis, kod = _w_home(_marza(argumenty.tygodnie, argumenty.ustaw, argumenty.usun, argumenty.wyslij))
        except ValueError as blad:
            print(str(blad), file=sys.stderr)
            return 1
        print(opis)
        return kod
    elif argumenty.command == "zmiana-dokumentow":
        try:
            zapowiedz = zmiana_dokumentow.Zapowiedz(
                data_wejscia=date.fromisoformat(argumenty.od),
                dokumenty=dict(pozycja.partition("=")[::2] for pozycja in argumenty.dokument),
                zmiany=list(argumenty.zmiana),
                odsylacz=argumenty.odsylacz,
            )
            print(asyncio.run(_zmiana_dokumentow(zapowiedz, argumenty.wyslij)))
        except ValueError as blad:
            print(str(blad), file=sys.stderr)
            return 1
    else:
        adres = argumenty.zrodlo or os.environ.get(ZMIENNA_ZRODLA, "")
        if not adres:
            print(f"przenies-konta: podaj adres bazy Nexusa (--z albo {ZMIENNA_ZRODLA}).", file=sys.stderr)
            return 2
        try:
            print(asyncio.run(_przenies_konta(adres, argumenty.proba)))
        except BladPrzeniesienia as blad:
            print(f"Przeniesienie przerwane, nic nie zapisano: {blad}", file=sys.stderr)
            return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    """Polecenie na bazie w starszej rewizji niż kod kończy się kodem 1 z poleceniem migracji."""
    try:
        return _main(argv)
    except migrations.SchematNieaktualny as blad:
        print(str(blad), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
