#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Ustawia rekordy DNS Danaco Nexus w strefach OVH (idempotentnie).

Rekordy: platforma/domeny/<strefa>.json (danaco-nexus.pl, nexus.mail.pl). Rekordy bez etapu to
witryna i aplikacja (danaco-nexus.pl, www, api, cloud i test → adres IPv4/IPv6 serwera);
rekordy poczty mają etap (w3a, w3b, w5) i wchodzą tylko z --etap.
Poświadczenia API OVH: /etc/danaco/secrets/api/ovh.env (OVH_ENDPOINT, OVH_AK, OVH_AS,
OVH_CK; plik z prawami 0600, więc skrypt uruchamia konto z dostępem do pliku).

Skrypt nigdy nie kasuje wszystkiego pod nazwą. A, AAAA, CNAME, MX, SRV i CAA wyrównuje
w obrębie nazwy i typu, a TXT po przedrostku wartości (v=spf1, v=DMARC1, v=DKIM1, v=STSv1,
v=TLSRPTv1) razem z typami OVH SPF, DKIM i DMARC; inne TXT pod tą nazwą zostają.

Użycie:  platforma/domeny/ustaw-dns.py [--sprawdz] [opcje]
  --sprawdz             tylko pokazuje stan i planowane zmiany, niczego nie zmienia
  --strefa STREFA       strefa (można powtórzyć); domyślnie danaco-nexus.pl
  --etap ETAP           rekordy poczty do tego etapu włącznie, bez rekordów witryny:
                        w3a|w3b|w5 (uruchomienie poczty),
                        odkrywanie (SRV, autodiscover i openpgpkey klientów poczty),
                        z58a|z58b|z58c (CAA i egzekwowanie DMARC,
                        MTA-STS — platforma/domeny/EGZEKWOWANIE-POCZTY.md)
  --ipv4 ADRES          adres rekordów {ipv4}; domyślnie 5.39.69.152 (ns341156)
  --ipv6 ADRES          adres rekordów {ipv6}; domyślnie pusty: AAAA tych nazw są usuwane
  --ttl N               TTL zakładanych i zmienianych rekordów, także już zgodnych
  --tylko-ttl N         zmienia wyłącznie TTL istniejących rekordów w zakresie
  --dkim [STREFA=]PLIK  klucz publiczny DKIM (v=DKIM1…, sam albo w wierszu strefy);
                        selektor = nazwa pliku bez rozszerzenia; bez STREFA= do każdej strefy
  --ptr IP NAZWA.       sam rekord PTR, dopiero gdy dig @dns111.ovh.net NAZWA zwraca IP
Bez parametrów: danaco-nexus.pl, rekordy witryny, adres ns341156 (5.39.69.152).

Etapy rekordów poczty (każdy najpierw z --sprawdz):
  w3a       --etap w3a   nazwy poczty (A)
  w3b       --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap w3b --dkim PLIK …,
            potem --ptr 5.39.69.152 mail.danaco-nexus.pl.
  w5        --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap w5
  odkrywanie --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap odkrywanie   (po zastosowaniu planu hosta:
            SRV pop3s, jmap, caldavs, carddavs, autodiscover oraz CNAME autodiscover i openpgpkey)
