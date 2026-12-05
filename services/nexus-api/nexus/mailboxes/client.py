# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mailboxes/client.py
# Responsibility:   Implements client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kanał do serwera poczty: API zarządzania Stalwarta 0.16 (JMAP po HTTP) i jego protokół.

Stalwart trzyma konta i konfigurację we własnej bazie i zmienia je wyłącznie przez API JMAP
— obiekty ``x:…`` z możliwością ``urn:stalwart:jmap``. Klient robi to samo co
``stalwart-cli``: pobiera sesję z ``/jmap/session``, bierze z ``apiUrl`` samą ścieżkę (adres
w sesji wskazuje publiczną nazwę serwera, a API słucha tylko na 127.0.0.1:8080) i wysyła
wywołania bez ``accountId``. Kodowanie wartości (lista i zbiór jako obiekt JSON, rozmiar
w bajtach) opisuje dokumentacja Stalwarta „Object encoding”.

Nexus uwierzytelnia się kluczem API (``Bearer``). Wyjątkiem są hasła aplikacji: administrator
Stalwarta może je przeglądać i odwoływać, ale nie zakładać, więc zakłada je samo konto
(uwierzytelnienie Basic jego hasłem, które zna tylko Nexus).

Protokół ``KlientSerweraPoczty`` pozwala podstawić atrapę; testy używają atrapy na poziomie
HTTP (``tests/stalwart_mock.py``), więc sprawdzają również kształt żądań tego klienta.

Niepotwierdzone bez działającego serwera (sprawdzić na serwerze produkcyjnym po W3a, przed G5):

- ``apiUrl`` w ``/jmap/session`` i wywołania ``x:…`` bez ``accountId`` pod kluczem API;
- ``x:Account``: ``name`` to część przed ``@``, a adres składa się z ``domainId``;
  ``credentials``, ``roles``, ``permissions``, ``encryptionAtRest``, ``quotas.maxDiskQuota``
  i ``usedDiskQuota`` w tym kształcie; filtr ``name`` w ``x:Account/query`` działa jak „zawiera”;
- logowanie IMAP/SMTP pełnym adresem (``jan.nowak@nexus.mail.pl``), nie samą nazwą;
- nazwy uprawnień z ``UPRAWNIENIA_WSTRZYMANEJ`` i to, że wyłączenie ``emailReceive`` daje
  odrzucenie 5xx przy ``RCPT TO``, a pozostawione ``authenticate`` pozwala czytać przez IMAP;
- ``x:MemoryLookupKey`` z polami ``namespace`` (identyfikator listy ``nowe-skrzynki``) i ``key``;
- ``x:AppPassword``: zakłada je wyłącznie samo konto (Basic), a ``secret`` wraca w ``created``;
  ``allowedIps`` i ``permissions`` w tym kształcie;
- błąd zajętej nazwy jako ``primaryKeyViolation`` (albo ``alreadyExists``).

