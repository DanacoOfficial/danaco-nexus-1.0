# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/stalwart_mock.py
# Responsibility:   Implements stalwart_mock.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Atrapa API zarządzania Stalwarta 0.16 (JMAP po HTTP) dla testów modułu skrzynek.

Działa na poziomie HTTP (``httpx.MockTransport``), więc test przechodzi przez prawdziwy
``KlientStalwart`` i sprawdza kształt jego żądań: sesję ``/jmap/session``, wywołania bez
``accountId``, listy i zbiory zapisane jako obiekty JSON, nazwy uprawnień i to, że hasło
aplikacji zakłada samo konto, a nie administrator. Zachowanie wzorowane na dokumentacji
Stalwarta (``ref/object/*``); miejsca niepotwierdzone bez działającego serwera są opisane
w wykazie w ``nexus/mailboxes/client.py`` i w opisie porcji.
"""

from __future__ import annotations

import base64
import json
from dataclasses import dataclass, field
from typing import Any

import httpx

KLUCZ_API = "klucz-api-testowy"
#: Progi MtaInboundThrottle z deploy/poczta/konfiguracja.ndjson (adresaci na dobę) i odpowiedź
#: po przekroczeniu — na Stalwarcie 0.16.24 to 452 4.4.5 (nie 451).
LIMIT_NOWYCH_DOBA = 30
LIMIT_KONTA_DOBA = 400
KOD_LIMITU = 452
USING = {"urn:ietf:params:jmap:core", "urn:stalwart:jmap"}
#: Uprawnienia znane atrapie (wycinek ``ref/permissions`` dokumentacji Stalwarta).
UPRAWNIENIA = frozenset(
    {
        "authenticate",
        "emailSend",
        "emailReceive",
        "calendarAlarmsSend",
        "calendarSchedulingSend",
        "calendarSchedulingReceive",
        "imapAuthenticate",
        "imapAppend",
        "imapCopy",
        "imapMove",
        "imapCreate",
        "imapDelete",
        "imapExpunge",
        "imapRename",
        "imapStore",
        "imapSelect",
        "imapExamine",
        "imapFetch",
        "jmapEmailGet",
        "jmapEmailCreate",
        "jmapEmailUpdate",
        "jmapEmailDestroy",
        "jmapEmailImport",
        "jmapEmailCopy",
        "jmapEmailSubmissionCreate",
        "jmapMailboxCreate",
        "jmapMailboxUpdate",
        "jmapMailboxDestroy",
        "pop3Dele",
        "pop3Retr",
    }
)


@dataclass
class Konto:
    id: str
    nazwa: str
    domena_id: str
    adres: str
    haslo: str
    limity: dict[str, int]
    uprawnienia: dict[str, Any]
    opis: str = ""
    uzyte_bajty: int = 0
    hasla_aplikacji: dict[str, tuple[str, str]] = field(default_factory=dict)

    @property
    def wstrzymane(self) -> bool:
        return bool((self.uprawnienia.get("disabledPermissions") or {}).get("emailSend"))

    def moze(self, uprawnienie: str) -> bool:
        return not (self.uprawnienia.get("disabledPermissions") or {}).get(uprawnienie)


class AtrapaStalwarta:
    """Serwer Stalwart w pamięci: domeny, konta, listy wyszukiwania, akcje i hasła aplikacji."""

    def __init__(self, domeny: tuple[str, ...] = ("nexus.mail.pl", "danaco-nexus.pl")) -> None:
        self.domeny = {f"dom{numer}": nazwa for numer, nazwa in enumerate(domeny, 1)}
        self.konta: dict[str, Konto] = {}
        self.klucze: dict[str, tuple[str, str]] = {}
        # Listy wyszukiwania, które serwer stosuje: zapis MemoryLookupKey działa dopiero po
        # Action/ReloadLookupStores (potwierdzone na Stalwarcie 0.16.24).
        self.klucze_wczytane: set[tuple[str, str]] = set()
        self.wyslane: dict[str, int] = {}
        self.akcje: list[str] = []
        self.wywolania: list[tuple[str, str]] = []
        self.zadania: list[dict[str, Any]] = []
        # Awaria całego serwera („polaczenie”, „500”) albo zgubiona odpowiedź na metodę:
        # zmiana wchodzi, ale klient dostaje przekroczenie czasu (np. „x:Account/set”).
        self.awaria = ""
        self.zgub_odpowiedz_na = ""
        self.odrzuc_metode: dict[str, str] = {}
        self._licznik = 0

    # --- pomocnicze dla testów ---

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self.obsluz)

    def konto_adresu(self, adres: str) -> Konto | None:
        return next((konto for konto in self.konta.values() if konto.adres == adres.lower()), None)

    def klucze_listy(self, lista: str) -> list[str]:
        return sorted(klucz for przestrzen, klucz in self.klucze.values() if przestrzen == lista)

    def wyslij(self, nadawca: str, adresatow: int, lista_nowych: str = "nowe-skrzynki") -> list[int]:
        """Kody RCPT TO dla kolejnych adresatów sesji zalogowanej jako ``nadawca`` (dobowy licznik).

        Jak ``key_exists('nowe-skrzynki', authenticated_as)``: ``authenticated_as`` to pełny
        adres, więc próg nowych skrzynek łapie tylko klucz będący pełnym adresem, i tylko
        z listy wczytanej przez ostatnie ``ReloadLookupStores``.
        """
        adres = nadawca.lower()
        nowa = (lista_nowych, adres) in self.klucze_wczytane
        limit = LIMIT_NOWYCH_DOBA if nowa else LIMIT_KONTA_DOBA
        kody = []
        for _ in range(adresatow):
            self.wyslane[adres] = self.wyslane.get(adres, 0) + 1
            kody.append(250 if self.wyslane[adres] <= limit else KOD_LIMITU)
        return kody

    def sprawdz_logowanie(self, login: str, haslo: str) -> bool:
        """Logowanie IMAP/SMTP: hasło konta albo któreś z jego haseł aplikacji."""
        konto = self.konto_adresu(login)
        if konto is None or not konto.moze("authenticate"):
            return False
        return haslo == konto.haslo or any(haslo == tajne for _, tajne in konto.hasla_aplikacji.values())

    def dostarcz(self, adres: str) -> int:
        """Kod odpowiedzi SMTP na RCPT TO dla przychodzącej wiadomości."""
        konto = self.konto_adresu(adres)
        if konto is None:
            return 550
        return 250 if konto.moze("emailReceive") else 550

    def _nowy_id(self, przedrostek: str) -> str:
        self._licznik += 1
        return f"{przedrostek}{self._licznik}"

    # --- HTTP ---

    def obsluz(self, zadanie: httpx.Request) -> httpx.Response:
        if self.awaria == "polaczenie":
            raise httpx.ConnectError("Połączenie odrzucone", request=zadanie)
        if self.awaria == "500":
            return httpx.Response(500, text="awaria")
        kto = self._uwierzytelnij(zadanie)
        if kto is None:
            return httpx.Response(401, json={"type": "about:blank", "title": "Unauthorized", "status": 401})
        if zadanie.method == "GET" and zadanie.url.path == "/jmap/session":
            return httpx.Response(
                200,
                json={
                    "apiUrl": "https://mail.danaco-nexus.pl/jmap/",
                    "capabilities": {"urn:ietf:params:jmap:core": {}, "urn:stalwart:jmap": {}},
                },
            )
        if zadanie.method != "POST" or zadanie.url.path != "/jmap":
            return httpx.Response(404)
        cialo = json.loads(zadanie.content)
        self.zadania.append(cialo)
        if set(cialo.get("using") or []) != USING:
            return httpx.Response(400, json={"type": "urn:ietf:params:jmap:error:unknownCapability"})
        odpowiedzi = []
        zgubiona = False
        for nazwa, argumenty, znacznik in cialo["methodCalls"]:
            self.wywolania.append((kto if isinstance(kto, str) else kto.adres, nazwa))
            if "accountId" in argumenty:
                odpowiedzi.append(
                    ["error", {"type": "invalidArguments", "description": "accountId"}, znacznik]
                )
                continue
            if nazwa in self.odrzuc_metode:
                odpowiedzi.append(["error", {"type": self.odrzuc_metode[nazwa]}, znacznik])
                continue
            if kto != "administrator" and not nazwa.startswith("x:AppPassword/"):
                # Konto użytkownika nie zarządza serwerem — tylko własnymi hasłami aplikacji.
                odpowiedzi.append(["error", {"type": "forbidden"}, znacznik])
                continue
            odpowiedzi.append([nazwa, self._metoda(kto, nazwa, argumenty), znacznik])
            zgubiona = zgubiona or nazwa == self.zgub_odpowiedz_na
        if zgubiona:
            raise httpx.ReadTimeout("Przekroczony czas odpowiedzi", request=zadanie)
        return httpx.Response(200, json={"methodResponses": odpowiedzi, "sessionState": "s1"})

    def _uwierzytelnij(self, zadanie: httpx.Request) -> str | Konto | None:
        naglowek = zadanie.headers.get("authorization", "")
        if naglowek == f"Bearer {KLUCZ_API}":
            return "administrator"
        if naglowek.startswith("Basic "):
            login, _, haslo = base64.b64decode(naglowek[6:]).decode().partition(":")
            konto = self.konto_adresu(login)
            if konto is not None and konto.haslo == haslo and konto.moze("authenticate"):
                return konto
        return None

    # --- metody JMAP ---

    def _metoda(self, kto: str | Konto, nazwa: str, argumenty: dict[str, Any]) -> dict[str, Any]:
        typ, _, operacja = nazwa.partition("/")
        if typ == "x:AppPassword":
            if not isinstance(kto, Konto):
                # Administrator może hasła aplikacji przeglądać i odwoływać, ale nie zakładać.
                return {"notCreated": dict.fromkeys(argumenty.get("create") or {}, {"type": "forbidden"})}
            return self._hasla_aplikacji(kto, argumenty)
        obsluga = {
            ("x:Domain", "query"): self._domeny_szukaj,
            ("x:Domain", "get"): self._domeny_pobierz,
            ("x:Account", "query"): self._konta_szukaj,
            ("x:Account", "get"): self._konta_pobierz,
            ("x:Account", "set"): self._konta_zapisz,
            ("x:MemoryLookupKey", "query"): self._klucze_szukaj,
            ("x:MemoryLookupKey", "get"): self._klucze_pobierz,
            ("x:MemoryLookupKey", "set"): self._klucze_zapisz,
            ("x:Action", "set"): self._akcje_zapisz,
        }.get((typ, operacja))
        if obsluga is None:
            raise AssertionError(f"Atrapa nie zna metody {nazwa}")
        return obsluga(argumenty)

    def _domeny_szukaj(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        szukane = str((argumenty.get("filter") or {}).get("name") or "")
        return {"ids": [id_ for id_, nazwa in self.domeny.items() if szukane in nazwa]}

    def _domeny_pobierz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        return {
            "list": [{"id": id_, "name": self.domeny[id_]} for id_ in argumenty["ids"] if id_ in self.domeny]
        }

    def _konta_szukaj(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        filtr = argumenty.get("filter") or {}
        # Filtr tekstowy działa jak „zawiera”, więc klient musi porównać nazwę dokładnie.
        return {
            "ids": [
                konto.id
                for konto in self.konta.values()
                if str(filtr.get("name") or "") in konto.nazwa
                and filtr.get("domainId", konto.domena_id) == konto.domena_id
            ]
        }

    def _konta_pobierz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        lista, brak = [], []
        for id_ in argumenty["ids"]:
            konto = self.konta.get(id_)
            if konto is None:
                brak.append(id_)
                continue
            lista.append(
                {
                    "id": konto.id,
                    "name": konto.nazwa,
                    "domainId": konto.domena_id,
                    "emailAddress": konto.adres,
                    "usedDiskQuota": konto.uzyte_bajty,
                    "quotas": dict(konto.limity),
                    "permissions": konto.uprawnienia,
                }
            )
        return {"list": lista, "notFound": brak}

    def _konta_zapisz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        wynik: dict[str, Any] = {"created": {}, "notCreated": {}, "updated": {}, "notUpdated": {}}
        for znacznik, obiekt in (argumenty.get("create") or {}).items():
            blad = self._blad_nowego_konta(obiekt)
            if blad:
                wynik["notCreated"][znacznik] = blad
                continue
            adres = f"{obiekt['name']}@{self.domeny[obiekt['domainId']]}"
            if self.konto_adresu(adres) is not None:
                wynik["notCreated"][znacznik] = {"type": "primaryKeyViolation", "description": "name exists"}
                continue
            konto = Konto(
                id=self._nowy_id("k"),
                nazwa=obiekt["name"],
                domena_id=obiekt["domainId"],
                adres=adres,
                haslo=obiekt["credentials"]["0"]["secret"],
                limity=dict(obiekt["quotas"]),
                uprawnienia=obiekt["permissions"],
                opis=str(obiekt.get("description") or ""),
            )
            self.konta[konto.id] = konto
            wynik["created"][znacznik] = {"id": konto.id, "emailAddress": adres}
        for id_, zmiany in (argumenty.get("update") or {}).items():
            konto = self.konta.get(id_)
            if konto is None:
                wynik["notUpdated"][id_] = {"type": "notFound"}
                continue
            blad = self._blad_zmiany_konta(zmiany)
            if blad:
                wynik["notUpdated"][id_] = blad
                continue
            if "quotas" in zmiany:
                konto.limity = dict(zmiany["quotas"])
            if "permissions" in zmiany:
                konto.uprawnienia = zmiany["permissions"]
            wynik["updated"][id_] = None
        usuniete, nieusuniete = [], {}
        for id_ in argumenty.get("destroy") or []:
            if self.konta.pop(id_, None) is None:
                nieusuniete[id_] = {"type": "notFound"}
            else:
                usuniete.append(id_)
        wynik["destroyed"], wynik["notDestroyed"] = usuniete, nieusuniete
        return wynik

    def _blad_nowego_konta(self, obiekt: dict[str, Any]) -> dict[str, Any] | None:
        wymagane = ("@type", "name", "domainId", "credentials", "roles", "permissions", "encryptionAtRest")
        brak = [pole for pole in wymagane if pole not in obiekt]
        if brak:
            return {"type": "invalidProperties", "properties": brak}
        if obiekt["@type"] != "User" or obiekt["domainId"] not in self.domeny:
            return {"type": "invalidProperties", "properties": ["@type", "domainId"]}
        # Listy i zbiory Stalwart przyjmuje jako obiekty JSON („0”, „1”… albo wartość → true).
        for pole in ("credentials", "aliases", "memberGroupIds", "quotas"):
            if not isinstance(obiekt.get(pole, {}), dict):
                return {"type": "invalidProperties", "properties": [pole]}
        haslo = obiekt["credentials"].get("0") or {}
        if haslo.get("@type") != "Password" or not haslo.get("secret"):
            return {"type": "invalidProperties", "properties": ["credentials"]}
        return self._blad_zmiany_konta(
            {"permissions": obiekt["permissions"], "quotas": obiekt.get("quotas", {})}
        )

    @staticmethod
    def _blad_zmiany_konta(zmiany: dict[str, Any]) -> dict[str, Any] | None:
        dozwolone = {"quotas", "permissions", "description"}
        if set(zmiany) - dozwolone:
            return {"type": "invalidPatch", "properties": sorted(set(zmiany) - dozwolone)}
        limity = zmiany.get("quotas", {})
        if not isinstance(limity, dict) or any(not isinstance(v, int) or v < 0 for v in limity.values()):
            return {"type": "invalidPatch", "properties": ["quotas"]}
        uprawnienia = zmiany.get("permissions", {"@type": "Inherit"})
        if uprawnienia.get("@type") not in ("Inherit", "Merge", "Replace"):
            return {"type": "invalidPatch", "properties": ["permissions"]}
        for pole in ("enabledPermissions", "disabledPermissions"):
            wartosc = uprawnienia.get(pole, {})
            if not isinstance(wartosc, dict) or set(wartosc) - UPRAWNIENIA:
                return {"type": "invalidPatch", "properties": [f"permissions/{pole}"]}
        return None

    def _klucze_szukaj(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        szukane = str((argumenty.get("filter") or {}).get("namespace") or "")
        return {"ids": [id_ for id_, (przestrzen, _) in self.klucze.items() if szukane in przestrzen]}

    def _klucze_pobierz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        return {
            "list": [
                {"id": id_, "namespace": self.klucze[id_][0], "key": self.klucze[id_][1]}
                for id_ in argumenty["ids"]
                if id_ in self.klucze
            ]
        }

    def _klucze_zapisz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        utworzone: dict[str, Any] = {}
        for znacznik, obiekt in (argumenty.get("create") or {}).items():
            id_ = self._nowy_id("mk")
            self.klucze[id_] = (str(obiekt["namespace"]), str(obiekt["key"]))
            utworzone[znacznik] = {"id": id_}
        usuniete = [id_ for id_ in argumenty.get("destroy") or [] if self.klucze.pop(id_, None) is not None]
        return {"created": utworzone, "destroyed": usuniete}

    def _akcje_zapisz(self, argumenty: dict[str, Any]) -> dict[str, Any]:
        utworzone: dict[str, Any] = {}
        for znacznik, obiekt in (argumenty.get("create") or {}).items():
            self.akcje.append(str(obiekt.get("@type")))
            if obiekt.get("@type") == "ReloadLookupStores":
                self.klucze_wczytane = set(self.klucze.values())
            utworzone[znacznik] = {"id": self._nowy_id("a")}
        return {"created": utworzone}

    def _hasla_aplikacji(self, konto: Konto, argumenty: dict[str, Any]) -> dict[str, Any]:
        wynik: dict[str, Any] = {"created": {}, "notCreated": {}, "destroyed": [], "notDestroyed": {}}
        for znacznik, obiekt in (argumenty.get("create") or {}).items():
            if not obiekt.get("description") or (obiekt.get("permissions") or {}).get("@type") != "Inherit":
                wynik["notCreated"][znacznik] = {"type": "invalidProperties"}
                continue
            if not isinstance(obiekt.get("allowedIps", {}), dict):
                wynik["notCreated"][znacznik] = {"type": "invalidProperties", "properties": ["allowedIps"]}
                continue
            id_ = self._nowy_id("ha")
            tajne = f"tajne-{id_}-haslo-aplikacji"
            konto.hasla_aplikacji[id_] = (str(obiekt["description"]), tajne)
            wynik["created"][znacznik] = {"id": id_, "secret": tajne}
        for id_ in argumenty.get("destroy") or []:
            if konto.hasla_aplikacji.pop(id_, None) is None:
                wynik["notDestroyed"][id_] = {"type": "notFound"}
            else:
                wynik["destroyed"].append(id_)
        return wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