Egzekwowanie poczty (harmonogram w platforma/domeny/EGZEKWOWANIE-POCZTY.md):
  z58a      --etap z58a   CAA (Let's Encrypt, zapasowy ZeroSSL, bez wieloznacznych, iodef)
  z58b      --etap z58b   DMARC p=quarantine, nowe id MTA-STS (razem z mode: enforce w pliku polityki)
  z58c      --etap z58c   DMARC p=reject
"""

from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable
from pathlib import Path
from typing import Any, NamedTuple

KATALOG = Path(__file__).resolve().parent
STREFA = "danaco-nexus.pl"
IPV4 = "5.39.69.152"
IPV6 = ""
TTL = 3600
ETAPY = ("w3a", "w3b", "w5", "odkrywanie", "z58a", "z58b", "z58c")
TYPY = ("A", "AAAA", "CNAME", "MX", "TXT", "SRV", "CAA")
PRZEDROSTKI = ("v=spf1", "v=DMARC1", "v=DKIM1", "v=STSv1", "v=TLSRPTv1")
# Typy OVH publikowane jako TXT: SPF obok TXT z v=spf1 to dwa rekordy SPF (permerror).
ALIASY_TXT = {"SPF": "v=spf1", "DKIM": "v=DKIM1", "DMARC": "v=DMARC1"}
POLA = {"nazwa", "typ", "wartosc", "ttl", "etap", "uwaga"}
KAWALEK = re.compile(r'"((?:[^"\\]|\\.)*)"')
SERWER_DNS = "dns111.ovh.net"
PLIK_POSWIADCZEN = "/etc/danaco/secrets/api/ovh.env"
ENDPOINTY = {"ovh-eu": "https://eu.api.ovh.com/1.0"}


class BladPlanu(Exception):
    """Plik strefy, parametr albo stan strefy nie pozwala ułożyć zmian; nic nie wysłano."""


class BrakStrefy(Exception):
    """Strefy nie ma na koncie OVH (lista rekordów kończy się 404)."""


class Klucz(NamedTuple):
    """Rekordy wyrównywane razem: nazwa i typ, dla TXT także przedrostek wartości."""

    nazwa: str
    typ: str
    przedrostek: str = ""


class Cel(NamedTuple):
    wartosc: str
    ttl: int | None


class Operacja(NamedTuple):
    metoda: str
    rekord: dict[str, Any]
    tresc: dict[str, Any]


def poswiadczenia() -> dict[str, str]:
    wartosci = {}
    with open(PLIK_POSWIADCZEN, encoding="utf-8") as plik:
        for wiersz in plik:
            wiersz = wiersz.strip()
            if wiersz and not wiersz.startswith("#") and "=" in wiersz:
                klucz, wartosc = wiersz.split("=", 1)
                wartosci[klucz.strip()] = wartosc.strip().strip('"')
    return wartosci


class Ovh:
    def __init__(self) -> None:
        dane = poswiadczenia()
        self.url = ENDPOINTY.get(dane["OVH_ENDPOINT"], dane["OVH_ENDPOINT"])
        self.ak, self.as_, self.ck = dane["OVH_AK"], dane["OVH_AS"], dane["OVH_CK"]

    def __call__(self, metoda: str, sciezka: str, tresc: object | None = None) -> Any:
        adres = self.url + sciezka
        cialo = json.dumps(tresc) if tresc is not None else ""
        with urllib.request.urlopen(self.url + "/auth/time", timeout=20) as odpowiedz:
            czas = odpowiedz.read().decode().strip()
        podpis = f"{self.as_}+{self.ck}+{metoda}+{adres}+{cialo}+{czas}"
        naglowki = {
            "X-Ovh-Application": self.ak,
            "X-Ovh-Consumer": self.ck,
            "X-Ovh-Timestamp": czas,
            "X-Ovh-Signature": "$1$" + hashlib.sha1(podpis.encode()).hexdigest(),
            "Content-Type": "application/json",
        }
        ladunek = cialo.encode() or None
        zadanie = urllib.request.Request(adres, ladunek, naglowki, method=metoda)
        with urllib.request.urlopen(zadanie, timeout=30) as odpowiedz:
            surowe = odpowiedz.read()
        return json.loads(surowe) if surowe else None


def jako_adres(tekst: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    try:
        return ipaddress.ip_address(tekst.strip())
    except ValueError:
        return None


def kawalki(tekst: str) -> str:
    """Napisy w cudzysłowach sklejone w jeden, jak TXT w pliku strefy: "…" "…"."""
    return "".join(re.sub(r"\\(.)", r"\1", k) for k in KAWALEK.findall(tekst))


def tekst_txt(cel: str) -> str:
    """Treść TXT: OVH oddaje ją w cudzysłowach, długą (klucz DKIM) w kilku kawałkach."""
    return kawalki(cel) if cel.lstrip().startswith('"') else cel.strip()


def przedrostek(tekst: str) -> str | None:
    """Zarządzany przedrostek TXT bez względu na wielkość liter; v=spf10 to nie v=spf1."""
    for znany in PRZEDROSTKI:
        dalej = tekst[len(znany) : len(znany) + 1]
        if tekst[: len(znany)].lower() == znany.lower() and dalej in ("", " ", ";"):
            return znany
    return None


def porownywalna(typ: str, wartosc: str) -> str:
    if typ == "TXT":
        return tekst_txt(wartosc)
    if typ in ("A", "AAAA"):
        adres = jako_adres(wartosc)
        return str(adres) if adres else wartosc.strip()
    return " ".join(wartosc.split()).lower()


def klucz_rekordu(rekord: dict[str, Any]) -> Klucz:
    """Klucz rekordu z API: nazwa porównywana dokładnie (filtr subDomain to ILIKE)."""
    nazwa = str(rekord.get("subDomain") or "").lower()
    typ = str(rekord["fieldType"])
    if typ in ALIASY_TXT:
        return Klucz(nazwa, "TXT", ALIASY_TXT[typ])
    if typ == "TXT":
        tekst = tekst_txt(str(rekord["target"]))
        return Klucz(nazwa, typ, przedrostek(tekst) or tekst)
    return Klucz(nazwa, typ)


def klucz_celu(strefa: str, typ: str, nazwa: str, wartosc: str) -> Klucz:
    opis = f"{strefa}: {nazwa or '@'} {typ} {wartosc}"
    if "{" in nazwa + wartosc:
        raise BladPlanu(f"{opis} — nieznany znacznik")
    wersja = {"A": 4, "AAAA": 6}.get(typ)
    adres = jako_adres(wartosc)
    if wartosc and wersja and (adres is None or adres.version != wersja):
        raise BladPlanu(f"{opis} — to nie adres IPv{wersja}")
    if typ == "TXT":
        return Klucz(nazwa.lower(), typ, przedrostek(wartosc) or wartosc)
    return Klucz(nazwa.lower(), typ)


def wczytaj_strefe(strefa: str) -> list[dict[str, Any]]:
    """Rekordy z platforma/domeny/<strefa>.json; błąd w pliku zatrzymuje skrypt przed zmianami."""
    plik = KATALOG / f"{strefa}.json"
    try:
        dane = json.loads(plik.read_text(encoding="utf-8"))
    except (OSError, ValueError) as blad:
        raise BladPlanu(f"{plik}: {blad}") from None
    if (
        not isinstance(dane, dict)
        or dane.get("strefa") != strefa
        or not isinstance(dane.get("rekordy"), list)
    ):
        raise BladPlanu(f"{plik}: potrzebne pole strefa = {strefa} i lista rekordy")
    rekordy: list[dict[str, Any]] = dane["rekordy"]
    for rekord in rekordy:
        ttl = rekord.get("ttl")
        if (
            set(rekord) - POLA
            or not {"nazwa", "typ", "wartosc"} <= set(rekord)
            or rekord["typ"] not in TYPY
            or rekord.get("etap", ETAPY[0]) not in ETAPY
            or not (ttl is None or (isinstance(ttl, int) and ttl > 0))
        ):
            raise BladPlanu(f"{plik}: niepoprawny rekord {rekord}")
    return rekordy


def wczytaj_dkim(
    argumenty: list[str],
    strefy: list[str],
) -> dict[str, list[tuple[str, str]]]:
    """--dkim [STREFA=]PLIK → strefa: [(selektor, wartość v=DKIM1…)]."""
    wynik: dict[str, list[tuple[str, str]]] = {strefa: [] for strefa in strefy}
    for argument in argumenty:
        strefa, rownosc, sciezka = argument.partition("=")
        if not rownosc or "/" in strefa:
            strefa, sciezka = "", argument
        if strefa and strefa not in wynik:
            raise BladPlanu(f"--dkim {argument}: strefy {strefa} nie ma w --strefa")
        plik = Path(sciezka)
        selektor = plik.stem.lower()
        if not re.fullmatch(r"[a-z0-9]([a-z0-9-]*[a-z0-9])?", selektor):
            raise BladPlanu(f"--dkim {argument}: {selektor!r} to nie etykieta DNS")
        try:
            tresc = plik.read_text(encoding="utf-8")
        except OSError as blad:
            raise BladPlanu(f"--dkim {argument}: {blad}") from None
        wartosc = kawalki(tresc) if '"' in tresc else tresc.strip()
        if przedrostek(wartosc) != "v=DKIM1":
            raise BladPlanu(f"--dkim {argument}: wartość nie zaczyna się od v=DKIM1")
        for cel in [strefa] if strefa else strefy:
            wynik[cel].append((selektor, wartosc))
    return wynik


def cele_strefy(
    strefa: str,
    etap: str | None,
    znaczniki: dict[str, str],
    dkim: list[tuple[str, str]],
) -> tuple[dict[Klucz, list[Cel]], list[str]]:
    """Klucz → rekordy docelowe w zakresie; przy tym samym kluczu wygrywa późniejszy etap."""
    koniec = ETAPY.index(etap) if etap else -1
    wybrane: dict[Klucz, tuple[int, list[Cel]]] = {}
    uwagi = []
    for rekord in wczytaj_strefe(strefa):
        poziom = ETAPY.index(rekord["etap"]) if "etap" in rekord else -1
        if (poziom < 0) != (etap is None) or poziom > koniec:
            continue
        typ, nazwa, wartosc = rekord["typ"], rekord["nazwa"], rekord["wartosc"]
        if wartosc == "{dkim}":
            pary = [(nazwa.replace("{selektor}", sel), jawny) for sel, jawny in dkim]
            if not pary:
                uwagi.append(f"POMIJAM {nazwa} TXT v=DKIM1: brak --dkim dla {strefa}")
        else:
            pary = [(nazwa, znaczniki.get(wartosc, wartosc))]
        for nazwa_rekordu, wartosc_rekordu in pary:
            klucz = klucz_celu(strefa, typ, nazwa_rekordu, wartosc_rekordu)
            if klucz not in wybrane or wybrane[klucz][0] < poziom:
                wybrane[klucz] = (poziom, [])
            cele = wybrane[klucz][1]
            znane = {"", *(cel.wartosc for cel in cele)}
            if wybrane[klucz][0] == poziom and wartosc_rekordu not in znane:
                cele.append(Cel(wartosc_rekordu, rekord.get("ttl")))
    for klucz, (_, cele) in wybrane.items():
        if klucz.przedrostek in PRZEDROSTKI and len(cele) > 1:
            pod = klucz.nazwa or "@"
            raise BladPlanu(f"{strefa}: dwa rekordy {klucz.przedrostek} pod {pod}")
    return {klucz: cele for klucz, (_, cele) in wybrane.items()}, uwagi


def operacje_klucza(
    klucz: Klucz, obecne: list[dict[str, Any]], docelowe: list[Cel], ttl: int | None
) -> list[Operacja]:
    """Zgodne zostają, inne tego typu zmienia PUT, reszta znika, brakujące dochodzą."""
    operacje = []
    wolne = list(obecne)
    brakujace = []
    for cel in docelowe:
        wzor = porownywalna(klucz.typ, cel.wartosc)
        zgodne = [r for r in wolne if porownywalna(klucz.typ, str(r["target"])) == wzor]
        zgodny = zgodne[0] if zgodne else None
        if zgodny is None:
            brakujace.append(cel)
            continue
        wolne.remove(zgodny)
        wymagany = ttl or cel.ttl
        if wymagany and zgodny.get("ttl") != wymagany:
            operacje.append(Operacja("PUT", zgodny, {"ttl": wymagany}))
    for cel in brakujace:
        tresc = {"target": cel.wartosc, "ttl": ttl or cel.ttl or TTL}
        # Typu rekordu API nie zmienia: SPF z panelu OVH znika, a TXT powstaje od nowa.
        do_zmiany = next((r for r in wolne if r["fieldType"] == klucz.typ), None)
        if do_zmiany is None:
            nowy = {"fieldType": klucz.typ, "subDomain": klucz.nazwa, **tresc}
            operacje.append(Operacja("POST", {}, nowy))
        else:
            wolne.remove(do_zmiany)
            operacje.append(Operacja("PUT", do_zmiany, tresc))
    operacje += [Operacja("DELETE", rekord, {}) for rekord in wolne]
    return operacje


def skrot(tekst: str) -> str:
    return tekst if len(tekst) <= 72 else f"{tekst[:60]}…({len(tekst)} zn.)"


def opis(
    klucz: Klucz,
    obecne: list[dict[str, Any]],
    docelowe: list[Cel],
    operacje: list[Operacja],
) -> list[str]:
    etykieta = f"{klucz.nazwa or '@'} {klucz.typ}"
    if klucz.przedrostek in PRZEDROSTKI:
        etykieta += f" {klucz.przedrostek}"
    stare = [skrot(porownywalna(klucz.typ, str(r["target"]))) for r in obecne]
    if not operacje:
        return [f"OK      {etykieta} → {', '.join(stare) or '(brak)'}"]
    wiersze = []
    if any(op.metoda != "PUT" or "target" in op.tresc for op in operacje):
        nowe = [skrot(cel.wartosc) for cel in docelowe]
        wiersze.append(f"ZMIANA  {etykieta}: {stare} → {nowe}")
    ttl = [op for op in operacje if op.metoda == "PUT" and "target" not in op.tresc]
    if ttl:
        bylo = ", ".join(sorted({str(op.rekord.get("ttl")) for op in ttl}))
        wiersze.append(f"TTL     {etykieta}: {bylo} → {ttl[0].tresc['ttl']}")
    return wiersze


def sprawdz_cname(
    strefa: str,
    istniejace: list[dict[str, Any]],
    operacje: list[Operacja],
    nazwy: set[str],
) -> None:
    """CNAME nie stoi obok innych rekordów; OVH odrzuciłby zmianę w połowie biegu."""
    usuwane = {op.rekord["id"] for op in operacje if op.metoda == "DELETE"}
    typy: dict[str, list[str]] = {nazwa: [] for nazwa in nazwy}
    for rekord in istniejace:
        nazwa = str(rekord.get("subDomain") or "").lower()
        if nazwa in typy and rekord["id"] not in usuwane:
            typy[nazwa].append(str(rekord["fieldType"]))
    for op in operacje:
        if op.metoda == "POST":
            typy[op.tresc["subDomain"]].append(op.tresc["fieldType"])
    for nazwa, lista in typy.items():
        if "CNAME" in lista and len(lista) > 1:
            raise BladPlanu(
                f"{strefa}: pod {nazwa or '@'} zostałby CNAME obok innych rekordów "
                f"({', '.join(sorted(lista))}) — popraw strefę ręcznie"
            )


def zaplanuj(
    api: Callable[..., Any],
    strefa: str,
    cele: dict[Klucz, list[Cel]],
    ttl: int | None,
    tylko_ttl: int | None,
) -> tuple[list[str], list[Operacja], int]:
    """Wiersze do wypisania, operacje i liczba zmienianych kluczy — bez żadnego zapisu."""
    if not cele:
        return ["BRAK    rekordów tej strefy w wybranym zakresie (--etap)"], [], 0
    sciezka = f"/domain/zone/{strefa}/record"
    try:
        identyfikatory = api("GET", sciezka)
    except urllib.error.HTTPError as blad:
        if blad.code == 404:
            raise BrakStrefy(strefa) from None
        raise
    istniejace = [api("GET", f"{sciezka}/{i}") for i in identyfikatory]
    obecne: dict[Klucz, list[dict[str, Any]]] = {klucz: [] for klucz in cele}
    for rekord in istniejace:
        klucz = klucz_rekordu(rekord)
        if klucz in obecne:
            obecne[klucz].append(rekord)
    wiersze, operacje, zmienione = [], [], 0
    for klucz, docelowe in cele.items():
        if tylko_ttl:
            wlasne = [
                Operacja("PUT", rekord, {"ttl": tylko_ttl})
                for rekord in obecne[klucz]
                if rekord.get("ttl") != tylko_ttl
            ]
        else:
            wlasne = operacje_klucza(klucz, obecne[klucz], docelowe, ttl)
        wiersze += opis(klucz, obecne[klucz], docelowe, wlasne)
        operacje += wlasne
        zmienione += bool(wlasne)
    sprawdz_cname(strefa, istniejace, operacje, {klucz.nazwa for klucz in cele})
    return wiersze, operacje, zmienione


def wykonaj(api: Callable[..., Any], strefa: str, operacje: list[Operacja]) -> None:
    """Kasowanie, zmiany, nowe rekordy i jedno odświeżenie strefy na końcu."""
    kolejnosc = ("DELETE", "PUT", "POST")
    for op in sorted(operacje, key=lambda op: kolejnosc.index(op.metoda)):
        if op.metoda == "POST":
            api("POST", f"/domain/zone/{strefa}/record", op.tresc)
        else:
            sciezka = f"/domain/zone/{strefa}/record/{op.rekord['id']}"
            api(op.metoda, sciezka, op.tresc or None)
    api("POST", f"/domain/zone/{strefa}/refresh")


def adresy_z_dns(nazwa: str, typ: str) -> set[Any]:
    """Adresy, które serwer DNS OVH strefy podaje dla nazwy (dig +short +norec)."""
    polecenie = ["dig", "+short", "+norec", f"@{SERWER_DNS}", nazwa, typ]
    try:
        wynik = subprocess.run(
            polecenie,
            capture_output=True,
            text=True,
            timeout=30,
            check=True,
        )
    except (OSError, subprocess.SubprocessError) as blad:
        raise BladPlanu(f"{' '.join(polecenie)}: {blad}") from None
    return {adres for slowo in wynik.stdout.split() if (adres := jako_adres(slowo))}


def ustaw_ptr(
    api: Callable[..., Any],
    ip: str,
    nazwa: str,
    tylko_sprawdz: bool,
    rozwiaz: Callable[[str, str], set[Any]],
) -> int:
    """PTR przez POST /ip/{blok}/reverse; OVH przyjmuje go, gdy nazwa wskazuje ten adres."""
    adres = ipaddress.ip_address(ip)
    dlugosc = 32 if adres.version == 4 else 64
    blok = ipaddress.ip_network(f"{adres}/{dlugosc}", strict=False)
    sciezka = f"/ip/{urllib.parse.quote(str(blok), safe='')}/reverse"
    try:
        obecny = str(api("GET", f"{sciezka}/{adres}").get("reverse") or "")
    except urllib.error.HTTPError as blad:
        if blad.code != 404:
            raise
        obecny = ""
    if obecny.lower().rstrip(".") == nazwa.rstrip("."):
        print(f"OK      PTR {adres} → {nazwa}")
        return 0
    typ = "A" if adres.version == 4 else "AAAA"
    znalezione = rozwiaz(nazwa, typ)
    if adres not in znalezione:
        wynik = ", ".join(sorted(map(str, znalezione))) or "nic"
        print(f"CZEKA   PTR {adres}: dig @{SERWER_DNS} {nazwa} {typ} zwraca {wynik}")
        return 2
    print(f"ZMIANA  PTR {adres}: {obecny or '(brak)'} → {nazwa}")
    if not tylko_sprawdz:
        api("POST", sciezka, {"ipReverse": str(adres), "reverse": nazwa})
        print(f"Ustawiono PTR {adres} → {nazwa}.")
    return 0


def adres_ip(wersja: int, pusty: bool = False) -> Callable[[str], str]:
    def sprawdz(tekst: str) -> str:
        if pusty and not tekst:
            return ""
        adres = jako_adres(tekst)
        if adres is None or adres.version != wersja:
            raise argparse.ArgumentTypeError(f"to nie adres IPv{wersja}: {tekst}")
        return str(adres)

    return sprawdz


def dodatnia(tekst: str) -> int:
    if not tekst.isdigit() or int(tekst) <= 0:
        raise argparse.ArgumentTypeError(f"TTL to dodatnia liczba sekund: {tekst}")
    return int(tekst)


def parser() -> argparse.ArgumentParser:
    polecenia = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    polecenia.add_argument("--sprawdz", action="store_true", help="niczego nie zmienia")
    polecenia.add_argument(
        "--strefa",
        action="append",
        choices=sorted(plik.stem for plik in KATALOG.glob("*.json")),
        help=f"strefa z platforma/domeny/<strefa>.json, domyślnie {STREFA}",
    )
    polecenia.add_argument("--etap", choices=ETAPY, help="rekordy poczty do etapu")
    polecenia.add_argument("--ipv4", type=adres_ip(4), help=f"domyślnie {IPV4}")
    polecenia.add_argument(
        "--ipv6",
        type=adres_ip(6, pusty=True),
        help="domyślnie pusty: bez AAAA",
    )
    ttl = polecenia.add_mutually_exclusive_group()
    ttl.add_argument("--ttl", type=dodatnia, help="TTL zmian, także zgodnych rekordów")
    ttl.add_argument("--tylko-ttl", type=dodatnia, metavar="N", help="tylko TTL")
    polecenia.add_argument("--dkim", action="append", default=[], metavar="PLIK")
    polecenia.add_argument("--ptr", nargs=2, metavar=("IP", "NAZWA."), help="PTR")
    return polecenia


def main(
    argv: list[str] | None = None,
    api: Callable[..., Any] | None = None,
    rozwiaz: Callable[[str, str], set[Any]] = adresy_z_dns,
) -> int:
    polecenia = parser()
    args = polecenia.parse_args(argv)
    strefowe = (args.strefa, args.etap, args.ipv4, args.ipv6, args.ttl, args.tylko_ttl)
    if args.ptr and (args.dkim or any(opcja is not None for opcja in strefowe)):
        polecenia.error("--ptr działa osobno, najwyżej z --sprawdz")
    if args.ptr:
        ip, nazwa = args.ptr
        if not jako_adres(ip) or not re.fullmatch(r"([a-z0-9-]+\.)+", nazwa):
            polecenia.error("--ptr IP NAZWA.: nazwa małymi literami, z kropką")
    if args.etap and (args.ipv4 is not None or args.ipv6 is not None):
        polecenia.error("--ipv4 i --ipv6 dotyczą rekordów witryny, czyli bez --etap")
    if args.dkim and not args.etap:
        polecenia.error("--dkim dotyczy rekordów poczty, czyli z --etap")
    znaczniki = {
        "{ipv4}": IPV4 if args.ipv4 is None else args.ipv4,
        "{ipv6}": IPV6 if args.ipv6 is None else args.ipv6,
    }
    strefy = list(dict.fromkeys(args.strefa or [STREFA]))
    try:
        if args.ptr:
            return ustaw_ptr(api or Ovh(), *args.ptr, args.sprawdz, rozwiaz)
        dkim = wczytaj_dkim(args.dkim, strefy)
        cele = {s: cele_strefy(s, args.etap, znaczniki, dkim[s]) for s in strefy}
        api = api or Ovh()
        tryb_ttl = (args.ttl, args.tylko_ttl)
        plany = {s: zaplanuj(api, s, cele[s][0], *tryb_ttl) for s in strefy}
    except BrakStrefy as blad:
        print(
            f"Strefy {blad} nie ma jeszcze na koncie OVH "
            "(domena nie jest zarejestrowana lub nie używa DNS OVH)."
        )
        return 2
    except BladPlanu as blad:
        print(f"Błąd: {blad}", file=sys.stderr)
        return 2
    for strefa in strefy:
        print(f"Strefa {strefa}")
        for wiersz in cele[strefa][1] + plany[strefa][0]:
            print(wiersz)
    if args.sprawdz:
        razem = sum(plan[2] for plan in plany.values())
        print(f"Tryb --sprawdz: {razem} zmian do wprowadzenia, niczego nie zmieniono.")
        return 0
    for strefa, (_, operacje, zmienione) in plany.items():
        if operacje:
            wykonaj(api, strefa, operacje)
            print(f"Odświeżono strefę {strefa} ({zmienione} zmian).")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except urllib.error.HTTPError as blad:
        tresc = blad.read().decode()[:300]
        print(f"Błąd API OVH {blad.code}: {tresc}", file=sys.stderr)
        raise SystemExit(1) from None
