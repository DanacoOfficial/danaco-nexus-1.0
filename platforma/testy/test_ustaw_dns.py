# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""platforma/domeny/ustaw-dns.py na atrapie API OVH: bez sieci, bez poświadczeń i bez dig.

Strefy w atrapie odtwarzają stan z 28.09.2026 (dig @dns111.ovh.net): witryna na starym serwerze,
poczta i SPF domyślne OVH, pod wierzchołkiem TXT „1|www…”, pod www TXT „3|welcome”, ftp jako CNAME.
"""

from __future__ import annotations

import contextlib
import email.message
import importlib.util
import io
import ipaddress
import json
import re
import tempfile
import urllib.error
import urllib.parse
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "domeny" / "ustaw-dns.py"
STARY_IPV4 = "193.70.46.37"
STARY_IPV6 = "2001:41d0:303:c25::"
NOWY_IPV4 = "5.39.69.152"
POCZTA = "mail.danaco-nexus.pl."
WITRYNA = (
    "",
    "www",
    "api",
    "cloud",
    "test",
    "app",
    "test-app",
    "nexus",
    "one",
    "poczta",
    "test-nexus",
    "test-one",
    "test-poczta",
)
ADRESY = ("A", "AAAA")
POZA_WITRYNA = [
    ("", "MX", "1 mx1.mail.ovh.net."),
    ("", "MX", "5 mx2.mail.ovh.net."),
    ("", "MX", "100 mx3.mail.ovh.net."),
    ("", "TXT", '"1|www.danaco-nexus.pl"'),
    ("", "TXT", '"v=spf1 include:mx.ovh.com -all"'),
    ("www", "TXT", '"3|welcome"'),
    ("ftp", "CNAME", "danaco-nexus.pl."),
    ("", "NS", "dns111.ovh.net."),
    ("", "NS", "ns111.ovh.net."),
    # Własność domeny w Google Search Console (Z1 planu SEO) — rekord zarządzany z pliku strefy,
    # więc jak rekordy witryny dostaje TTL z --ttl / --tylko-ttl.
    ("", "TXT", '"google-site-verification=taapWot8kUp_ED31l5prTwZO6axFihPBKgE45NlMHHI"'),
]


def _zarzadzany(rekord: tuple) -> bool:
    """Rekord, który skrypt wyrównuje w strefie danaco-nexus.pl bez etapu: A/AAAA witryny i TXT Google."""
    return rekord[1] in ADRESY or (rekord[1] == "TXT" and rekord[2].startswith("google-site-verification="))


#: Strefa przed G4: witryna na starym serwerze, z AAAA.
PRZED_G4 = [
    *[(nazwa, "A", STARY_IPV4) for nazwa in WITRYNA],
    *[(nazwa, "AAAA", STARY_IPV6) for nazwa in WITRYNA],
    *POZA_WITRYNA,
]
#: Strefa dziś (po G4): witryna na ns341156, bez AAAA.
DZIS = [*[(nazwa, "A", NOWY_IPV4) for nazwa in WITRYNA], *POZA_WITRYNA]
MAIL_PL = [
    ("", "A", "213.186.33.5"),
    ("", "MX", "1 mx1.mail.ovh.net."),
    ("", "MX", "5 mx2.mail.ovh.net."),
    ("", "MX", "100 mx3.mail.ovh.net."),
    ("", "TXT", '"1|www.nexus.mail.pl"'),
    ("", "SPF", '"v=spf1 include:mx.ovh.com -all"'),
    ("www", "A", "213.186.33.5"),
    ("www", "TXT", '"3|welcome"'),
    ("ftp", "CNAME", "nexus.mail.pl."),
]


def _zaladuj():
    spec = importlib.util.spec_from_file_location("ustaw_dns", SKRYPT)
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


ustaw_dns = _zaladuj()


def _like(wzorzec: str, tekst: str, bez_wielkosci: bool) -> bool:
    """Filtr listy rekordów OVH: fieldType jak LIKE, subDomain jak ILIKE („_” i „%” wieloznaczne)."""
    wyrazenie = "".join({"_": ".", "%": ".*"}.get(znak, re.escape(znak)) for znak in wzorzec)
    return re.fullmatch(wyrazenie, tekst, re.IGNORECASE if bez_wielkosci else 0) is not None


def _blad(sciezka: str, kod: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError(sciezka, kod, "brak", email.message.Message(), io.BytesIO(b"{}"))


class AtrapaOvh:
    """Strefy i PTR w pamięci pod ścieżkami API OVH; zapisuje każde wywołanie."""

    def __init__(self, strefy: dict[str, list[tuple]], odwrotne: dict[str, str] | None = None) -> None:
        self.strefy: dict[str, dict[int, dict]] = {strefa: {} for strefa in strefy}
        self.kolejny = 100
        for strefa, rekordy in strefy.items():
            for nazwa, typ, cel, *ttl in rekordy:
                pola = {"fieldType": typ, "subDomain": nazwa, "target": cel, "ttl": ttl[0] if ttl else 3600}
                self._zaloz(strefa, pola)
        self.odwrotne = dict(odwrotne or {})
        self.wywolania: list[tuple[str, str, object]] = []

    def _zaloz(self, strefa: str, pola: dict) -> dict:
        self.kolejny += 1
        rekord = {"id": self.kolejny, "zone": strefa, **pola}
        self.strefy[strefa][self.kolejny] = rekord
        return rekord

    def zmiany(self) -> list[tuple[str, str, object]]:
        return [wywolanie for wywolanie in self.wywolania if wywolanie[0] != "GET"]

    def rekordy(self, strefa: str) -> list[dict]:
        return list(self.strefy[strefa].values())

    def __call__(self, metoda: str, sciezka: str, tresc: object = None) -> object:
        self.wywolania.append((metoda, sciezka, tresc))
        adres = urllib.parse.urlsplit(sciezka)
        czesci = [urllib.parse.unquote(czesc) for czesc in adres.path.strip("/").split("/")]
        if czesci[0] == "ip":
            return self._ptr(metoda, czesci, tresc)
        if czesci == ["domain", "zone"]:
            return sorted(self.strefy)
        if czesci[2] not in self.strefy:
            raise _blad(sciezka, 404)
        strefa, rekordy = czesci[2], self.strefy[czesci[2]]
        if czesci[3:] == ["refresh"] and metoda == "POST":
            return None
        if czesci[3:] == ["record"] and metoda == "GET":
            filtry = urllib.parse.parse_qs(adres.query, keep_blank_values=True)
            return [
                numer
                for numer, rekord in rekordy.items()
                if all(_like(wzor[0], rekord[pole], pole == "subDomain") for pole, wzor in filtry.items())
            ]
        if czesci[3:] == ["record"] and metoda == "POST":
            assert isinstance(tresc, dict) and {"fieldType", "target"} <= set(tresc)
            return dict(self._zaloz(strefa, {"subDomain": "", "ttl": 0, **tresc}))
        rekord = rekordy.get(int(czesci[4]))
        if rekord is None:
            raise _blad(sciezka, 404)
        if metoda == "GET":
            return dict(rekord)
        if metoda == "PUT":
            # RecordUpdate API OVH ma tylko subDomain, target i ttl: typu rekordu nie da się zmienić.
            assert isinstance(tresc, dict) and set(tresc) <= {"subDomain", "target", "ttl"}
            rekord.update(tresc)
        else:
            assert metoda == "DELETE" and tresc is None
            del rekordy[rekord["id"]]
        return None

    def _ptr(self, metoda: str, czesci: list[str], tresc: object) -> object:
        blok = ipaddress.ip_network(czesci[1])
        if metoda == "GET":
            if czesci[3] not in self.odwrotne:
                raise _blad("/".join(czesci), 404)
            return {"ipReverse": czesci[3], "reverse": self.odwrotne[czesci[3]]}
        assert metoda == "POST" and czesci[2:] == ["reverse"] and isinstance(tresc, dict)
        assert ipaddress.ip_address(tresc["ipReverse"]) in blok
        self.odwrotne[tresc["ipReverse"]] = tresc["reverse"]
        return dict(tresc)


def _bez_dig(nazwa: str, typ: str) -> set:
    raise AssertionError(f"test nie pyta DNS: {nazwa} {typ}")


def _uruchom(atrapa: AtrapaOvh, *argumenty: str, rozwiaz=_bez_dig) -> tuple[int, str]:
    wyjscie = io.StringIO()
    with contextlib.redirect_stdout(wyjscie), contextlib.redirect_stderr(wyjscie):
        kod = ustaw_dns.main(list(argumenty), api=atrapa, rozwiaz=rozwiaz)
    return kod, wyjscie.getvalue()


def _stan(atrapa: AtrapaOvh, strefa: str) -> list[tuple]:
    """Rekordy strefy bez identyfikatorów: nazwa, typ, treść (TXT bez cudzysłowów), TTL."""
    return sorted(
        (r["subDomain"], r["fieldType"], ustaw_dns.tekst_txt(r["target"]), r["ttl"])
        for r in atrapa.rekordy(strefa)
    )


def test_bez_parametrow_zgodna_strefa_zostaje_bez_zmian() -> None:
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS})

    kod, wyjscie = _uruchom(atrapa)

    assert kod == 0
    assert atrapa.zmiany() == []
    assert wyjscie.count("OK      ") == 2 * len(WITRYNA) + 1  # A i AAAA każdej nazwy + TXT Google
    assert f"OK      www A → {NOWY_IPV4}" in wyjscie
    assert "OK      www AAAA → (brak)" in wyjscie


def test_bez_parametrow_poprawia_witryne_na_adres_nowego_serwera() -> None:
    """Rozjazd A/AAAA witryny: rekord zgodny zostaje (z własnym TTL), ten sam rekord zmienia PUT
    z TTL 3600, nadmiarowe znikają, a AAAA bez adresu IPv6 jest usuwane."""
    rozjazd = {("", "A"), ("www", "A"), ("test", "A")}
    strefa = [rekord for rekord in DZIS if rekord[:2] not in rozjazd]
    strefa += [
        ("", "A", NOWY_IPV4, 7200),
        ("www", "A", "192.0.2.1", 600),
        ("cloud", "AAAA", "2001:db8::1"),
        ("test", "A", "192.0.2.2"),
        ("test", "A", "192.0.2.3"),
    ]
    atrapa = AtrapaOvh({"danaco-nexus.pl": strefa})
    reszta = [r for r in _stan(atrapa, "danaco-nexus.pl") if r[1] not in ADRESY]

    kod, wyjscie = _uruchom(atrapa)

    assert kod == 0
    assert wyjscie.count("ZMIANA") == 3
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r for r in stan if r[1] not in ADRESY] == reszta
    oczekiwane = [("", "A", NOWY_IPV4, 7200)]
    oczekiwane += [(nazwa, "A", NOWY_IPV4, 3600) for nazwa in WITRYNA[1:]]
    assert [r for r in stan if r[1] in ADRESY] == sorted(oczekiwane)
    assert atrapa.zmiany()[-1] == ("POST", "/domain/zone/danaco-nexus.pl/refresh", None)
    wyslane = len(atrapa.zmiany())
    assert _uruchom(atrapa)[0] == 0
    assert len(atrapa.zmiany()) == wyslane


def test_spf_podmieniany_a_nie_dublowany() -> None:
    """Stary SPF jako TXT, jako typ OVH SPF albo oba naraz — po biegu jest jeden, nowy, typu TXT."""
    warianty = (
        [("", "TXT", '"v=spf1 include:mx.ovh.com -all"')],
        [("", "SPF", '"v=spf1 include:mx.ovh.com -all"')],
        [("", "TXT", "v=spf1 include:mx.ovh.com -all"), ("", "SPF", '"v=spf1 include:mx.ovh.com ~all"')],
    )
    for stary_spf in warianty:
        atrapa = AtrapaOvh({"danaco-nexus.pl": [r for r in DZIS if "v=spf1" not in r[2]] + stary_spf})

        kod, wyjscie = _uruchom(atrapa, "--etap", "w3b")

        assert kod == 0, wyjscie
        spf = [r for r in _stan(atrapa, "danaco-nexus.pl") if r[0] == "" and r[2].startswith("v=spf1")]
        assert spf == [("", "TXT", "v=spf1 ip4:5.39.69.152 -all", 3600)], stary_spf
        assert "POMIJAM {selektor}._domainkey TXT v=DKIM1" in wyjscie
        wyslane = len(atrapa.zmiany())
        assert _uruchom(atrapa, "--etap", "w3b")[0] == 0
        assert len(atrapa.zmiany()) == wyslane


def test_txt_pod_wierzcholkiem_nietkniety() -> None:
    """„1|www.danaco-nexus.pl” pod wierzchołkiem i „3|welcome” pod www przeżywają każdy tryb."""
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS})
    obce = {
        r["id"]: dict(r)
        for r in atrapa.rekordy("danaco-nexus.pl")
        if r["target"] in ('"1|www.danaco-nexus.pl"', '"3|welcome"')
    }
    biegi = (
        [],
        ["--ttl", "300"],
        ["--tylko-ttl", "600"],
        ["--etap", "w3b"],
        ["--etap", "w5", "--ttl", "900"],
        ["--ipv4", NOWY_IPV4, "--ipv6", ""],
    )
    for argumenty in biegi:
        assert _uruchom(atrapa, *argumenty)[0] == 0

    assert len(obce) == 2
    assert {numer: atrapa.strefy["danaco-nexus.pl"].get(numer) for numer in obce} == obce
    sciezki = [sciezka for _, sciezka, _ in atrapa.zmiany()]
    assert not [s for s in sciezki if any(s.endswith(f"/record/{numer}") for numer in obce)]


def test_poddomena_dmarc_nie_lapie_innych_nazw() -> None:
    """Filtr subDomain w API to ILIKE: „_dmarc” łapie też „xdmarc” i „Admarc”; skrypt ich nie rusza."""
    obce = [
        ("xdmarc", "TXT", '"v=DMARC1; p=reject"'),
        ("Admarc", "DMARC", "v=DMARC1; p=quarantine"),
        ("_dmarc2", "TXT", '"v=DMARC1; p=reject"'),
    ]
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS + obce})
    trafione = atrapa("GET", "/domain/zone/danaco-nexus.pl/record?subDomain=_dmarc")
    assert sorted(atrapa.strefy["danaco-nexus.pl"][numer]["subDomain"] for numer in trafione) == [
        "Admarc",
        "xdmarc",
    ]
    przed = {r["id"]: dict(r) for r in atrapa.rekordy("danaco-nexus.pl") if "dmarc" in r["subDomain"].lower()}

    kod, _ = _uruchom(atrapa, "--etap", "w3b")

    assert kod == 0
    assert {numer: atrapa.strefy["danaco-nexus.pl"].get(numer) for numer in przed} == przed
    dmarc = [r[1:3] for r in _stan(atrapa, "danaco-nexus.pl") if r[0] == "_dmarc"]
    assert dmarc == [("TXT", "v=DMARC1; p=none; adkim=s; aspf=s")]


def test_ttl_zmienia_ttl_rekordu_o_zgodnej_wartosci() -> None:
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS})

    kod, wyjscie = _uruchom(atrapa, "--ttl", "300")

    assert kod == 0
    assert "ZMIANA" not in wyjscie
    assert "TTL     www A: 3600 → 300" in wyjscie
    zmiany = atrapa.zmiany()
    # A każdej nazwy witryny i TXT Google (AAAA brak — bez adresu IPv6 nie istnieją).
    zmiany_ttl = [(metoda, tresc) for metoda, _, tresc in zmiany[:-1]]
    assert zmiany_ttl == [("PUT", {"ttl": 300})] * (len(WITRYNA) + 1)
    assert zmiany[-1] == ("POST", "/domain/zone/danaco-nexus.pl/refresh", None)
    stan = _stan(atrapa, "danaco-nexus.pl")
    oczekiwane = [(nazwa, "A", NOWY_IPV4, 300) for nazwa in WITRYNA]
    assert [r for r in stan if r[1] in ADRESY] == sorted(oczekiwane)
    assert {r[3] for r in stan if not _zarzadzany(r)} == {3600}


def test_sprawdz_nie_wysyla_zmian() -> None:
    ptr = {NOWY_IPV4: "ns341156.ip-5-39-69.eu."}
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS, "nexus.mail.pl": MAIL_PL}, ptr)
    przed = {strefa: _stan(atrapa, strefa) for strefa in atrapa.strefy}
    obie = ["--strefa", "danaco-nexus.pl", "--strefa", "nexus.mail.pl"]
    biegi = (
        ["--ipv4", NOWY_IPV4, "--ipv6", "", "--ttl", "300"],
        ["--tylko-ttl", "300"],
        [*obie, "--etap", "w5"],
    )
    for argumenty in biegi:
        kod, wyjscie = _uruchom(atrapa, "--sprawdz", *argumenty)
        assert kod == 0, wyjscie
        assert "ZMIANA" in wyjscie or "TTL     " in wyjscie
        assert "niczego nie zmieniono" in wyjscie

    kod, wyjscie = _uruchom(
        atrapa,
        "--sprawdz",
        "--ptr",
        NOWY_IPV4,
        POCZTA,
        rozwiaz=lambda nazwa, typ: {ipaddress.ip_address(NOWY_IPV4)},
    )

    assert kod == 0
    assert f"ZMIANA  PTR {NOWY_IPV4}" in wyjscie
    assert atrapa.zmiany() == []
    assert {strefa: _stan(atrapa, strefa) for strefa in atrapa.strefy} == przed
    assert atrapa.odwrotne == ptr


def test_tylko_ttl_nie_zmienia_wartosci_i_nie_zaklada_brakujacych() -> None:
    """Także rekordy z adresem innym niż domyślny (tu starego serwera) dostają TTL bez zmiany wartości."""
    strefa = [r for r in PRZED_G4 if r[:2] not in {("www", "A"), ("api", "AAAA")}] + [("www", "A", NOWY_IPV4)]
    atrapa = AtrapaOvh({"danaco-nexus.pl": strefa})
    przed = [r[:3] for r in _stan(atrapa, "danaco-nexus.pl")]

    assert _uruchom(atrapa, "--tylko-ttl", "3600")[0] == 0
    assert atrapa.zmiany() == []
    kod, _ = _uruchom(atrapa, "--tylko-ttl", "300")

    assert kod == 0
    assert all(metoda == "PUT" and tresc == {"ttl": 300} for metoda, _, tresc in atrapa.zmiany()[:-1])
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r[:3] for r in stan] == przed
    assert {r[3] for r in stan if _zarzadzany(r)} == {300}
    assert {r[3] for r in stan if not _zarzadzany(r)} == {3600}


def test_przelaczenie_bez_ipv6_usuwa_aaaa_starego_serwera() -> None:
    atrapa = AtrapaOvh({"danaco-nexus.pl": PRZED_G4})
    reszta = [r for r in _stan(atrapa, "danaco-nexus.pl") if not _zarzadzany(r)]

    kod, _ = _uruchom(atrapa, "--ipv4", NOWY_IPV4, "--ipv6", "", "--ttl", "300")

    assert kod == 0
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r for r in stan if r[1] in ADRESY] == sorted((nazwa, "A", NOWY_IPV4, 300) for nazwa in WITRYNA)
    assert [r for r in stan if not _zarzadzany(r)] == reszta
    zapisy = [(metoda, sciezka) for metoda, sciezka, _ in atrapa.zmiany() if metoda == "POST"]
    assert zapisy == [("POST", "/domain/zone/danaco-nexus.pl/refresh")]


def test_nexus_mail_pl_w3b_zastepuje_rekordy_domyslne_ovh() -> None:
    atrapa = AtrapaOvh({"nexus.mail.pl": MAIL_PL})

    kod, wyjscie = _uruchom(atrapa, "--strefa", "nexus.mail.pl", "--etap", "w3b")

    assert kod == 0, wyjscie
    assert sorted(r[:3] for r in _stan(atrapa, "nexus.mail.pl")) == sorted(
        [
            ("", "A", NOWY_IPV4),
            ("", "MX", f"10 {POCZTA}"),
            ("", "TXT", "1|www.nexus.mail.pl"),
            ("", "TXT", "v=spf1 ip4:5.39.69.152 -all"),
            ("_dmarc", "TXT", "v=DMARC1; p=none; rua=mailto:dmarc@nexus.mail.pl; adkim=s; aspf=s"),
            ("_smtp._tls", "TXT", "v=TLSRPTv1; rua=mailto:tlsrpt@nexus.mail.pl"),
            ("_mta-sts", "TXT", "v=STSv1; id=20260928000000"),
            ("mta-sts", "A", NOWY_IPV4),
            ("autoconfig", "A", NOWY_IPV4),
            ("_imaps._tcp", "SRV", f"0 1 993 {POCZTA}"),
            ("_submissions._tcp", "SRV", f"0 1 465 {POCZTA}"),
            ("_submission._tcp", "SRV", f"0 1 587 {POCZTA}"),
            ("www", "A", "213.186.33.5"),
            ("www", "TXT", "3|welcome"),
            ("ftp", "CNAME", "nexus.mail.pl."),
        ]
    )
    wyslane = len(atrapa.zmiany())
    assert _uruchom(atrapa, "--strefa", "nexus.mail.pl", "--etap", "w3b")[0] == 0
    assert len(atrapa.zmiany()) == wyslane


def test_etap_w5_przepina_mx_i_wlacza_raporty_dmarc() -> None:
    """W5 idzie po przełączeniu (G4): rekordy witryny na nowym serwerze zostają nietknięte."""
    po_g4 = [r for r in DZIS if r[1] not in ADRESY] + [(nazwa, "A", NOWY_IPV4, 300) for nazwa in WITRYNA]
    atrapa = AtrapaOvh({"danaco-nexus.pl": po_g4})
    witryna = [r for r in _stan(atrapa, "danaco-nexus.pl") if r[1] in ADRESY]
    mx_ovh = sorted(r[2] for r in DZIS if r[1] == "MX")

    assert _uruchom(atrapa, "--etap", "w3b")[0] == 0
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r[2] for r in stan if r[:2] == ("", "MX")] == mx_ovh
    assert [r[2] for r in stan if r[0] == "_dmarc"] == ["v=DMARC1; p=none; adkim=s; aspf=s"]
    assert _uruchom(atrapa, "--etap", "w5")[0] == 0

    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r[2] for r in stan if r[:2] == ("", "MX")] == [f"10 {POCZTA}"]
    rua = "v=DMARC1; p=none; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s"
    assert [r[1:3] for r in stan if r[0] == "_dmarc"] == [("TXT", rua)]
    assert [r for r in stan if r[1] in ADRESY and r[0] in WITRYNA] == witryna
    assert ("mail", "A", NOWY_IPV4, 3600) in stan


def test_etapy_z58_caa_i_egzekwowanie_dmarc() -> None:
    """CAA i egzekwowanie DMARC po W5: z58a dokłada CAA bez ruszania DMARC, z58b — kwarantanna i nowe id MTA-STS,
    z58c — odrzucanie."""
    po_g4 = [r for r in DZIS if r[1] not in ADRESY] + [(nazwa, "A", NOWY_IPV4, 300) for nazwa in WITRYNA]
    atrapa = AtrapaOvh({"danaco-nexus.pl": po_g4})
    assert _uruchom(atrapa, "--etap", "w5")[0] == 0
    id_w5 = [r[2] for r in _stan(atrapa, "danaco-nexus.pl") if r[0] == "_mta-sts"]

    assert _uruchom(atrapa, "--etap", "z58a")[0] == 0
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert sorted(r[2] for r in stan if r[:2] == ("", "CAA")) == sorted(
        [
            '0 issue "letsencrypt.org"',
            '0 issue "sectigo.com"',
            '0 issuewild ";"',
            '0 iodef "mailto:support@danaco-nexus.pl"',
        ]
    )
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=none; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s"
    ]

    assert _uruchom(atrapa, "--etap", "z58b")[0] == 0
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=quarantine; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s"
    ]
    assert [r[2] for r in stan if r[0] == "_mta-sts"] != id_w5

    assert _uruchom(atrapa, "--etap", "z58c")[0] == 0
    stan = _stan(atrapa, "danaco-nexus.pl")
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=reject; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s"
    ]
    assert len([r for r in stan if r[:2] == ("", "CAA")]) == 4


def test_etapy_z58_obejmuja_tez_nexus_mail_pl() -> None:
    """PL-027: CAA, kwarantanna i odrzucanie także w domenie skrzynek użytkowników; nowe id MTA-STS w z58b."""
    atrapa = AtrapaOvh({"nexus.mail.pl": MAIL_PL})
    domena = ["--strefa", "nexus.mail.pl"]
    assert _uruchom(atrapa, *domena, "--etap", "w3b")[0] == 0
    id_w3b = [r[2] for r in _stan(atrapa, "nexus.mail.pl") if r[0] == "_mta-sts"]

    assert _uruchom(atrapa, *domena, "--etap", "z58a")[0] == 0
    stan = _stan(atrapa, "nexus.mail.pl")
    assert len([r for r in stan if r[:2] == ("", "CAA")]) == 4
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=none; rua=mailto:dmarc@nexus.mail.pl; adkim=s; aspf=s"
    ]

    assert _uruchom(atrapa, *domena, "--etap", "z58b")[0] == 0
    stan = _stan(atrapa, "nexus.mail.pl")
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=quarantine; rua=mailto:dmarc@nexus.mail.pl; adkim=s; aspf=s"
    ]
    assert [r[2] for r in stan if r[0] == "_mta-sts"] != id_w3b

    assert _uruchom(atrapa, *domena, "--etap", "z58c")[0] == 0
    stan = _stan(atrapa, "nexus.mail.pl")
    assert [r[2] for r in stan if r[0] == "_dmarc"] == [
        "v=DMARC1; p=reject; rua=mailto:dmarc@nexus.mail.pl; adkim=s; aspf=s"
    ]


def test_dkim_z_pliku_wskazanego_parametrem() -> None:
    ed25519 = "v=DKIM1; k=ed25519; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo="
    with tempfile.TemporaryDirectory() as katalog:
        rsa = Path(katalog, "202610r.txt")
        rsa.write_text(
            '202610r._domainkey IN TXT ( "v=DKIM1; h=sha256; k=rsa; "\n\t  "p=MIIBIjANBgkq" "hkiG9w0BAQEF" )'
            "  ; ----- DKIM key 202610r\n",
            encoding="utf-8",
        )
        ed = Path(katalog, "202610e.txt")
        ed.write_text(f"{ed25519}\n", encoding="utf-8")
        zly = Path(katalog, "202610x.txt")
        zly.write_text("k=rsa; p=MIIB\n", encoding="utf-8")
        atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS, "nexus.mail.pl": MAIL_PL})
        obie = ["--strefa", "danaco-nexus.pl", "--strefa", "nexus.mail.pl", "--etap", "w3b"]

        kod_zly, wyjscie_zly = _uruchom(atrapa, *obie, "--dkim", str(zly))
        kod, wyjscie = _uruchom(atrapa, *obie, "--dkim", f"danaco-nexus.pl={rsa}", "--dkim", str(ed))

    assert kod_zly == 2 and "v=DKIM1" in wyjscie_zly
    assert kod == 0, wyjscie
    assert "POMIJAM" not in wyjscie

    def dkim(strefa: str) -> list[tuple]:
        return [r[:3] for r in _stan(atrapa, strefa) if r[0].endswith("._domainkey")]

    assert dkim("danaco-nexus.pl") == [
        ("202610e._domainkey", "TXT", ed25519),
        ("202610r._domainkey", "TXT", "v=DKIM1; h=sha256; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEF"),
    ]
    assert dkim("nexus.mail.pl") == [("202610e._domainkey", "TXT", ed25519)]


def test_ptr_dopiero_gdy_nazwa_wskazuje_adres() -> None:
    atrapa = AtrapaOvh({})
    zapytania: list[tuple[str, str]] = []

    def nic(nazwa: str, typ: str) -> set:
        zapytania.append((nazwa, typ))
        return set()

    def nowy(nazwa: str, typ: str) -> set:
        zapytania.append((nazwa, typ))
        return {ipaddress.ip_address(NOWY_IPV4)}

    kod, wyjscie = _uruchom(atrapa, "--ptr", NOWY_IPV4, POCZTA, rozwiaz=nic)
    assert kod == 2 and "CZEKA" in wyjscie
    assert atrapa.zmiany() == []

    kod, _ = _uruchom(atrapa, "--ptr", NOWY_IPV4, POCZTA, rozwiaz=nowy)
    assert kod == 0
    assert zapytania == [(POCZTA, "A"), (POCZTA, "A")]
    tresc = {"ipReverse": NOWY_IPV4, "reverse": POCZTA}
    assert atrapa.zmiany() == [("POST", "/ip/5.39.69.152%2F32/reverse", tresc)]

    kod, wyjscie = _uruchom(atrapa, "--ptr", NOWY_IPV4, POCZTA)
    assert kod == 0 and f"OK      PTR {NOWY_IPV4}" in wyjscie
    assert len(atrapa.zmiany()) == 1

    ipv6 = "2001:41d0:8:8798::25"
    kod, _ = _uruchom(atrapa, "--ptr", ipv6, POCZTA, rozwiaz=lambda nazwa, typ: {ipaddress.ip_address(ipv6)})
    assert kod == 0
    assert atrapa.zmiany()[-1][:2] == ("POST", "/ip/2001%3A41d0%3A8%3A8798%3A%3A%2F64/reverse")


def test_konflikt_z_cname_zatrzymuje_przed_zmianami() -> None:
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS + [("mail", "CNAME", "ssl0.ovh.net.")]})

    kod, wyjscie = _uruchom(atrapa, "--etap", "w3b")

    assert kod == 2
    assert "CNAME" in wyjscie
    assert atrapa.zmiany() == []


def test_brak_strefy_zatrzymuje_przed_zmianami() -> None:
    """Zmiany w danaco-nexus.pl nie idą, gdy druga strefa nie istnieje: najpierw plan całości."""
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS})
    obie = ["--strefa", "danaco-nexus.pl", "--strefa", "nexus.mail.pl"]

    kod, wyjscie = _uruchom(atrapa, *obie, "--etap", "w3b")

    assert kod == 2
    assert "Strefy nexus.mail.pl nie ma jeszcze na koncie OVH" in wyjscie
    assert atrapa.zmiany() == []


def test_niezgodne_opcje_odrzucone_przed_api() -> None:
    atrapa = AtrapaOvh({"danaco-nexus.pl": DZIS})
    bledne = (
        ["--etap", "w5", "--ipv4", NOWY_IPV4],
        ["--etap", "w3b", "--ipv6", ""],
        ["--dkim", "202610r.txt"],
        ["--ptr", NOWY_IPV4, POCZTA, "--etap", "w3b"],
        ["--ptr", NOWY_IPV4, "mail.danaco-nexus.pl"],
        ["--ttl", "300", "--tylko-ttl", "300"],
        ["--ipv4", STARY_IPV6],
        ["--ttl", "0"],
    )
    for argumenty in bledne:
        with pytest.raises(SystemExit) as wyjscie, contextlib.redirect_stderr(io.StringIO()):
            ustaw_dns.main(argumenty, api=atrapa, rozwiaz=_bez_dig)
        assert wyjscie.value.code == 2, argumenty
    assert atrapa.wywolania == []


def test_pliki_stref_zgodne_z_zalacznikiem_b() -> None:
    """Rekordy w platforma/domeny/*.json z etapami poczty.

    D = danaco-nexus.pl i nexus.mail.pl, H = mail.danaco-nexus.pl. Rekordy „razem z MX” wchodzą
    w nexus.mail.pl w W3b, a w danaco-nexus.pl w W5; AAAA i PTR IPv6 dla H dopiero później.
    """
    spf = ("", "TXT", "v=spf1 ip4:5.39.69.152 -all")
    dkim = ("{selektor}._domainkey", "TXT", "{dkim}")
    bez_raportow = ("_dmarc", "TXT", "v=DMARC1; p=none; adkim=s; aspf=s")
    witryna = {(nazwa, "A", "{ipv4}") for nazwa in WITRYNA} | {(nazwa, "AAAA", "{ipv6}") for nazwa in WITRYNA}

    def dmarc(d: str) -> tuple:
        return ("_dmarc", "TXT", f"v=DMARC1; p=none; rua=mailto:dmarc@{d}; adkim=s; aspf=s")

    def polityka(p: str) -> str:
        return f"v=DMARC1; p={p}; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s"

    def polityka_mail_pl(p: str) -> str:
        return f"v=DMARC1; p={p}; rua=mailto:dmarc@nexus.mail.pl; adkim=s; aspf=s"

    def z_mx(d: str) -> set[tuple]:
        return {
            ("", "MX", f"10 {POCZTA}"),
            ("_smtp._tls", "TXT", f"v=TLSRPTv1; rua=mailto:tlsrpt@{d}"),
            ("_mta-sts", "TXT", "v=STSv1; id=<RRRRMMDDggmmss>"),
            ("mta-sts", "A", NOWY_IPV4),
            ("_imaps._tcp", "SRV", f"0 1 993 {POCZTA}"),
            ("_submissions._tcp", "SRV", f"0 1 465 {POCZTA}"),
            ("_submission._tcp", "SRV", f"0 1 587 {POCZTA}"),
            ("autoconfig", "A", NOWY_IPV4),
        }

    # Odkrywanie klientów poczty (generator stref Nexus Mail: serwer/packages/dns-zone/src/records.ts): SRV, TXT i CNAME
    # wskazują host poczty; cel „.” oznacza usługę celowo niewystawioną (RFC 6186).
    odkrywanie = {
        ("_imap._tcp", "SRV", "0 0 0 ."),
        ("_pop3._tcp", "SRV", "0 0 0 ."),
        ("_pop3s._tcp", "SRV", f"0 1 995 {POCZTA}"),
        ("_jmap._tcp", "SRV", f"0 1 443 {POCZTA}"),
        ("_caldavs._tcp", "SRV", f"0 1 443 {POCZTA}"),
        ("_caldavs._tcp", "TXT", "path=/.well-known/caldav"),
        ("_carddavs._tcp", "SRV", f"0 1 443 {POCZTA}"),
        ("_carddavs._tcp", "TXT", "path=/.well-known/carddav"),
        ("_autodiscover._tcp", "SRV", f"0 1 443 {POCZTA}"),
        ("autodiscover", "CNAME", POCZTA),
        ("openpgpkey", "CNAME", POCZTA),
    }
    google = ("", "TXT", "google-site-verification=taapWot8kUp_ED31l5prTwZO6axFihPBKgE45NlMHHI")
    oczekiwane = {
        "danaco-nexus.pl": {
            None: witryna | {google},
            "w3a": {("mail", "A", NOWY_IPV4)},
            "w3b": {("mail", "TXT", "v=spf1 a -all"), spf, dkim, bez_raportow},
            "w5": z_mx("danaco-nexus.pl") | {dmarc("danaco-nexus.pl")},
            "odkrywanie": odkrywanie,
            # CAA, potem egzekwowanie DMARC i MTA-STS (platforma/domeny/EGZEKWOWANIE-POCZTY.md).
            "z58a": {
                ("", "CAA", '0 issue "letsencrypt.org"'),
                ("", "CAA", '0 issue "sectigo.com"'),
                ("", "CAA", '0 issuewild ";"'),
                ("", "CAA", '0 iodef "mailto:support@danaco-nexus.pl"'),
            },
            "z58b": {
                ("_dmarc", "TXT", polityka("quarantine")),
                ("_mta-sts", "TXT", "v=STSv1; id=<RRRRMMDDggmmss>"),
            },
            "z58c": {("_dmarc", "TXT", polityka("reject"))},
        },
        "nexus.mail.pl": {
            "w3b": z_mx("nexus.mail.pl") | {("", "A", NOWY_IPV4), spf, dkim, dmarc("nexus.mail.pl")},
            # PL-027: te same etapy co w danaco-nexus.pl; polityka MTA-STS to jeden plik dla obu domen.
            "odkrywanie": odkrywanie,
            "z58a": {
                ("", "CAA", '0 issue "letsencrypt.org"'),
                ("", "CAA", '0 issue "sectigo.com"'),
                ("", "CAA", '0 issuewild ";"'),
                ("", "CAA", '0 iodef "mailto:support@danaco-nexus.pl"'),
            },
            "z58b": {
                ("_dmarc", "TXT", polityka_mail_pl("quarantine")),
                ("_mta-sts", "TXT", "v=STSv1; id=<RRRRMMDDggmmss>"),
            },
            "z58c": {("_dmarc", "TXT", polityka_mail_pl("reject"))},
        },
    }
    for strefa, etapy in oczekiwane.items():
        dane = json.loads((SKRYPT.parent / f"{strefa}.json").read_text(encoding="utf-8"))
        assert dane["strefa"] == strefa
        assert all("ttl" not in rekord for rekord in dane["rekordy"])
        wg_etapu: dict[str | None, set[tuple]] = {}
        for rekord in dane["rekordy"]:
            wartosc = re.sub(r"^v=STSv1; id=\d{14}$", "v=STSv1; id=<RRRRMMDDggmmss>", rekord["wartosc"])
            wg_etapu.setdefault(rekord.get("etap"), set()).add((rekord["nazwa"], rekord["typ"], wartosc))
        assert wg_etapu == etapy, strefa
        assert sum(len(rekordy) for rekordy in wg_etapu.values()) == len(dane["rekordy"])


def test_poswiadczenia_ovh_w_katalogu_konta_admin_po_przeprowadzce() -> None:
    """Po przeprowadzce na /danaco-nexus dawny katalog /danaco/uzytkownik nie istnieje — skrypt padałby
    na FileNotFoundError przed pierwszym zapytaniem do OVH."""
    assert ustaw_dns.PLIK_POSWIADCZEN == "/etc/danaco/secrets/api/ovh.env"
    assert "/danaco/uzytkownik/" not in SKRYPT.read_text(encoding="utf-8")