Potwierdzone na Stalwarcie 0.16.24 (serwer produkcyjny): kluczem na liście ``nowe-skrzynki`` musi być
PEŁNY adres e-mail (tak wygląda ``authenticated_as`` w wyrażeniu limitu), zmiana listy działa
dopiero po ``x:Action`` ``ReloadLookupStores`` (Nexus wywołuje je po każdej zmianie), a
przekroczenie limitu kończy się kodem 452 (``4.4.5``).
"""

from __future__ import annotations

import base64
import logging
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.parse import urlsplit

import httpx

from nexus.mailboxes.configuration import UstawieniaSkrzynek

logger = logging.getLogger(__name__)

USING = ["urn:ietf:params:jmap:core", "urn:stalwart:jmap"]
SCIEZKA_SESJI = "/jmap/session"
SCIEZKA_API = "/jmap"
WLASCIWOSCI_KONTA = ["name", "domainId", "emailAddress", "usedDiskQuota", "quotas", "permissions"]
#: Rodzaje błędów zapisu, które znaczą „taki obiekt już jest”.
ISTNIEJE = frozenset({"primaryKeyViolation", "alreadyExists"})

#: Uprawnienia odbierane skrzynce wstrzymanej: bez nadawania,
#: bez przyjmowania poczty i bez zmian treści — zostaje logowanie, odczyt i flagi, więc
#: właściciel może przeczytać i wyeksportować korespondencję. Nazwy z dokumentacji Stalwarta
#: (``ref/permissions``); nieznana nazwa odrzuca całą zmianę.
UPRAWNIENIA_WSTRZYMANEJ: tuple[str, ...] = (
    "emailSend",
    "emailReceive",
    "calendarAlarmsSend",
    "calendarSchedulingSend",
    "imapAppend",
    "imapCopy",
    "imapMove",
    "imapCreate",
    "imapDelete",
    "imapExpunge",
    "imapRename",
    "jmapEmailCreate",
    "jmapEmailDestroy",
    "jmapEmailImport",
    "jmapEmailCopy",
    "jmapEmailSubmissionCreate",
    "jmapMailboxCreate",
    "jmapMailboxUpdate",
    "jmapMailboxDestroy",
    "pop3Dele",
)


class BladSerweraPoczty(Exception):
    """Błąd zgłoszony przez serwer poczty albo brak połączenia z jego API.

    ``rodzaj`` to typ błędu JMAP (np. ``primaryKeyViolation``), pusty przy błędzie HTTP.
    ``polaczenie`` znaczy „odpowiedź nie dotarła” — nie wiadomo, czy zmiana weszła.
    """

    def __init__(self, komunikat: str, rodzaj: str = "", status: int = 502, polaczenie: bool = False) -> None:
        super().__init__(komunikat)
        self.rodzaj = rodzaj
        self.status = status
        self.polaczenie = polaczenie


@dataclass(frozen=True)
class KontoSerwera:
    """Konto skrzynki na serwerze poczty."""

    id: str
    nazwa: str
    adres: str
    uzyte_bajty: int
    limit_bajtow: int
    wstrzymane: bool


@dataclass(frozen=True)
class NoweHasloAplikacji:
    """Hasło aplikacji tuż po założeniu — jedyna chwila, w której serwer podaje jego treść."""

    id: str
    haslo: str


class KlientSerweraPoczty(Protocol):
    """Operacje na serwerze poczty używane przez moduł skrzynek."""

    async def zaloz_konto(self, nazwa: str, domena: str, haslo: str, limit_bajtow: int, opis: str) -> str:
        """Zakłada konto ``nazwa@domena`` z hasłem i limitem miejsca; zwraca identyfikator."""
        ...

    async def konto(self, identyfikator: str) -> KontoSerwera | None:
        """Konto o identyfikatorze (``None``, gdy go nie ma)."""
        ...

    async def znajdz_konto(self, nazwa: str, domena: str) -> KontoSerwera | None:
        """Konto ``nazwa@domena`` (``None``, gdy go nie ma)."""
        ...

    async def ustaw_limit(self, identyfikator: str, limit_bajtow: int) -> None:
        """Ustawia limit miejsca skrzynki w bajtach."""
        ...

    async def wstrzymaj(self, identyfikator: str) -> None:
        """Odbiera skrzynce nadawanie, przyjmowanie poczty i zmiany treści."""
        ...

    async def wznow(self, identyfikator: str) -> None:
        """Przywraca skrzynce uprawnienia z ról (cofa ``wstrzymaj``)."""
        ...

    async def usun_konto(self, identyfikator: str) -> None:
        """Usuwa konto razem z treścią; brak konta nie jest błędem."""
        ...

    async def dodaj_do_listy(self, lista: str, klucz: str) -> None:
        """Dopisuje klucz — pełny adres e-mail — do listy wyszukiwania (bez powtórzeń).

        Zmiana działa dopiero po ``przeladuj_listy``.
        """
        ...

    async def usun_z_listy(self, lista: str, klucz: str) -> None:
        """Usuwa klucz z listy wyszukiwania; brak klucza nie jest błędem. Działa po ``przeladuj_listy``."""
        ...

    async def przeladuj_listy(self) -> None:
        """Wczytuje listy wyszukiwania od nowa (``Action/ReloadLookupStores``)."""
        ...

    async def utworz_haslo_aplikacji(self, login: str, haslo: str, opis: str) -> NoweHasloAplikacji:
        """Zakłada hasło aplikacji w imieniu konta (logowanie jego hasłem)."""
        ...

    async def odwolaj_haslo_aplikacji(self, login: str, haslo: str, identyfikator: str) -> None:
        """Odwołuje hasło aplikacji konta; brak hasła nie jest błędem."""
        ...


def sciezka_api(adres: str) -> str:
    """Sama ścieżka adresu API z sesji JMAP (``http://127.0.0.1:8080/jmap/`` → ``/jmap``)."""
    sciezka = urlsplit(adres).path if "://" in adres else adres
    sciezka = sciezka.rstrip("/")
    return sciezka if sciezka.startswith("/") else ""


def _blad_zapisu(blad: Any, poczatek: str) -> BladSerweraPoczty:
    """Błąd zapisu obiektu (``notCreated`` / ``notUpdated`` / ``notDestroyed``) z opisem serwera."""
    dane = blad if isinstance(blad, dict) else {}
    rodzaj = str(dane.get("type") or "")
    opis = str(dane.get("description") or rodzaj or "bez opisu")
    wlasciwosci = dane.get("properties") or []
    if wlasciwosci:
        opis += f" (pola: {', '.join(str(pole) for pole in wlasciwosci)})"
    status = 409 if rodzaj in ISTNIEJE else 502
    return BladSerweraPoczty(f"{poczatek}: {opis}", rodzaj=rodzaj, status=status)


def _konto(rekord: dict[str, Any]) -> KontoSerwera:
    uprawnienia = rekord.get("permissions") or {}
    wylaczone = uprawnienia.get("disabledPermissions") or {} if isinstance(uprawnienia, dict) else {}
    limity = rekord.get("quotas") or {}
    return KontoSerwera(
        id=str(rekord.get("id") or ""),
        nazwa=str(rekord.get("name") or ""),
        adres=str(rekord.get("emailAddress") or ""),
        uzyte_bajty=int(rekord.get("usedDiskQuota") or 0),
        limit_bajtow=int(limity.get("maxDiskQuota") or 0) if isinstance(limity, dict) else 0,
        wstrzymane=bool(isinstance(wylaczone, dict) and wylaczone.get("emailSend")),
    )


class KlientStalwart:
    """Implementacja protokołu na API JMAP Stalwarta 0.16 (``httpx``)."""

    def __init__(
        self, ustawienia: UstawieniaSkrzynek, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._ustawienia = ustawienia
        self._transport = transport
        self._sciezka_api: str | None = None
        self._domeny: dict[str, str] = {}

    # --- transport ---

    def _http(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=self._ustawienia.stalwart_url.rstrip("/"),
            timeout=self._ustawienia.timeout_s,
            transport=self._transport,
            follow_redirects=False,
        )

    def _administrator(self) -> dict[str, str]:
        klucz = self._ustawienia.klucz
        if not self._ustawienia.stalwart_url.strip() or not klucz:
            raise BladSerweraPoczty("Serwer poczty nie jest skonfigurowany.", status=503)
        return {"Authorization": f"Bearer {klucz}"}

    @staticmethod
    def _konto_uzytkownika(login: str, haslo: str) -> dict[str, str]:
        token = base64.b64encode(f"{login}:{haslo}".encode()).decode("ascii")
        return {"Authorization": f"Basic {token}"}

    async def _sciezka(self, http: httpx.AsyncClient, naglowki: dict[str, str]) -> str:
        """Ścieżka API z sesji JMAP (raz na klienta); bez sesji — ``/jmap``."""
        if self._sciezka_api is None:
            sciezka = ""
            for adres in (SCIEZKA_SESJI, "/.well-known/jmap"):
                odpowiedz = await http.get(adres, headers=naglowki, follow_redirects=True)
                if odpowiedz.status_code in (401, 403):
                    raise BladSerweraPoczty("Serwer poczty odrzucił uwierzytelnienie.", rodzaj="unauthorized")
                if odpowiedz.status_code == 200:
                    try:
                        sciezka = sciezka_api(str(odpowiedz.json().get("apiUrl") or ""))
                    except (ValueError, AttributeError):
                        sciezka = ""
                    if sciezka:
                        break
            self._sciezka_api = sciezka or SCIEZKA_API
        return self._sciezka_api

    async def _wywolaj(
        self, wywolania: list[tuple[str, dict[str, Any]]], naglowki: dict[str, str] | None = None
    ) -> list[tuple[str, dict[str, Any]]]:
        """Jedno żądanie JMAP z kolejnymi wywołaniami; błąd któregokolwiek przerywa całość."""
        naglowki = naglowki or self._administrator()
        cialo = {
            "using": USING,
            "methodCalls": [
                [nazwa, argumenty, f"c{numer}"] for numer, (nazwa, argumenty) in enumerate(wywolania)
            ],
        }
        try:
            async with self._http() as http:
                sciezka = await self._sciezka(http, naglowki)
                odpowiedz = await http.post(sciezka, json=cialo, headers=naglowki)
        except httpx.HTTPError as blad:
            raise BladSerweraPoczty(
                f"Serwer poczty nie odpowiada: {blad}", status=503, polaczenie=True
            ) from blad
        if odpowiedz.status_code in (401, 403):
            raise BladSerweraPoczty("Serwer poczty odrzucił uwierzytelnienie.", rodzaj="unauthorized")
        if odpowiedz.status_code >= 400:
            logger.warning("Stalwart %s → %s: %s", sciezka, odpowiedz.status_code, odpowiedz.text[:300])
            raise BladSerweraPoczty(f"Serwer poczty odpowiedział kodem {odpowiedz.status_code}.")
        try:
            dane = odpowiedz.json()
        except ValueError as blad:
            raise BladSerweraPoczty("Serwer poczty zwrócił odpowiedź nie w formacie JSON.") from blad
        wyniki: list[tuple[str, dict[str, Any]]] = []
        for wpis in dane.get("methodResponses") or []:
            nazwa, argumenty = str(wpis[0]), wpis[1] if isinstance(wpis[1], dict) else {}
            if nazwa == "error":
                rodzaj = str(argumenty.get("type") or "")
                opis = str(argumenty.get("description") or rodzaj or "nieznany błąd")
                raise BladSerweraPoczty(f"Serwer poczty odrzucił wywołanie: {opis}", rodzaj=rodzaj)
            wyniki.append((nazwa, argumenty))
        return wyniki

    @staticmethod
    def _wynik(wyniki: list[tuple[str, dict[str, Any]]], metoda: str) -> dict[str, Any]:
        for nazwa, argumenty in wyniki:
            if nazwa == metoda:
                return argumenty
        raise BladSerweraPoczty(f"Serwer poczty nie odpowiedział na {metoda}.")

    async def _jedno(
        self, metoda: str, argumenty: dict[str, Any], naglowki: dict[str, str] | None = None
    ) -> dict[str, Any]:
        return self._wynik(await self._wywolaj([(metoda, argumenty)], naglowki), metoda)

    async def _utworz(
        self, typ: str, obiekt: dict[str, Any], naglowki: dict[str, str] | None = None
    ) -> dict[str, Any]:
        """Tworzy obiekt ``typ``; zwraca ``created.n0`` (identyfikator i pola nadane przez serwer)."""
        wynik = await self._jedno(f"{typ}/set", {"create": {"n0": obiekt}}, naglowki)
        blad = (wynik.get("notCreated") or {}).get("n0")
        if blad is not None:
            raise _blad_zapisu(blad, f"Serwer poczty nie założył obiektu {typ}")
        utworzony = (wynik.get("created") or {}).get("n0")
        if not isinstance(utworzony, dict) or not utworzony.get("id"):
            raise BladSerweraPoczty(f"Serwer poczty nie zwrócił identyfikatora obiektu {typ}.")
        return utworzony

    async def _zmien(self, typ: str, identyfikator: str, zmiany: dict[str, Any]) -> None:
        wynik = await self._jedno(f"{typ}/set", {"update": {identyfikator: zmiany}})
        blad = (wynik.get("notUpdated") or {}).get(identyfikator)
        if blad is not None:
            raise _blad_zapisu(blad, f"Serwer poczty nie zmienił obiektu {typ}")

    async def _usun(
        self, typ: str, identyfikatory: list[str], naglowki: dict[str, str] | None = None
    ) -> None:
        wynik = await self._jedno(f"{typ}/set", {"destroy": identyfikatory}, naglowki)
        for identyfikator, blad in (wynik.get("notDestroyed") or {}).items():
            if isinstance(blad, dict) and blad.get("type") == "notFound":
                continue
            raise _blad_zapisu(blad, f"Serwer poczty nie usunął obiektu {typ} {identyfikator}")

    async def _pobierz(self, typ: str, filtr: dict[str, Any], wlasciwosci: list[str]) -> list[dict[str, Any]]:
        """Obiekty spełniające filtr (``query`` i ``get``); filtr tekstowy bywa przybliżony."""
        identyfikatory = (await self._jedno(f"{typ}/query", {"filter": filtr})).get("ids") or []
        if not identyfikatory:
            return []
        wynik = await self._jedno(f"{typ}/get", {"ids": list(identyfikatory), "properties": wlasciwosci})
        return [rekord for rekord in wynik.get("list") or [] if isinstance(rekord, dict)]

    async def _id_domeny(self, domena: str) -> str:
        domena = domena.strip().lower()
        if domena not in self._domeny:
            for rekord in await self._pobierz("x:Domain", {"name": domena}, ["name"]):
                if str(rekord.get("name") or "").lower() == domena:
                    self._domeny[domena] = str(rekord["id"])
                    break
            else:
                raise BladSerweraPoczty(
                    f"Serwer poczty nie obsługuje domeny {domena}.", rodzaj="notFound", status=503
                )
        return self._domeny[domena]

    # --- konta ---

    async def zaloz_konto(self, nazwa: str, domena: str, haslo: str, limit_bajtow: int, opis: str) -> str:
        obiekt: dict[str, Any] = {
            "@type": "User",
            "name": nazwa,
            "domainId": await self._id_domeny(domena),
            "credentials": {"0": {"@type": "Password", "secret": haslo}},
            "memberGroupIds": {},
            "roles": {"@type": "User"},
            "permissions": {"@type": "Inherit"},
            "quotas": {"maxDiskQuota": limit_bajtow} if limit_bajtow > 0 else {},
            "aliases": {},
            "encryptionAtRest": {"@type": "Disabled"},
            "locale": "pl-PL",
            "timeZone": "Europe/Warsaw",
        }
        if opis.strip():
            obiekt["description"] = opis.strip()[:200]
        return str((await self._utworz("x:Account", obiekt))["id"])

    async def konto(self, identyfikator: str) -> KontoSerwera | None:
        wynik = await self._jedno("x:Account/get", {"ids": [identyfikator], "properties": WLASCIWOSCI_KONTA})
        lista = [rekord for rekord in wynik.get("list") or [] if isinstance(rekord, dict)]
        return _konto(lista[0]) if lista else None

    async def znajdz_konto(self, nazwa: str, domena: str) -> KontoSerwera | None:
        domena_id = await self._id_domeny(domena)
        filtr = {"name": nazwa, "domainId": domena_id}
        for rekord in await self._pobierz("x:Account", filtr, WLASCIWOSCI_KONTA):
            if (
                str(rekord.get("name") or "").lower() == nazwa.lower()
                and str(rekord.get("domainId")) == domena_id
            ):
                return _konto(rekord)
        return None

    async def ustaw_limit(self, identyfikator: str, limit_bajtow: int) -> None:
        await self._zmien("x:Account", identyfikator, {"quotas": {"maxDiskQuota": limit_bajtow}})

    async def wstrzymaj(self, identyfikator: str) -> None:
        uprawnienia = {
            "@type": "Merge",
            "enabledPermissions": {},
            "disabledPermissions": dict.fromkeys(UPRAWNIENIA_WSTRZYMANEJ, True),
        }
        await self._zmien("x:Account", identyfikator, {"permissions": uprawnienia})

    async def wznow(self, identyfikator: str) -> None:
        await self._zmien("x:Account", identyfikator, {"permissions": {"@type": "Inherit"}})

    async def usun_konto(self, identyfikator: str) -> None:
        await self._usun("x:Account", [identyfikator])

    # --- listy wyszukiwania ---

    async def _klucze(self, lista: str, klucz: str) -> list[str]:
        rekordy = await self._pobierz("x:MemoryLookupKey", {"namespace": lista}, ["namespace", "key"])
        return [
            str(rekord["id"])
            for rekord in rekordy
            if rekord.get("namespace") == lista and rekord.get("key") == klucz and rekord.get("id")
        ]

    async def dodaj_do_listy(self, lista: str, klucz: str) -> None:
        nazwa, malpa, domena = klucz.partition("@")
        if not (nazwa and malpa and "." in domena) or "@" in domena or klucz != klucz.strip():
            # Sama nazwa konta nie trafi w ``authenticated_as`` — limit po cichu by nie działał.
            raise ValueError(f"Klucz listy {lista} musi być pełnym adresem e-mail: {klucz!r}")
        if await self._klucze(lista, klucz):
            return
        try:
            await self._utworz("x:MemoryLookupKey", {"namespace": lista, "key": klucz})
        except BladSerweraPoczty as blad:
            if blad.rodzaj not in ISTNIEJE:
                raise

    async def usun_z_listy(self, lista: str, klucz: str) -> None:
        identyfikatory = await self._klucze(lista, klucz)
        if identyfikatory:
            await self._usun("x:MemoryLookupKey", identyfikatory)

    async def przeladuj_listy(self) -> None:
        await self._utworz("x:Action", {"@type": "ReloadLookupStores"})

    # --- hasła aplikacji (w imieniu konta) ---

    async def utworz_haslo_aplikacji(self, login: str, haslo: str, opis: str) -> NoweHasloAplikacji:
        obiekt = {"description": opis[:100], "permissions": {"@type": "Inherit"}, "allowedIps": {}}
        utworzone = await self._utworz("x:AppPassword", obiekt, self._konto_uzytkownika(login, haslo))
        tajne = str(utworzone.get("secret") or "")
        if not tajne:
            raise BladSerweraPoczty("Serwer poczty nie zwrócił treści hasła aplikacji.")
        return NoweHasloAplikacji(id=str(utworzone["id"]), haslo=tajne)

    async def odwolaj_haslo_aplikacji(self, login: str, haslo: str, identyfikator: str) -> None:
        await self._usun("x:AppPassword", [identyfikator], self._konto_uzytkownika(login, haslo))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
