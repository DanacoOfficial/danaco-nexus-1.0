# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/starter_accounts.py
# Responsibility:   Implements starter_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konta startowe wydania: ``nexus-home-cli konta-startowe`` (ADR-0015).

Do wydania powstają trzy konta z adresem ``@nexus.mail.pl``: właściciela (plan ``bez_limitu``) i dwa gościnne
(plan ``pro_goscinny``). Lista leży w pliku konfiguracji etapu (``Settings.konta_startowe_plik``, wzór
``deploy/konta-startowe.json.wzor``): adres, plan i opcjonalnie imię — bez haseł.

Polecenie jest idempotentne. Konto, którego nie ma, powstaje tą samą ścieżką co rejestracja
(``skrzynki_kont.zaloz_konto_ze_skrzynka``: rezerwacja nazwy, skrzynka w Nexus Mail, zapis konta), dostaje
losowe hasło początkowe i znacznik ``haslo_do_zmiany`` (do ustawienia własnego hasła API konta odmawia).
Hasło trafia wyłącznie do pliku 0600 ``konto-startowe-<nazwa>.haslo`` w katalogu sekretów etapu; nie jest
wypisywane ani zapisywane gdziekolwiek indziej. Konto, które już istnieje, zostaje bez zmiany hasła —
polecenie sprawdza tylko plan i dopisuje go, gdy brakuje.
"""

from __future__ import annotations

import json
import os
import secrets
from dataclasses import dataclass
from pathlib import Path

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import mailboxes as skrzynki_kont
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_home import account_events
from nexus_home.admin_actions import BladAdministracji
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser

ZRODLO = "konta-startowe"


class BladPlikuKont(ValueError):
    """Plik listy kont startowych jest nieczytelny albo niezgodny z zasadami."""


@dataclass(frozen=True)
class PozycjaKonta:
    adres: str
    plan: str
    imie: str = ""

    @property
    def nazwa(self) -> str:
        return self.adres.partition("@")[0]


def wczytaj(plik: Path, settings: Settings) -> list[PozycjaKonta]:
    """Lista z pliku JSON ``{"konta": [{"adres", "plan", "imie"?}]}``; błąd przerywa całą listę."""
    if not settings.poczta_domena_kont:
        raise BladPlikuKont("Konta startowe wymagają ustawionej DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS.")
    try:
        dane = json.loads(plik.read_text(encoding="utf-8"))
    except (OSError, ValueError) as blad:
        raise BladPlikuKont(f"Nie można odczytać pliku {plik}: {blad}") from blad
    surowe = dane.get("konta") if isinstance(dane, dict) else None
    if not isinstance(surowe, list) or not surowe:
        raise BladPlikuKont(f'Plik {plik} musi zawierać niepustą listę "konta".')
    wynik: list[PozycjaKonta] = []
    for numer, pozycja in enumerate(surowe, start=1):
        if not isinstance(pozycja, dict):
            raise BladPlikuKont(f"Pozycja {numer}: oczekiwano obiektu z polami adres i plan.")
        adres = str(pozycja.get("adres", "")).strip().lower()
        plan = str(pozycja.get("plan", "")).strip()
        nazwa, _, domena = adres.partition("@")
        if domena != settings.poczta_domena_kont:
            raise BladPlikuKont(f"Pozycja {numer}: adres musi kończyć się na @{settings.poczta_domena_kont}.")
        powod = skrzynki_kont.powod_formatu(nazwa)
        if powod is not None:
            raise BladPlikuKont(f"Pozycja {numer}: {skrzynki_kont.KOMUNIKATY[powod]}")
        plany = account_events.plany_startowe()
        if plan not in plany:
            raise BladPlikuKont(f"Pozycja {numer}: plan musi być jednym z: {', '.join(plany)}.")
        if any(istniejaca.adres == adres for istniejaca in wynik):
            raise BladPlikuKont(f"Pozycja {numer}: adres {adres} występuje drugi raz.")
        wynik.append(PozycjaKonta(adres, plan, str(pozycja.get("imie", "")).strip()[:120]))
    return wynik


def plik_hasla(settings: Settings, pozycja: PozycjaKonta) -> Path:
    """Plik hasła początkowego konta w katalogu sekretów etapu."""
    return settings.katalog_sekretow / f"konto-startowe-{pozycja.nazwa}.haslo"


def losowe_haslo() -> str:
    """Hasło początkowe: 32 znaki URL-safe z generatora kryptograficznego (spełnia politykę długości)."""
    return secrets.token_urlsafe(24)


def zapisz_haslo_tymczasowo(sciezka: Path, haslo: str) -> Path:
    """Zapisuje hasło do nowego pliku tymczasowego 0600 obok docelowego i zwraca jego ścieżkę.

    Plik docelowy powstaje dopiero po założeniu konta (``os.replace``), więc nieudane założenie ani drugi,
    równoległy przebieg nie nadpisuje hasła konta, które już istnieje. Tymczasowy plik tworzony jest
    z prawami 0600 od razu (``O_EXCL``), bez okna z szerszymi.
    """
    sciezka.parent.mkdir(parents=True, exist_ok=True)
    tymczasowa = sciezka.with_name(f".{sciezka.name}.{secrets.token_hex(4)}.tmp")
    deskryptor = os.open(tymczasowa, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(deskryptor, "w", encoding="utf-8") as plik:
        plik.write(haslo + "\n")
    return tymczasowa


async def zaloz(
    database: Database,
    settings: Settings,
    pozycja: PozycjaKonta,
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[str, bool]:
    """Zakłada konto startowe albo uzupełnia jego plan; zwraca opis (bez haseł) i ``True``, gdy powstało."""
    async with database.session() as session:
        istniejace = await konta.znajdz_konto(session, pozycja.adres)
    if istniejace is not None:
        if await account_events.plan_startowy(database, istniejace.id) == pozycja.plan:
            return f"{pozycja.adres}: konto już jest, plan {pozycja.plan} ustawiony; hasło bez zmian.", False
        opis = await account_events.nadaj_plan_startowy(database, istniejace.id, pozycja.plan)
        return f"{pozycja.adres}: konto już jest, hasło bez zmian. {opis}", False

    haslo = losowe_haslo()
    sciezka = plik_hasla(settings, pozycja)
    # Hasło najpierw trafia do pliku tymczasowego (błąd zapisu przerywa przed założeniem konta), a do pliku
    # docelowego dopiero po założeniu konta: nieudane założenie usuwa plik tymczasowy i niczego nie nadpisuje.
    tymczasowa = zapisz_haslo_tymczasowo(sciezka, haslo)

    async def po_utworzeniu(session: AsyncSession, nowe: PortalUser) -> None:
        nowe.haslo_do_zmiany = True
        dziennik_bezpieczenstwa.zapisz(
            session, nowe.id, dziennik_bezpieczenstwa.KONTO_ZALOZONE, szczegoly={"zrodlo": ZRODLO}
        )

    try:
        utworzone = await skrzynki_kont.zaloz_konto_ze_skrzynka(
            database,
            settings,
            adres=pozycja.adres,
            nazwa=pozycja.nazwa,
            haslo=haslo,
            imie=pozycja.imie,
            transport=transport,
            po_utworzeniu=po_utworzeniu,
        )
    except BaseException:
        tymczasowa.unlink(missing_ok=True)
        raise
    os.replace(tymczasowa, sciezka)
    opis = await account_events.nadaj_plan_startowy(database, utworzone.id, pozycja.plan)
    return (
        f"{pozycja.adres}: konto i skrzynka założone, {opis} "
        f"Hasło początkowe (do zmiany przy pierwszym logowaniu) zapisano w pliku {sciezka}.",
        True,
    )


async def zaloz_wszystkie(
    database: Database,
    settings: Settings,
    pozycje: list[PozycjaKonta],
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[list[str], int]:
    """Przetwarza listę; zwraca wiersze opisu i liczbę pozycji zakończonych błędem."""
    wiersze: list[str] = []
    bledy = 0
    for pozycja in pozycje:
        try:
            opis, _ = await zaloz(database, settings, pozycja, transport)
        except (
            konta.BladKonta,
            skrzynki_kont.PocztaNiedostepna,
            BladAdministracji,
            account_events.BladPlanu,
        ) as blad:
            wiersze.append(f"{pozycja.adres}: BŁĄD — {blad}")
            bledy += 1
        else:
            wiersze.append(opis)
    return wiersze, bledy

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
