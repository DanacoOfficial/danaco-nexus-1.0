# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/kanaly.py
# Responsibility:   Implements kanaly.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kanały portalu dla wyszukiwarek i czytników: Atom 1.0, ``sitemap.xml`` i ``robots.txt``.

Adresy budowane są z adresu publicznego (``DANACO_NEXUS_1_PORTAL_PUBLIC_URL`` albo
``DANACO_NEXUS_1_PUBLIC_URL``)
i ścieżek portalu opisanych w ``docs/architecture/nexus/portal/README.md``.
"""

from __future__ import annotations

from datetime import datetime
from xml.sax.saxutils import escape

from nexus.db import utcnow
from nexus.models.portal import PortalContent

# Ścieżki stron portalu bez własnego wpisu w bazie (sekcje stałe interfejsu). Kolejność i zestaw
# odpowiadają trasowaniu w ``frontend/src/portal/routes.ts``; adres strony produktu to korzeń witryny,
# bo „/start” pokazuje tę samą treść i wskazuje „/” jako kanoniczny. Dokumenty prawne i kontakt
# są na stronie platformy Nexus Home (``nexus.api.markers.PRZENIESIONE_DO_HOME``), nie w tej mapie.
STRONY_STALE = (
    ("/", "1.0", "daily"),
    ("/portal", "0.9", "daily"),
    ("/portal/oferta", "0.9", "weekly"),
    ("/portal/funkcje", "0.9", "weekly"),
    ("/portal/zastosowania", "0.9", "weekly"),
    ("/portal/narzedzia", "0.9", "weekly"),
    ("/portal/cennik", "0.9", "weekly"),
    ("/portal/dokumentacja", "0.8", "weekly"),
    ("/portal/blog", "0.8", "daily"),
    ("/portal/wiedza", "0.8", "weekly"),
)
#: Strona platformy Nexus Home: konto, plany, dokumenty prawne i kontakt (umowa planów platformy).
ADRES_PLATFORMY = "https://danaco-nexus.pl"

#: Dawne adresy Nexusa, które prowadzą dziś do Nexus Home (301). Wejście bez konta zastąpiło
#: zakładanie konta Home, a dokumenty prawne i kontakt są wspólne dla całej platformy.
PRZENIESIONE_DO_HOME: dict[str, str] = {
    "/wyprobuj": "/api/auth/home/create-account",
    "/portal/regulamin": f"{ADRES_PLATFORMY}/terms",
    "/portal/prywatnosc": f"{ADRES_PLATFORMY}/privacy",
    "/portal/cookies": f"{ADRES_PLATFORMY}/cookies",
    "/portal/kontakt": f"{ADRES_PLATFORMY}/contact",
}

# Ścieżka listy dla każdego rodzaju treści; pozycje trafiają pod ``<lista>/<slug>``.
SCIEZKI = {
    "blog": "/portal/blog",
    "wiedza": "/portal/wiedza",
    "dokumentacja": "/portal/dokumentacja",
    "strona": "/portal/s",
}
# Adresy zamknięte dla robotów: API, aplikacja użytkownika, panele po zalogowaniu i punkty
# techniczne. Ten sam wykaz odsiewa mapę witryny, więc żaden z nich nie może do niej trafić.
ZAMKNIETE = (
    "/api/",
    "/c/",
    "/m/",
    "/download/",
    "/share-target",
    "/login",
    "/portal/konto",
    "/portal/panel",
    "/portal/admin",
    "/portal/szukaj",
    "/s/",
)
#: Punkty API, z których strony portalu biorą treść: artykuły i ich znaczniki oraz cennik.
#: Renderer wyszukiwarki przestrzega ``robots.txt`` także przy pobieraniu danych przez skrypt —
#: bez tych wyjątków od ``Disallow: /api/`` 24 strony treści renderowały się jako „nie
#: znaleziono” z „noindex”, a cennik bez kwot. Dokładne przedrostki: konto, sesja, stan
#: portalu, wyszukiwarka i reszta API zostają zamknięte. Same odpowiedzi API mają
#: ``X-Robots-Tag: noindex`` (``nexus.api.app``), więc do indeksu trafiają strony, nie JSON.
OTWARTE_API = ("/api/portal/contents", "/api/portal/tags", "/api/payments/pricing")
# Adres wariantowy tej samej treści; kanoniczny wskazuje korzeń witryny (``frontend/src/seo.ts``).
ZAMKNIETE_WZORCE = ("/*?widok=panel",)
# Adresy zamknięte dokładnie, bez podrzędnych: ``/portal/s`` to sam przedrostek stron Twórcy (nie ma
# go w trasowaniu), ale ``/portal/s/<adres>`` zostaje otwarty. W ``robots.txt`` stąd znak „$”.
ZAMKNIETE_DOKLADNE = ("/portal/s",)


def adres_pozycji(baza: str, record: PortalContent) -> str:
    """Pełny adres pozycji treści."""
    return f"{baza}{SCIEZKI.get(record.kind, '/portal')}/{record.slug}"


def czy_zamkniety(sciezka: str) -> bool:
    """Czy ścieżka należy do części zamkniętej dla robotów."""
    if sciezka in ZAMKNIETE_DOKLADNE:
        return True
    return any(sciezka == zamknieta.rstrip("/") or sciezka.startswith(zamknieta) for zamknieta in ZAMKNIETE)


def _czas(wartosc: datetime | None) -> str:
    return (wartosc or utcnow()).isoformat()


def atom(baza: str, pozycje: list[PortalContent], tytul: str = "Danaco Nexus — blog") -> str:
    """Kanał Atom 1.0 z podanymi pozycjami (najnowsza pierwsza)."""
    # Kanał „updated” to najnowsza zmiana w którejkolwiek pozycji, nie data ostatniej publikacji:
    # poprawiony wpis ma się pokazać czytnikowi jako zmieniony.
    zmiany = [z for p in pozycje for z in (p.updated_at, p.published_at) if z]
    zaktualizowano = _czas(max(zmiany, default=None))
    wiersze = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="pl">',
        f"<title>{escape(tytul)}</title>",
        f"<id>{escape(baza)}/portal/blog</id>",
        f'<link rel="alternate" type="text/html" href="{escape(baza)}/portal/blog"/>',
        f'<link rel="self" type="application/atom+xml" href="{escape(baza)}/portal/atom.xml"/>',
        f"<updated>{zaktualizowano}</updated>",
    ]
    for record in pozycje:
        adres = adres_pozycji(baza, record)
        wiersze += [
            "<entry>",
            f"<title>{escape(record.title)}</title>",
            f"<id>{escape(adres)}</id>",
            f'<link rel="alternate" type="text/html" href="{escape(adres)}"/>',
            f"<updated>{_czas(record.updated_at)}</updated>",
            f"<published>{_czas(record.published_at)}</published>",
            f"<summary type=\"text\">{escape(record.excerpt)}</summary>",
        ]
        if record.author:
            wiersze.append(f"<author><name>{escape(record.author)}</name></author>")
        for znacznik in record.tags or []:
            wiersze.append(f'<category term="{escape(znacznik)}"/>')
        wiersze.append("</entry>")
    wiersze.append("</feed>")
    return "\n".join(wiersze)


def sitemap(baza: str, pozycje: list[PortalContent]) -> str:
    """Mapa witryny: stałe strony portalu i opublikowane treści."""
    wiersze = ['<?xml version="1.0" encoding="utf-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for sciezka, priorytet, czestotliwosc in STRONY_STALE:
        if czy_zamkniety(sciezka):
            continue
        wiersze += [
            "<url>",
            f"<loc>{escape(baza)}{sciezka}</loc>",
            f"<changefreq>{czestotliwosc}</changefreq>",
            f"<priority>{priorytet}</priority>",
            "</url>",
        ]
    for record in pozycje:
        if (record.seo or {}).get("noindex"):
            continue
        adres = adres_pozycji(baza, record)
        if czy_zamkniety(adres[len(baza) :]):
            continue
        # ``lastmod`` to data zmiany treści (z nagłówka materiału albo z zapisu); bez niej pole
        # znika, zamiast pokazywać chwilę generowania mapy — fałszywa świeżość psuje zaufanie robota.
        lastmod = [f"<lastmod>{record.updated_at.isoformat()}</lastmod>"] if record.updated_at else []
        wiersze += [
            "<url>",
            f"<loc>{escape(adres)}</loc>",
            *lastmod,
            "<changefreq>monthly</changefreq>",
            "<priority>0.7</priority>",
            "</url>",
        ]
    wiersze.append("</urlset>")
    return "\n".join(wiersze)


#: Opisy stałych stron w /llms.txt – plik dla asystentów AI i wyszukiwarek odpowiedzi (llmstxt.org).
OPISY_STRON_LLMS = {
    "/": "Strona produktu: czym jest Danaco Nexus, przykłady, funkcje, prywatność, cennik i pytania",
    "/portal": "Portal: przegląd produktu i najnowsze materiały",
    "/portal/oferta": "Oferta i plany",
    "/portal/funkcje": "Funkcje asystenta i aplikacji",
    "/portal/zastosowania": "Zastosowania w domu, w firmie i w biurze",
    "/portal/narzedzia": "Narzędzia i programy, z których korzysta agent",
    "/portal/cennik": "Cennik planów platformy Nexus z cenami brutto i netto",
    "/portal/dokumentacja": "Dokumentacja dla użytkowników",
    "/portal/blog": "Blog",
    "/portal/wiedza": "Centrum wiedzy",
}
#: Konto, plany i dokumenty prawne w /llms.txt — strony platformy Nexus Home.
STRONY_PLATFORMY_LLMS = (
    ("/create-account", "Zakładanie konta Nexus Home – jedno konto do wszystkich aplikacji"),
    ("/account/plans", "Wybór planu"),
    ("/terms", "Regulamin"),
    ("/privacy", "Polityka prywatności"),
    ("/cookies", "Pliki cookie"),
    ("/contact", "Kontakt i dane firmy"),
)
OPIS_LLMS = (
    "Danaco Nexus to osobisty asystent AI po polsku, działający w chmurze na serwerze w Unii Europejskiej "
    "i otwierany jako aplikacja w przeglądarce, na Windows, Androidzie i iPhonie. Na polecenie wykonuje "
    "pracę od początku do końca – tworzy dokumenty, arkusze, grafiki, filmy i strony, przepisuje nagrania, "
    "porządkuje pliki, pocztę i kalendarz – i oddaje gotowy plik. Producent: Danaco Group."
)


def llms(baza: str, pozycje: list[PortalContent]) -> str:
    """Plik /llms.txt: opis produktu i spis stron w Markdown dla asystentów AI."""
    wiersze = ["# Danaco Nexus", "", f"> {OPIS_LLMS}", "", "## Strony", ""]
    for sciezka, _, _ in STRONY_STALE:
        if czy_zamkniety(sciezka):
            continue
        opis = OPISY_STRON_LLMS.get(sciezka, "")
        wiersze.append(f"- [{opis or sciezka}]({baza}{sciezka})")
    wiersze += ["", "## Konto, plany i dokumenty", ""]
    wiersze += [f"- [{opis}]({ADRES_PLATFORMY}{sciezka})" for sciezka, opis in STRONY_PLATFORMY_LLMS]
    rodzaje = (("dokumentacja", "Dokumentacja"), ("wiedza", "Centrum wiedzy"), ("blog", "Blog"))
    for rodzaj, naglowek in rodzaje:
        wpisy = [r for r in pozycje if r.kind == rodzaj and not (r.seo or {}).get("noindex")]
        if not wpisy:
            continue
        wiersze += ["", f"## {naglowek}", ""]
        for record in wpisy:
            zajawka = f": {record.excerpt.strip()}" if record.excerpt and record.excerpt.strip() else ""
            wiersze.append(f"- [{record.title}]({adres_pozycji(baza, record)}){zajawka}")
    return "\n".join(wiersze) + "\n"


#: Hosty samej aplikacji po rozdziale witryny (``docs/PLAN-ROZDZIALU.md`` repozytorium witryny,
#: etap 3). Portal podawany stamtąd jest kopią witryny: nie może trafić do indeksu ani zgłaszać
#: mapy witryny — robot ma go odwiedzić i zobaczyć ``X-Robots-Tag: noindex`` (``nexus.api.app``).
PRZEDROSTKI_HOSTOW_APLIKACJI = ("app.", "test-app.")


def host_aplikacji(host: str) -> bool:
    """Czy żądanie przyszło na host samej aplikacji (``app.…``, ``test-app.…``)."""
    return host.split(":")[0].lower().startswith(PRZEDROSTKI_HOSTOW_APLIKACJI)


def robots(baza: str, mapa: bool = True) -> str:
    """Treść ``robots.txt``: część publiczna otwarta, aplikacja i API zamknięte.

    ``mapa=False`` dla hosta aplikacji: bez wiersza ``Sitemap``, reguły te same.
    """
    # Reguła dłuższa wygrywa z krótszą (RFC 9309, 2.2.2), więc „Allow: /api/portal/contents”
    # otwiera ten przedrostek mimo „Disallow: /api/”.
    wiersze = ["User-agent: *", "Allow: /portal"]
    wiersze += [f"Allow: {sciezka}" for sciezka in OTWARTE_API]
    wiersze += [f"Disallow: {sciezka}" for sciezka in (*ZAMKNIETE, *ZAMKNIETE_WZORCE)]
    wiersze += [f"Disallow: {sciezka}$" for sciezka in ZAMKNIETE_DOKLADNE]
    if mapa:
        wiersze += ["", f"Sitemap: {baza}/sitemap.xml"]
    return "\n".join(wiersze) + "\n"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
