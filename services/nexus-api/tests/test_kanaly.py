# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_kanaly.py
# Responsibility:   Implements test_kanaly.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kanały dla wyszukiwarek: mapa witryny, robots.txt i zgodność obu z trasowaniem portalu.

Testy działają na samym module ``nexus.portal.kanaly`` — bez bazy i bez klienta HTTP — bo
sprawdzają reguły doboru adresów, a nie sposób ich podania. Ścieżki publiczne czytane są
z ``frontend/src/portal/routes.ts``, żeby mapa i trasowanie nie rozjechały się po cichu.
"""

from __future__ import annotations

import re

from product_root import product_root

from nexus.portal import kanaly

BAZA = "https://danaco-nexus.pl"
TRASY = product_root() / "frontend" / "src" / "portal" / "routes.ts"
# Dokumenty prawne i kontakt są dokumentami platformy w Nexus Home; dawne adresy portalu odsyłają tam 301.
ZGODNOSC = ("/portal/prywatnosc", "/portal/regulamin", "/portal/cookies", "/portal/kontakt")
# Klucz wpisu w stałej trasowania: gołe słowo albo słowo w cudzysłowie (także puste — strona główna
# portalu). Cyfry i łączniki są dopuszczone, żeby nowa trasa nie wypadła z kontroli po cichu.
KLUCZ = re.compile(r'^\s*"?([a-z0-9_-]*)"?\s*:\s*"')


def _mapa() -> str:
    return kanaly.sitemap(BAZA, [])


def _sciezki_stalej(zrodlo: str, nazwa: str) -> set[str]:
    """Ścieżki portalu z jednej stałej trasowania; każdy wiersz bloku musi dać się odczytać."""
    blok = re.search(rf"{nazwa}[^=]*=\s*\{{(.*?)\}}", zrodlo, re.S)
    assert blok, f"w routes.ts nie ma stałej {nazwa}"
    sciezki = set()
    for wiersz in blok.group(1).splitlines():
        tekst = wiersz.strip()
        if not tekst or tekst.startswith("//"):
            continue
        dopasowanie = KLUCZ.match(wiersz)
        assert dopasowanie, f"{nazwa}: nierozpoznany wpis {tekst}"
        klucz = dopasowanie.group(1)
        sciezki.add(f"/portal/{klucz}" if klucz else "/portal")
    return sciezki


def test_mapa_zawiera_zastosowania_bez_dokumentow_przeniesionych_do_home() -> None:
    mapa = _mapa()
    assert f"<loc>{BAZA}/portal/zastosowania</loc>" in mapa
    for sciezka in ZGODNOSC:
        assert f"<loc>{BAZA}{sciezka}</loc>" not in mapa
        assert kanaly.PRZENIESIONE_DO_HOME[sciezka].startswith(f"{kanaly.ADRES_PLATFORMY}/")


def test_mapa_pomija_adresy_zamkniete() -> None:
    mapa = _mapa()
    for sciezka in kanaly.ZAMKNIETE:
        assert f"<loc>{BAZA}{sciezka.rstrip('/')}</loc>" not in mapa


def test_czy_zamkniety_odsiewa_panele_i_przepuszcza_strony_publiczne() -> None:
    zamkniete = ("/portal/szukaj", "/portal/szukaj?q=faktura", "/portal/konto", "/api/portal/contents")
    for sciezka in (*zamkniete, "/s/wizytowka"):
        assert kanaly.czy_zamkniety(sciezka) is True
    for sciezka in (*ZGODNOSC, "/", "/wyprobuj", "/portal/cennik", "/portal/blog/pierwsze-kroki"):
        assert kanaly.czy_zamkniety(sciezka) is False


def test_robots_zamyka_wyszukiwarke_portalu() -> None:
    tresc = kanaly.robots(BAZA)
    assert "Disallow: /portal/szukaj" in tresc
    assert f"Sitemap: {BAZA}/sitemap.xml" in tresc


def test_mapa_zgadza_sie_z_trasowaniem_portalu() -> None:
    """Każda trasa portalu — prosta i sekcja z pozycjami — jest albo w mapie, albo zamknięta."""
    zrodlo = TRASY.read_text(encoding="utf-8")
    trasy = _sciezki_stalej(zrodlo, "PROSTE") | _sciezki_stalej(zrodlo, "Z_POZYCJA")
    for sciezka in ("/portal", "/portal/blog", "/portal/s"):
        assert sciezka in trasy, sciezka
    assert not trasy & set(ZGODNOSC)
    mapa = _mapa()
    for sciezka in trasy:
        w_mapie = f"<loc>{BAZA}{sciezka}</loc>" in mapa
        assert w_mapie != kanaly.czy_zamkniety(sciezka), sciezka


def _pasuje(regula: str, sciezka: str) -> bool:
    """Dopasowanie reguły robots.txt (RFC 9309): przedrostek, „*” i „$”."""
    wzor = re.escape(regula).replace(r"\*", ".*")
    if wzor.endswith(r"\$"):
        wzor = wzor[:-2] + "$"
    return re.match(wzor, sciezka) is not None


def _dozwolony(robots: str, sciezka: str) -> bool:
    """Rozstrzygnięcie jak u Google: wygrywa najdłuższa pasująca reguła, przy remisie Allow."""
    reguly = []
    for wiersz in robots.splitlines():
        rodzaj, _, wartosc = wiersz.partition(":")
        if rodzaj in ("Allow", "Disallow") and wartosc.strip():
            reguly.append((rodzaj, wartosc.strip()))
    pasujace = [(len(r), rodzaj == "Allow") for rodzaj, r in reguly if _pasuje(r, sciezka)]
    return max(pasujace)[1] if pasujace else True


def test_robots_otwiera_zrodla_tresci_i_zamyka_reszte_api() -> None:
    """Renderer wyszukiwarki musi pobrać treść artykułów i cennik, ale nic poza tym z API."""
    tresc = kanaly.robots(BAZA)
    for sciezka in (
        "/api/portal/contents?typ=blog",
        "/api/portal/contents/blog/plans-nexusa",
        "/api/portal/tags?typ=wiedza",
        "/api/payments/pricing",
        "/portal/blog/plany-nexusa",
        "/",
    ):
        assert _dozwolony(tresc, sciezka), sciezka
    for sciezka in (
        "/api/portal/state",
        "/api/portal/account/session",
        "/api/portal/search?q=x",
        "/api/portal/contact",
        "/api/auth/wyprobuj",
        "/api/payments/zakup",
        "/api/conversations",
        "/portal/szukaj",
    ):
        assert not _dozwolony(tresc, sciezka), sciezka


def test_host_aplikacji_bez_mapy_witryny() -> None:
    """Po rozdziale witryny host aplikacji nie zgłasza mapy — portal ma być indeksowany z domeny głównej."""
    assert kanaly.host_aplikacji("app.danaco-nexus.pl")
    assert kanaly.host_aplikacji("test-app.danaco-nexus.pl:443")
    assert not kanaly.host_aplikacji("danaco-nexus.pl")
    assert not kanaly.host_aplikacji("test.danaco-nexus.pl")
    assert "Sitemap:" not in kanaly.robots(BAZA, mapa=False)
    assert "Disallow: /api/" in kanaly.robots(BAZA, mapa=False)


def test_wyprobuj_poza_mapa_ale_nie_zamkniety() -> None:
    """Robot ma zobaczyć „noindex” na /wyprobuj, więc adres nie jest zamknięty w robots.txt."""
    assert f"<loc>{BAZA}/wyprobuj</loc>" not in _mapa()
    assert _dozwolony(kanaly.robots(BAZA), "/wyprobuj")


def test_przedrostek_stron_tworcy_zamkniety_bez_samych_stron() -> None:
    """``/portal/s`` nie jest stroną, ale opublikowane ``/portal/s/<adres>`` zostają otwarte."""
    assert kanaly.czy_zamkniety("/portal/s") is True
    assert kanaly.czy_zamkniety("/portal/s/wizytowka") is False
    assert kanaly.czy_zamkniety("/portal/szukaj") is True
    assert "Disallow: /portal/s$" in kanaly.robots(BAZA)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
