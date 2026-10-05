"""Testy portalu produktowego: treści, ochrona punktów edycyjnych, kanały SEO i konta klientów."""

from __future__ import annotations

import asyncio
import json
import re
import smtplib
import socket
from collections.abc import Iterator
from datetime import timedelta
from email.utils import parseaddr
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from nexus import mail
from nexus.api.app import create_app
from nexus.api.auth import set_admin_credentials
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.portal import PortalContent, PortalEmailConfirmation, PortalSession
from nexus.portal import kanaly, konta, poczta_portalu, repozytorium, tresc
from nexus.portal.korespondencja import Wiadomosc
from nexus.portal.materialy import POMIJANE, BladMaterialu, wczytaj_katalog, zapisz
from nexus.portal.ustawienia import portal_settings

HASLO_ADMINISTRATORA = "bardzo-tajne-haslo-2026"
HASLO_KLIENTA = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ZMIENNE_PORTALU = (
    "NEXUS_PORTAL_PUBLIC_URL",
    "NEXUS_PORTAL_MAIL_NADAWCA",
    "NEXUS_PORTAL_MAIL_FROM",
    "NEXUS_PORTAL_MAIL_KONTO",
    "NEXUS_PORTAL_MAIL_KONTO_PLIK",
    "NEXUS_PORTAL_RESET_TTL_MINUTES",
    "NEXUS_PORTAL_SESSION_DAYS",
    "NEXUS_PORTAL_REJESTRACJA",
    "NEXUS_PORTAL_LOGIN_PROBY_15MIN",
    "NEXUS_PORTAL_RESET_PROBY_15MIN",
    "NEXUS_PORTAL_KONTAKT_PROBY_15MIN",
    "NEXUS_PORTAL_MAIL_REPLY_TO",
    "NEXUS_PORTAL_FIRMA_NAZWA",
    "NEXUS_PORTAL_FIRMA_ADRES",
    "NEXUS_PORTAL_FIRMA_REJESTR",
)


def wiadomosc(temat: str = "Temat", tekst: str = "Treść") -> Wiadomosc:
    """Wiadomość do sprawdzenia nadawcy bez szablonu."""
    return Wiadomosc(kod="reset-hasla", temat=temat, tekst=tekst, html=f"<p>{tekst}</p>")


class NadawcaTestowy:
    """Nadawca zapamiętujący wiadomości zamiast je wysyłać (odbiorca, temat, wersja tekstowa)."""

    def __init__(self) -> None:
        self.wiadomosci: list[tuple[str, str, str]] = []
        self.pelne: list[Wiadomosc] = []

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc) -> None:
        self.wiadomosci.append((odbiorca, wiadomosc.temat, wiadomosc.tekst))
        self.pelne.append(wiadomosc)

    @property
    def ostatni_token(self) -> str:
        _, _, ostatnia = self.wiadomosci[-1]
        return ostatnia.split("token=")[1].split()[0]

    def token_potwierdzenia(self, odbiorca: str) -> str:
        """Token z ostatniego odsyłacza potwierdzającego adres wysłanego pod wskazany adres."""
        for adres, _, tresc_wiadomosci in reversed(self.wiadomosci):
            if adres == odbiorca and "potwierdzenie=" in tresc_wiadomosci:
                return tresc_wiadomosci.split("potwierdzenie=")[1].split()[0]
        raise AssertionError(f"Brak wiadomości z potwierdzeniem adresu dla {odbiorca}.")


@pytest.fixture(autouse=True)
def _srodowisko_portalu(monkeypatch: pytest.MonkeyPatch) -> None:
    """Testy nie zależą od zmiennych portalu ustawionych na serwerze."""
    for nazwa in ZMIENNE_PORTALU:
        monkeypatch.delenv(nazwa, raising=False)
    monkeypatch.setenv("NEXUS_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'portal.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        login_attempts_per_15_min=3,
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.fixture
def nadawca(monkeypatch: pytest.MonkeyPatch) -> NadawcaTestowy:
    zapis = NadawcaTestowy()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: zapis)
    return zapis


def zaloguj_administratora(client: TestClient, settings: Settings) -> None:
    async def ustaw() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        await set_admin_credentials(database, "admin", HASLO_ADMINISTRATORA)
        await database.close()

    asyncio.run(ustaw())
    odpowiedz = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": HASLO_ADMINISTRATORA},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def utworz_tresc(client: TestClient, **pola: Any) -> dict[str, Any]:
    dane = {"kind": "blog", "title": "Pierwszy wpis", "body": "Treść wpisu o pompach ciepła."} | pola
    odpowiedz = client.post("/api/portal/admin/tresci", json=dane, headers=HEADERS)
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def opublikuj(client: TestClient, identyfikator: str) -> dict[str, Any]:
    odpowiedz = client.post(
        f"/api/portal/admin/tresci/{identyfikator}/publikacja",
        json={"status": "opublikowany"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    return odpowiedz.json()


def postarz_sesje(settings: Settings, dni: int) -> None:
    """Cofa datę ostatniej aktywności sesji klienta – symuluje bezczynność."""

    async def zmien() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(
                update(PortalSession).values(last_seen_at=utcnow() - timedelta(days=dni))
            )
        await database.close()

    asyncio.run(zmien())


def postarz_potwierdzenia(settings: Settings) -> None:
    """Cofa termin ważności tokenów potwierdzenia adresu – symuluje przeterminowany odsyłacz."""

    async def zmien() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(
                update(PortalEmailConfirmation).values(expires_at=utcnow() - timedelta(minutes=1))
            )
        await database.close()

    asyncio.run(zmien())


def liczba_sesji(settings: Settings) -> int:
    """Liczba rekordów sesji klienta w bazie."""

    async def policz() -> int:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = await session.scalar(select(func.count()).select_from(PortalSession))
        await database.close()
        return int(wynik or 0)

    return asyncio.run(policz())


def zarejestruj(client: TestClient, email: str = "klient@example.com") -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": email, "password": HASLO_KLIENTA, "name": "Jan Kowalski"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


# --- przetwarzanie treści -------------------------------------------------------------------------


def test_slug_usuwa_znaki_diakrytyczne() -> None:
    assert tresc.slug("Pierwsze kroki w Nexusie") == "pierwsze-kroki-w-nexusie"
    assert tresc.slug("Zażółć gęślą jaźń!") == "zazolc-gesla-jazn"
    with pytest.raises(tresc.BladTresci):
        tresc.sprawdz_slug("///")


def test_zajawka_i_tekst_wyszukiwania() -> None:
    markdown = "# Nagłówek\n\nTreść z [odsyłaczem](https://example.com) i ```kod```."
    assert "odsyłaczem" in tresc.zajawka("", markdown)
    assert "example.com" not in tresc.zajawka("", markdown)
    indeks = tresc.tekst_wyszukiwania("Pompy ciepła", "Zajawka", markdown, ["Dom", "Ogrzewanie"])
    assert "pompy ciepla" in indeks
    assert "ogrzewanie" in indeks


def test_zajawka_bierze_wstep_a_nie_calosc_sklejona_w_jedna_linie() -> None:
    """Śródtytuł nie może się sklejać z akapitem pod nim.

    Zajawka powstawała z całej treści sprowadzonej do jednej linii, więc na kartach spisu
    w portalu czytało się „…co widać gołym okiem. Ruch w oknie aplikacji Treść, która
    dociera po odpowiedzi serwera…” — śródtytuł wbity w środek zdania. Wstęp materiału
    jest z definicji tym, co autor napisał na zachętę.
    """
    markdown = (
        "Krótko i bez drobnego druku. Pełne brzmienie jest w polityce prywatności.\n\n"
        "## Wszystko stoi na serwerze\n\n"
        "Nexus nie jest programem, który instalujesz u siebie."
    )
    wynik = tresc.zajawka("", markdown)
    assert wynik == "Krótko i bez drobnego druku. Pełne brzmienie jest w polityce prywatności."
    assert "Wszystko stoi na serwerze" not in wynik

    # Materiał bez wstępu (od razu śródtytuł) nie może zostać bez zajawki.
    bez_wstepu = "## Od razu śródtytuł\n\nI treść pod nim."
    assert "treść pod nim" in tresc.zajawka("", bez_wstepu).lower()

    # Zajawka podana ręcznie przez redaktora wygrywa z jedną i drugą.
    assert tresc.zajawka("Moja zajawka", markdown) == "Moja zajawka"

    # Znacznik zdjęty sprzed interpunkcji nie zostawia po sobie spacji: `**plik**,` dawało
    # „plik ,” — w zajawce, która jest zwykłym tekstem, wygląda to jak błąd składu.
    assert tresc.czysty_tekst("Oddaje **gotowy plik**, nie instrukcję.") == (
        "Oddaje gotowy plik, nie instrukcję."
    )


def test_slowa_zapytania_pomijaja_powtorzenia() -> None:
    assert tresc.slowa_zapytania("Pompy, pompy CIEPŁA!") == ["pompy", "ciepla"]
    assert tresc.slowa_zapytania("   ") == []


def test_adres_pocztowy_walidowany() -> None:
    assert tresc.sprawdz_adres_poczty(" Jan@Example.COM ") == "jan@example.com"
    for zly in ("bez-małpy", "a@b", "a b@example.com"):
        with pytest.raises(tresc.BladTresci):
            tresc.sprawdz_adres_poczty(zly)


# --- ochrona punktów edycyjnych -------------------------------------------------------------------


def test_edycja_wymaga_sesji_administratora(client: TestClient) -> None:
    assert client.get("/api/portal/admin/tresci").status_code == 401
    assert client.post("/api/portal/admin/tresci", json={"kind": "blog", "title": "X"}).status_code == 401


def test_edycja_wymaga_naglowka_csrf(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    bez_naglowka = client.post("/api/portal/admin/tresci", json={"kind": "blog", "title": "Wpis"})
    assert bez_naglowka.status_code == 403
    z_naglowkiem = client.post(
        "/api/portal/admin/tresci", json={"kind": "blog", "title": "Wpis"}, headers=HEADERS
    )
    assert z_naglowkiem.status_code == 201


# --- treści i publikacja --------------------------------------------------------------------------


def test_szkic_jest_niewidoczny_publicznie(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client)
    assert wpis["status"] == "szkic"
    assert wpis["published_at"] is None
    assert client.get("/api/portal/tresci", params={"typ": "blog"}).json()["total"] == 0
    assert client.get(f"/api/portal/tresci/blog/{wpis['slug']}").status_code == 404
    opublikowany = opublikuj(client, wpis["id"])
    assert opublikowany["published_at"] is not None
    assert client.get("/api/portal/tresci", params={"typ": "blog"}).json()["total"] == 1
    assert client.get(f"/api/portal/tresci/blog/{wpis['slug']}").status_code == 200


def test_adres_pozycji_jest_unikalny_w_rodzaju(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    pierwszy = utworz_tresc(client, title="Pierwsze kroki")
    drugi = utworz_tresc(client, title="Pierwsze kroki")
    assert pierwszy["slug"] == "pierwsze-kroki"
    assert drugi["slug"] == "pierwsze-kroki-2"
    # Ten sam adres w innym rodzaju treści jest dozwolony.
    dokumentacja = utworz_tresc(client, kind="dokumentacja", title="Pierwsze kroki")
    assert dokumentacja["slug"] == "pierwsze-kroki"


def test_zmiana_tresci_aktualizuje_zajawke_i_metadane(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client)
    zmiana = client.patch(
        f"/api/portal/admin/tresci/{wpis['id']}",
        json={
            "body": "Nowa treść o instalacji fotowoltaiki.",
            "tags": ["Energia", "Energia", "Dom"],
            "seo": {"meta_title": "Fotowoltaika", "meta_description": "Opis", "canonical": "/portal/blog"},
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200, zmiana.text
    dane = zmiana.json()
    assert "fotowoltaiki" in dane["excerpt"]
    assert dane["tags"] == ["Energia", "Dom"]
    assert dane["seo"]["meta_title"] == "Fotowoltaika"


def test_metadane_seo_odrzucaja_obcy_schemat(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client)
    odpowiedz = client.patch(
        f"/api/portal/admin/tresci/{wpis['id']}",
        json={"seo": {"canonical": "javascript:alert(1)"}},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422


def test_nieznany_rodzaj_i_status_sa_odrzucane(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    assert client.post(
        "/api/portal/admin/tresci", json={"kind": "cennik", "title": "X"}, headers=HEADERS
    ).status_code == 422
    wpis = utworz_tresc(client)
    assert client.post(
        f"/api/portal/admin/tresci/{wpis['id']}/publikacja", json={"status": "gotowe"}, headers=HEADERS
    ).status_code == 422


def test_usuniecie_pozycji(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client)
    assert client.delete(f"/api/portal/admin/tresci/{wpis['id']}", headers=HEADERS).status_code == 200
    assert client.get(f"/api/portal/admin/tresci/{wpis['id']}").status_code == 404
    assert client.delete("/api/portal/admin/tresci/nie-uuid", headers=HEADERS).status_code == 404


# --- wyszukiwanie ---------------------------------------------------------------------------------


def test_wyszukiwanie_pelnotekstowe(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    pierwszy = utworz_tresc(client, title="Pompy ciepła w domu", body="Współczynnik COP i koszty.")
    drugi = utworz_tresc(
        client, kind="wiedza", title="Fotowoltaika", body="Panele i magazyn energii dla domu."
    )
    trzeci = utworz_tresc(client, title="Szkic o pompach", body="Pompy ciepła – wersja robocza.")
    for wpis in (pierwszy, drugi):
        opublikuj(client, wpis["id"])
    wyniki = client.get("/api/portal/szukaj", params={"q": "pompy ciepła"}).json()
    assert [pozycja["slug"] for pozycja in wyniki["items"]] == [pierwszy["slug"]]
    assert trzeci["slug"] not in [pozycja["slug"] for pozycja in wyniki["items"]]
    # Zapytanie bez znaków diakrytycznych trafia w ten sam wpis.
    assert client.get("/api/portal/szukaj", params={"q": "pompy cieplA"}).json()["total"] == 1
    assert client.get("/api/portal/szukaj", params={"q": "dom", "typ": "wiedza"}).json()["total"] == 1
    assert client.get("/api/portal/szukaj", params={"q": ""}).json()["total"] == 0


def test_wyszukiwanie_nie_trafia_w_srodek_wyrazu(client: TestClient, settings: Settings) -> None:
    """„or” nie jest trafieniem w „który”.

    Dopasowanie ``LIKE '%slowo%'`` wchodziło w środek wyrazów, więc dwuliterowe zapytanie
    wyciągało z bazy wszystko — a wynik wyglądał, jakby wyszukiwarka zgadywała.
    """
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(
        client, title="Który moduł wybrać", body="Opis modułu, który podpowiada wybór."
    )
    opublikuj(client, wpis["id"])

    assert client.get("/api/portal/szukaj", params={"q": "or"}).json()["total"] == 0
    # Początek wyrazu nadal jest trafieniem — na tym stoi wyszukiwanie po rdzeniu słowa.
    assert client.get("/api/portal/szukaj", params={"q": "modul"}).json()["total"] == 1
    assert client.get("/api/portal/szukaj", params={"q": "ktory"}).json()["total"] == 1


def test_lista_z_filtrem_znacznika(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client, tags=["Energia"])
    opublikuj(client, wpis["id"])
    assert client.get("/api/portal/tresci", params={"tag": "Energia"}).json()["total"] == 1
    assert client.get("/api/portal/tresci", params={"tag": "Podatki"}).json()["total"] == 0
    assert client.get("/api/portal/znaczniki").json() == [{"tag": "Energia", "count": 1}]


# --- kanały SEO -----------------------------------------------------------------------------------


def test_robots_zamyka_aplikacje(client: TestClient) -> None:
    odpowiedz = client.get("/robots.txt")
    assert odpowiedz.status_code == 200
    assert "Disallow: /api/" in odpowiedz.text
    assert "Allow: /portal" in odpowiedz.text
    assert "Sitemap: https://danaco-nexus.pl/sitemap.xml" in odpowiedz.text


def test_llms_txt_opisuje_produkt_i_strony(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client, title="Wpis dla asystentów")
    opublikuj(client, wpis["id"])
    odpowiedz = client.get("/llms.txt")
    assert odpowiedz.status_code == 200
    assert odpowiedz.text.startswith("# Danaco Nexus\n")
    assert "https://danaco-nexus.pl/portal/cennik" in odpowiedz.text
    assert "Wpis dla asystentów" in odpowiedz.text
    assert "/portal/szukaj" not in odpowiedz.text


def test_mapa_witryny_i_kanal_atom(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client, title="Wpis w kanale")
    opublikuj(client, wpis["id"])
    mapa = client.get("/sitemap.xml")
    assert mapa.status_code == 200
    assert "https://danaco-nexus.pl/portal/cennik" in mapa.text
    assert f"https://danaco-nexus.pl/portal/blog/{wpis['slug']}" in mapa.text
    atom = client.get("/portal/atom.xml")
    assert atom.headers["content-type"].startswith("application/atom+xml")
    assert "<title>Wpis w kanale</title>" in atom.text
    assert client.get("/portal/rss.xml").text == atom.text


def test_mapa_witryny_pomija_pozycje_noindex(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    wpis = utworz_tresc(client, title="Strona techniczna", seo={"noindex": True})
    opublikuj(client, wpis["id"])
    assert f"/portal/blog/{wpis['slug']}" not in client.get("/sitemap.xml").text


def test_kanal_escapuje_znaki_xml(settings: Settings) -> None:
    pozycje = [
        type(
            "Pozycja",
            (),
            {
                "title": "Ceny < 100 zł & więcej",
                "slug": "ceny",
                "kind": "blog",
                "excerpt": "Zajawka",
                "author": "",
                "tags": [],
                "seo": {},
                "published_at": None,
                "updated_at": None,
            },
        )()
    ]
    wynik = kanaly.atom("https://danaco-nexus.pl", pozycje)  # type: ignore[arg-type]
    assert "&lt; 100 zł &amp; więcej" in wynik


# --- konta klientów -------------------------------------------------------------------------------


def test_rejestracja_logowanie_i_profil(client: TestClient) -> None:
    dane = zarejestruj(client)
    assert dane["email"] == "klient@example.com"
    assert client.get("/api/portal/konto/ja").json()["name"] == "Jan Kowalski"
    zmiana = client.patch(
        "/api/portal/konto/profil", json={"name": "Jan Nowak", "company": "Danaco"}, headers=HEADERS
    )
    assert zmiana.json()["company"] == "Danaco"
    assert client.post("/api/portal/konto/wylogowanie", headers=HEADERS).status_code == 200
    assert client.get("/api/portal/konto/ja").status_code == 401
    zalogowanie = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200
    assert zalogowanie.json()["last_login_at"] is not None


def test_rejestracja_odrzuca_zajety_adres_i_krotkie_haslo(client: TestClient) -> None:
    zarejestruj(client)
    powtorzona = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert powtorzona.status_code == 422
    krotkie = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "inny@example.com", "password": "krotkie"},
        headers=HEADERS,
    )
    assert krotkie.status_code == 422


def test_rejestracje_mozna_wylaczyc(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_REJESTRACJA", "wylaczona")
    odpowiedz = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 403
    assert client.get("/api/portal/stan").json()["registration_open"] is False


def test_logowanie_klienta_ma_ograniczone_tempo(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "2")
    zarejestruj(client)
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 401
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 401
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 429


def test_naglowek_przekierowania_nie_obchodzi_limitu(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Klient spoza proxy nie zmienia klucza licznika nagłówkiem ``X-Forwarded-For``."""
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "2")
    monkeypatch.setenv("NEXUS_PORTAL_RESET_PROBY_15MIN", "2")
    zarejestruj(client)
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    kody = []
    for numer in range(4):
        naglowki = HEADERS | {"X-Forwarded-For": f"203.0.113.{numer}"}
        kody.append(client.post("/api/portal/konto/logowanie", json=zle, headers=naglowki).status_code)
    assert kody == [401, 401, 429, 429]

    prosby = []
    for numer in range(4):
        naglowki = HEADERS | {"X-Forwarded-For": f"198.51.100.{numer}, 203.0.113.9"}
        prosby.append(
            client.post(
                "/api/portal/konto/odzyskiwanie", json={"email": "klient@example.com"}, headers=naglowki
            ).status_code
        )
    assert prosby == [200, 200, 429, 429]


def test_za_proxy_liczy_sie_ostatni_wpis_przekierowania(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Za własnym proxy licznik rozróżnia klientów po adresie dopisanym przez proxy na końcu."""
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "3")
    dane = {"email": "nieznany@example.com", "password": "zle-haslo-2026"}
    with TestClient(create_app(settings), client=("127.0.0.1", 9000)) as lokalny:
        # Pierwszy wpis podstawia klient, ostatni dopisuje proxy – liczy się ostatni.
        rozni = [
            lokalny.post(
                "/api/portal/konto/logowanie",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"203.0.113.7, 198.51.100.{numer}"},
            ).status_code
            for numer in range(3)
        ]
        assert rozni == [401, 401, 401]
        ten_sam = [
            lokalny.post(
                "/api/portal/konto/logowanie",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"203.0.113.{numer}, 198.51.100.9"},
            ).status_code
            for numer in range(4)
        ]
        assert ten_sam == [401, 401, 401, 429]


def test_zmiana_limitu_prob_dziala_bez_restartu(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "1")
    zarejestruj(client)
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 401
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 429
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "50")
    assert client.post("/api/portal/konto/logowanie", json=zle, headers=HEADERS).status_code == 401


def test_zmiana_hasla_konczy_sesje(client: TestClient) -> None:
    zarejestruj(client)
    zla = client.post(
        "/api/portal/konto/haslo",
        json={"current_password": "nie-to-haslo", "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert zla.status_code == 401
    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert client.get("/api/portal/konto/ja").status_code == 401
    ponowne = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert ponowne.status_code == 200


def _ustaw_administratora(settings: Settings) -> None:
    """Logowanie do aplikacji wymaga konta administratora instalacji — bez niego serwer
    odpowiada 503, zanim sprawdzi konto klienta. Ustawienie hasła kończy sesje, więc raz na test."""

    async def ustaw() -> None:
        database = Database(settings.database_url)
        await set_admin_credentials(database, "admin", HASLO_ADMINISTRATORA)
        await database.close()

    asyncio.run(ustaw())


def _okno_aplikacji(client: TestClient) -> TestClient:
    """Drugie urządzenie klienta: osobne ciasteczka, ta sama aplikacja."""
    okno = TestClient(client.app)
    zalogowanie = okno.post(
        "/api/auth/login",
        json={"username": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200, zalogowanie.text
    assert okno.get("/api/konto").status_code == 200
    return okno


def test_zmiana_hasla_w_portalu_wylogowuje_okna_aplikacji(client: TestClient, settings: Settings) -> None:
    """Hasło zmienia się po to, żeby odciąć urządzenie, które je zna — także okno aplikacji."""
    zarejestruj(client)
    _ustaw_administratora(settings)
    telefon = _okno_aplikacji(client)

    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )

    assert zmiana.status_code == 200
    assert telefon.get("/api/konto").status_code == 401


def test_zmiana_hasla_w_aplikacji_zostawia_tylko_biezace_okno(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    _ustaw_administratora(settings)
    komputer = _okno_aplikacji(client)
    telefon = _okno_aplikacji(client)

    zmiana = komputer.post(
        "/api/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-aplikacji",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )

    assert zmiana.status_code == 200, zmiana.text
    assert komputer.get("/api/konto").status_code == 200
    assert telefon.get("/api/konto").status_code == 401


def _klucz(okno: TestClient, rodzaj: str, dla_innego_urzadzenia: bool = False) -> dict[str, str]:
    """Klucz urządzenia założony z okna aplikacji; zwraca nagłówek ``Authorization``."""
    zalozony = okno.post(
        "/api/urzadzenia",
        json={"name": rodzaj, "kind": rodzaj, "dla_innego_urzadzenia": dla_innego_urzadzenia},
        headers=HEADERS,
    )
    assert zalozony.status_code == 201, zalozony.text
    return {"Authorization": f"Bearer {zalozony.json()['token']}"}


def test_zmiana_hasla_z_wylogowaniem_cofa_klucze_okien_i_klucze_innych_urzadzen(
    client: TestClient, settings: Settings
) -> None:
    """„Wyloguj mnie ze wszystkich urządzeń” odcina każde urządzenie — także rozszerzenie.

    Klucz okna wskazuje sesję, z której go założono, a klucz rozszerzenia nie ma sesji: oba
    dają pełny dostęp bez hasła, więc po zmianie hasła z wylogowaniem oba przestają działać.
    """
    zarejestruj(client)
    _ustaw_administratora(settings)
    telefon = _okno_aplikacji(client)
    klucz_telefonu = _klucz(telefon, "android")
    klucz_rozszerzenia = _klucz(telefon, "rozszerzenie", dla_innego_urzadzenia=True)
    obcy = TestClient(client.app)
    assert obcy.get("/api/conversations", headers=klucz_telefonu).status_code == 200

    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )

    assert zmiana.status_code == 200
    assert obcy.get("/api/conversations", headers=klucz_telefonu).status_code == 401
    assert obcy.get("/api/conversations", headers=klucz_rozszerzenia).status_code == 401


def test_zmiana_hasla_bez_wylogowania_zostawia_sesje_i_klucze(client: TestClient, settings: Settings) -> None:
    """Bez zaznaczenia „Wyloguj mnie ze wszystkich urządzeń” zmienia się tylko hasło."""
    zarejestruj(client)
    _ustaw_administratora(settings)
    telefon = _okno_aplikacji(client)
    klucz_telefonu = _klucz(telefon, "android")
    klucz_rozszerzenia = _klucz(telefon, "rozszerzenie", dla_innego_urzadzenia=True)
    obcy = TestClient(client.app)

    w_portalu = client.post(
        "/api/portal/konto/haslo",
        json={"current_password": HASLO_KLIENTA, "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    w_aplikacji = telefon.post(
        "/api/konto/haslo",
        json={"current_password": "nowe-haslo-portalu", "new_password": "nowe-haslo-aplikacji"},
        headers=HEADERS,
    )

    assert w_portalu.status_code == 200 and w_aplikacji.status_code == 200, w_aplikacji.text
    assert konta.COOKIE_NAME not in w_portalu.headers.get("set-cookie", "")
    assert client.get("/api/portal/konto/ja").status_code == 200
    assert telefon.get("/api/konto").status_code == 200
    assert obcy.get("/api/conversations", headers=klucz_telefonu).status_code == 200
    assert obcy.get("/api/conversations", headers=klucz_rozszerzenia).status_code == 200
    ponowne = TestClient(client.app).post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": "nowe-haslo-aplikacji"},
        headers=HEADERS,
    )
    assert ponowne.status_code == 200


def test_zmiana_hasla_kluczem_urzadzenia_zostawia_tylko_ten_klucz(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    _ustaw_administratora(settings)
    okno = _okno_aplikacji(client)
    klucz_desktopu = _klucz(okno, "desktop", dla_innego_urzadzenia=True)
    klucz_rozszerzenia = _klucz(okno, "rozszerzenie", dla_innego_urzadzenia=True)
    urzadzenie = TestClient(client.app)

    zmiana = urzadzenie.post(
        "/api/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-z-desktopu",
            "wyloguj_wszedzie": True,
        },
        headers=klucz_desktopu,
    )

    assert zmiana.status_code == 200, zmiana.text
    assert urzadzenie.get("/api/conversations", headers=klucz_desktopu).status_code == 200
    assert urzadzenie.get("/api/conversations", headers=klucz_rozszerzenia).status_code == 401


def test_nowe_haslo_administratora_z_wylogowaniem_cofa_jego_klucze_urzadzen(
    client: TestClient, settings: Settings
) -> None:
    zaloguj_administratora(client, settings)
    klucz = _klucz(client, "rozszerzenie", dla_innego_urzadzenia=True)
    obcy = TestClient(client.app)

    async def ustaw(wyloguj_wszedzie: bool) -> None:
        database = Database(settings.database_url)
        await set_admin_credentials(
            database, "admin", HASLO_ADMINISTRATORA, wyloguj_wszedzie=wyloguj_wszedzie
        )
        await database.close()

    asyncio.run(ustaw(False))
    assert obcy.get("/api/conversations", headers=klucz).status_code == 200
    asyncio.run(ustaw(True))
    assert obcy.get("/api/conversations", headers=klucz).status_code == 401


def test_zmiana_hasla_w_aplikacji_zostawia_klucz_biezacego_okna(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    _ustaw_administratora(settings)
    komputer = _okno_aplikacji(client)
    telefon = _okno_aplikacji(client)
    klucz_komputera = _klucz(komputer, "desktop")
    klucz_telefonu = _klucz(telefon, "android")

    zmiana = komputer.post(
        "/api/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-aplikacji",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )

    assert zmiana.status_code == 200, zmiana.text
    obcy = TestClient(client.app)
    assert obcy.get("/api/conversations", headers=klucz_komputera).status_code == 200
    assert obcy.get("/api/conversations", headers=klucz_telefonu).status_code == 401


def test_odzyskiwanie_wysyla_wiadomosc_dopiero_po_odpowiedzi(
    client: TestClient, nadawca: NadawcaTestowy, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Czas odpowiedzi nie zależy od istnienia konta: połączenie SMTP idzie po odpowiedzi."""
    zarejestruj(client)
    client.post("/api/portal/konto/wylogowanie", headers=HEADERS)
    kolejnosc: list[str] = []
    zapis_wiadomosci = nadawca.wyslij

    def wyslij(odbiorca: str, wiadomosc_portalu: Wiadomosc) -> None:
        kolejnosc.append("wiadomość")
        zapis_wiadomosci(odbiorca, wiadomosc_portalu)

    monkeypatch.setattr(nadawca, "wyslij", wyslij)
    aplikacja = client.app

    async def z_zapisem_odpowiedzi(scope: Any, receive: Any, send: Any) -> None:
        async def wyslij_odpowiedz(komunikat: dict[str, Any]) -> None:
            if komunikat["type"] == "http.response.body" and not komunikat.get("more_body", False):
                kolejnosc.append("odpowiedź")
            await send(komunikat)

        await aplikacja(scope, receive, wyslij_odpowiedz)

    prosba = TestClient(z_zapisem_odpowiedzi).post(
        "/api/portal/konto/odzyskiwanie", json={"email": "klient@example.com"}, headers=HEADERS
    )

    assert prosba.status_code == 200
    assert kolejnosc == ["odpowiedź", "wiadomość"]


def test_odzyskiwanie_hasla_tokenem(client: TestClient, nadawca: NadawcaTestowy) -> None:
    zarejestruj(client)
    client.post("/api/portal/konto/wylogowanie", headers=HEADERS)
    prosba = client.post(
        "/api/portal/konto/odzyskiwanie", json={"email": "klient@example.com"}, headers=HEADERS
    )
    assert prosba.status_code == 200
    token = nadawca.ostatni_token
    ustawienie = client.post(
        "/api/portal/konto/odzyskiwanie/potwierdz",
        json={"token": token, "password": "odzyskane-haslo-2026"},
        headers=HEADERS,
    )
    assert ustawienie.status_code == 200
    # Token jest jednorazowy.
    assert client.post(
        "/api/portal/konto/odzyskiwanie/potwierdz",
        json={"token": token, "password": "inne-haslo-2026"},
        headers=HEADERS,
    ).status_code == 422
    zalogowanie = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": "odzyskane-haslo-2026"},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200


def test_odzyskiwanie_nie_zdradza_istnienia_konta(client: TestClient, nadawca: NadawcaTestowy) -> None:
    odpowiedz = client.post(
        "/api/portal/konto/odzyskiwanie", json={"email": "nieznany@example.com"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200
    assert nadawca.wiadomosci == []


def test_odzyskiwanie_ma_ograniczone_tempo(
    client: TestClient, nadawca: NadawcaTestowy, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_RESET_PROBY_15MIN", "1")
    dane = {"email": "klient@example.com"}
    assert client.post("/api/portal/konto/odzyskiwanie", json=dane, headers=HEADERS).status_code == 200
    assert client.post("/api/portal/konto/odzyskiwanie", json=dane, headers=HEADERS).status_code == 429


def test_zmiana_hasla_ma_ograniczone_tempo(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "2")
    zarejestruj(client)
    zle = {"current_password": "nie-to-haslo", "new_password": "nowe-haslo-portalu"}
    assert client.post("/api/portal/konto/haslo", json=zle, headers=HEADERS).status_code == 401
    assert client.post("/api/portal/konto/haslo", json=zle, headers=HEADERS).status_code == 401
    assert client.post("/api/portal/konto/haslo", json=zle, headers=HEADERS).status_code == 429


def test_zmiana_hasla_powiadamia_poczta(client: TestClient, nadawca: NadawcaTestowy) -> None:
    zarejestruj(client)
    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={"current_password": HASLO_KLIENTA, "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    odbiorca, temat, tresc_wiadomosci = nadawca.wiadomosci[-1]
    assert odbiorca == "klient@example.com"
    assert "hasło" in temat.lower()
    assert "https://danaco-nexus.pl/portal/konto" in tresc_wiadomosci


def test_zmiana_hasla_kasuje_ciasteczko_sesji(client: TestClient) -> None:
    zarejestruj(client)
    assert client.cookies.get(konta.COOKIE_NAME)
    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert konta.COOKIE_NAME in zmiana.headers.get("set-cookie", "")
    assert client.cookies.get(konta.COOKIE_NAME) is None


def test_nowe_haslo_musi_sie_roznic_od_obecnego(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz = client.post(
        "/api/portal/konto/haslo",
        json={"current_password": HASLO_KLIENTA, "new_password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert "różnić od obecnego" in odpowiedz.json()["detail"]
    # Sesja trwa dalej – odrzucona zmiana niczego nie kasuje.
    assert client.get("/api/portal/konto/ja").status_code == 200


def test_haslo_nie_moze_powtarzac_adresu(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "dlugi.adres@example.com", "password": "dlugi.adres@example.com"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert "adresu e-mail" in odpowiedz.json()["detail"]


def test_komunikaty_bledow_mowia_co_zrobic(client: TestClient) -> None:
    zarejestruj(client)
    zajety = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert "Zaloguj się albo odzyskaj hasło" in zajety.json()["detail"]
    krotkie = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "inny@example.com", "password": "krotkie"},
        headers=HEADERS,
    )
    assert "co najmniej 12" in krotkie.json()["detail"]
    client.post("/api/portal/konto/wylogowanie", headers=HEADERS)
    zle = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": "zle-haslo-2026"},
        headers=HEADERS,
    )
    assert "ustaw nowe hasło" in zle.json()["detail"]
    assert "Zaloguj się do portalu" in client.get("/api/portal/konto/ja").json()["detail"]


def test_sesja_gasnie_po_bezczynnosci(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    assert client.get("/api/portal/konto/ja").status_code == 200
    postarz_sesje(settings, konta.BEZCZYNNOSC.days + 1)
    odpowiedz = client.get("/api/portal/konto/ja")
    assert odpowiedz.status_code == 401
    assert "Sesja wygasła" in odpowiedz.json()["detail"]
    assert liczba_sesji(settings) == 1
    # Kolejne logowanie sprząta bezczynne sesje – w bazie zostaje wyłącznie sesja świeża.
    zalogowanie = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200
    assert liczba_sesji(settings) == 1
    assert client.get("/api/portal/konto/ja").status_code == 200


# --- usunięcie konta ------------------------------------------------------------------------------


def test_usuniecie_konta_wymaga_sesji_i_naglowka(client: TestClient) -> None:
    dane = {"password": HASLO_KLIENTA, "confirmation": "USUWAM"}
    assert client.post("/api/portal/konto/usuniecie", json=dane).status_code == 401
    zarejestruj(client)
    assert client.post("/api/portal/konto/usuniecie", json=dane).status_code == 403


def test_usuniecie_konta_wymaga_hasla_i_slowa_potwierdzenia(client: TestClient) -> None:
    zarejestruj(client)
    bez_slowa = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO_KLIENTA, "confirmation": "tak"},
        headers=HEADERS,
    )
    assert bez_slowa.status_code == 422
    assert "USUWAM" in bez_slowa.json()["detail"]
    zle_haslo = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": "nie-to-haslo", "confirmation": "USUWAM"},
        headers=HEADERS,
    )
    assert zle_haslo.status_code == 401
    assert client.get("/api/portal/konto/ja").status_code == 200


def test_usuniecie_konta_kasuje_dane_i_konczy_sesje(
    client: TestClient, settings: Settings, nadawca: NadawcaTestowy
) -> None:
    zarejestruj(client)
    usuniecie = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO_KLIENTA, "confirmation": "usuwam"},
        headers=HEADERS,
    )
    assert usuniecie.status_code == 200
    assert nadawca.wiadomosci[-1][0] == "klient@example.com"
    assert client.get("/api/portal/konto/ja").status_code == 401
    assert liczba_sesji(settings) == 0
    ponowne = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert ponowne.status_code == 401
    zaloguj_administratora(client, settings)
    assert client.get("/api/portal/admin/klienci").json() == []
    # Adres jest znowu wolny – można założyć konto od nowa.
    assert zarejestruj(client)["email"] == "klient@example.com"


def test_nieudane_usuniecie_danych_zostawia_konto_w_calosci(
    client: TestClient, nadawca: NadawcaTestowy, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Błąd w transakcji usuwania nie może zostawić sesji i danych konta, którego już nie ma."""
    from nexus import usuwanie_konta

    zarejestruj(client)

    async def awaria(*_: object) -> None:
        raise RuntimeError("zerwane połączenie z bazą")

    monkeypatch.setattr(usuwanie_konta.oidc, "usun_konto", awaria)
    with pytest.raises(RuntimeError):
        client.post(
            "/api/portal/konto/usuniecie",
            json={"password": HASLO_KLIENTA, "confirmation": "USUWAM"},
            headers=HEADERS,
        )

    assert client.get("/api/portal/konto/ja").status_code == 200, "konto zostaje, gdy jego dane zostały"
    assert client.get("/api/konto").json()["wlasne_konto"] is True


def test_usuniecie_konta_najpierw_zatrzymuje_trwajace_zadanie(
    client: TestClient, settings: Settings, nadawca: NadawcaTestowy, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Trwający przebieg dostaje polecenie zatrzymania; dopóki trwa, konto i jego dane zostają (409)."""
    import uuid

    from nexus import usuwanie_konta
    from nexus.db import Conversation, Run

    konto = uuid.UUID(zarejestruj(client)["id"])
    monkeypatch.setattr(usuwanie_konta, "ZATRZYMANIE_PRZED_USUNIECIEM_S", 0.3, raising=False)

    async def trwajace_zadanie() -> uuid.UUID:
        database = Database(settings.database_url)
        async with database.session() as session:
            rozmowa = Conversation(owner_id=konto, title="Raport")
            session.add(rozmowa)
            await session.flush()
            przebieg = Run(conversation_id=rozmowa.id, status="running")
            session.add(przebieg)
            await session.flush()
            identyfikator = przebieg.id
        await database.close()
        return identyfikator

    async def stan(identyfikator: uuid.UUID) -> tuple[str, bool] | None:
        database = Database(settings.database_url)
        async with database.session() as session:
            przebieg = await session.get(Run, identyfikator)
            wynik = (przebieg.status, przebieg.cancel_requested) if przebieg else None
        await database.close()
        return wynik

    przebieg = asyncio.run(trwajace_zadanie())
    usuniecie = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO_KLIENTA, "confirmation": "USUWAM"},
        headers=HEADERS,
    )

    assert usuniecie.status_code == 409, usuniecie.text
    assert asyncio.run(stan(przebieg)) == ("running", True)
    assert client.get("/api/portal/konto/ja").status_code == 200


def test_konto_i_administrator_to_osobne_sesje(client: TestClient, settings: Settings) -> None:
    zaloguj_administratora(client, settings)
    assert client.get("/api/portal/konto/ja").status_code == 401
    assert client.get("/api/portal/stan").json()["admin"] is True


# --- formularz kontaktu ---------------------------------------------------------------------------


def test_formularz_kontaktu_trafia_do_panelu(client: TestClient, settings: Settings) -> None:
    wiadomosc = {
        "name": "Anna Kowalska",
        "email": "anna@example.com",
        "subject": "Pytanie o wdrożenie",
        "message": "Proszę o kontakt w sprawie wdrożenia dla zespołu.",
    }
    assert client.post("/api/portal/kontakt", json=wiadomosc, headers=HEADERS).status_code == 201
    assert client.post("/api/portal/kontakt", json=wiadomosc).status_code == 403
    assert client.get("/api/portal/admin/wiadomosci").status_code == 401
    zaloguj_administratora(client, settings)
    skrzynka = client.get("/api/portal/admin/wiadomosci").json()
    assert skrzynka[0]["email"] == "anna@example.com"


def test_formularz_kontaktu_ma_ograniczone_tempo(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_KONTAKT_PROBY_15MIN", "1")
    wiadomosc = {"name": "Anna", "email": "anna@example.com", "message": "Treść zapytania o ofertę."}
    assert client.post("/api/portal/kontakt", json=wiadomosc, headers=HEADERS).status_code == 201
    assert client.post("/api/portal/kontakt", json=wiadomosc, headers=HEADERS).status_code == 429


# --- konfiguracja ---------------------------------------------------------------------------------


def test_ustawienia_portalu_maja_bezpieczne_wartosci(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_RESET_TTL_MINUTES", "9999")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "nieznany")
    portal = portal_settings(settings)
    assert portal.reset_ttl_minutes == 240
    assert portal.mail_sender == "dziennik"
    assert portal.base_url == "https://danaco-nexus.pl"


def test_nadawca_zastepczy_zapisuje_w_dzienniku(
    settings: Settings, caplog: pytest.LogCaptureFixture
) -> None:
    """Dziennik dostaje odbiorcę i temat, a nie treść: odsyłacz z tokenem przejmowałby konto."""
    portal = portal_settings(settings)
    tresc_z_tokenem = "Odsyłacz: https://danaco-nexus.pl/portal/konto?token=tajny-token-resetu"
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        nadawca = poczta_portalu.nadawca(settings, portal)
        nadawca.wyslij("klient@example.com", wiadomosc(tekst=tresc_z_tokenem))
    assert "k***@example.com" in caplog.text and "klient@example.com" not in caplog.text
    assert "Temat" in caplog.text
    assert "token=" not in caplog.text
    assert "tajny-token-resetu" not in caplog.text


def test_wyslij_oddaje_wiadomosc_nadawcy(
    settings: Settings, nadawca: NadawcaTestowy
) -> None:
    poczta_portalu.wyslij(settings, portal_settings(settings), "klient@example.com", wiadomosc())
    assert nadawca.wiadomosci == [("klient@example.com", "Temat", "Treść")]


def test_wyslij_zapisuje_w_dzienniku_gdy_wysylka_zawiedzie(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    class NadawcaAwaryjny:
        def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc) -> None:
            raise poczta_portalu.BladWysylki("Serwer poczty nie odpowiada.")

    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: NadawcaAwaryjny())
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        z_tokenem = wiadomosc(tekst="Odsyłacz ?token=abc123")
        poczta_portalu.wyslij(settings, portal_settings(settings), "klient@example.com", z_tokenem)
    assert "nie powiodła się" in caplog.text
    assert "Serwer poczty nie odpowiada." in caplog.text
    assert "k***@example.com" in caplog.text and "klient@example.com" not in caplog.text
    assert "token=" not in caplog.text and "abc123" not in caplog.text


def test_wysylka_poczty_nie_blokuje_petli_zdarzen(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Nadawca jest synchroniczny (smtplib), więc API musi wołać go w wątku, nie na pętli."""

    class NadawcaSprawdzajacyPetle:
        def __init__(self) -> None:
            self.poza_petla = False

        def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc) -> None:
            try:
                asyncio.get_running_loop()
            except RuntimeError:
                self.poza_petla = True

    sprawdzajacy = NadawcaSprawdzajacyPetle()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: sprawdzajacy)
    zarejestruj(client)
    zmiana = client.post(
        "/api/portal/konto/haslo",
        json={"current_password": HASLO_KLIENTA, "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert sprawdzajacy.poza_petla is True


# --- poczta systemowa: konto noreply@ na własnym serwerze poczty ------------------------------------

KONTO_SYSTEMOWE = "noreply@danaco-nexus.pl"
#: Adresy publiczne serwerów poczty — tylko takie przepuszcza kontrola połączeń w ``nexus.mail``.
ADRESY_SERWEROW = {"mail.danaco-nexus.pl": "5.39.69.152", "mail.danaco-group.pl": "57.128.253.74"}


@pytest.fixture
def serwer_smtp(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """Atrapa SMTP (host, port, login, koperta, wiadomość) i DNS z adresami publicznymi serwerów."""
    wyslane: list[dict[str, Any]] = []

    class SmtpTestowy:
        def __init__(self, host: str, port: int, context: Any = None, timeout: float | None = None) -> None:
            self.polaczenie: dict[str, Any] = {"host": host, "port": port}

        def __enter__(self) -> SmtpTestowy:
            return self

        def __exit__(self, *_exc: object) -> None:
            return None

        def login(self, user: str, password: str) -> None:
            self.polaczenie["login"] = user

        def send_message(
            self, message: Any, from_addr: str | None = None, to_addrs: list[str] | None = None
        ) -> None:
            wyslane.append(
                {**self.polaczenie, "koperta": from_addr, "do": list(to_addrs or []), "wiadomosc": message}
            )

    prawdziwe = socket.getaddrinfo

    def getaddrinfo(host: Any, port: Any, *args: Any, **kwargs: Any) -> Any:
        if host in ADRESY_SERWEROW:
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ADRESY_SERWEROW[host], port))]
        return prawdziwe(host, port, *args, **kwargs)

    monkeypatch.setattr(smtplib, "SMTP_SSL", SmtpTestowy)
    monkeypatch.setattr(socket, "getaddrinfo", getaddrinfo)
    return wyslane


def zapisz_skrzynke_wlasciciela(settings: Settings) -> Path:
    """Lista skrzynek administratora w module Poczta: jedna skrzynka, domyślna."""
    plik = mail.config_path(settings)
    plik.parent.mkdir(parents=True, exist_ok=True)
    konto = {
        "login": "biuro@danaco-group.pl",
        "password": "haslo-biura",
        "imap_host": "mail.danaco-group.pl",
        "smtp_host": "mail.danaco-group.pl",
    }
    plik.write_text(json.dumps({"default": konto["login"], "accounts": [konto]}), encoding="utf-8")
    return plik


def zapisz_konto_systemowe(plik: Path) -> Path:
    """Plik konta systemowego — nazwa serwera z certyfikatu i port 465, nie 127.0.0.1."""
    plik.parent.mkdir(parents=True, exist_ok=True)
    konto = {
        "login": KONTO_SYSTEMOWE,
        "password": "haslo-systemowe",
        "imap_host": "mail.danaco-nexus.pl",
        "smtp_host": "mail.danaco-nexus.pl",
        "smtp_port": 465,
        "smtp_security": "ssl",
    }
    plik.write_text(json.dumps(konto), encoding="utf-8")
    return plik


def test_poczta_systemowa_wychodzi_kontem_noreply_z_osobnego_pliku(
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    serwer_smtp: list[dict[str, Any]],
) -> None:
    """``NEXUS_PORTAL_MAIL_KONTO`` wybiera konto systemowe z osobnego pliku (plan W3c pkt 1).

    Koperta i nagłówek From niosą ten sam adres (zgodność DMARC), a skrzynki właściciela
    w module Poczta zostają bez zmian — konto systemowe nie staje się jego skrzynką domyślną.
    """
    skrzynki = zapisz_skrzynke_wlasciciela(settings)
    przed = skrzynki.read_text(encoding="utf-8")
    plik = zapisz_konto_systemowe(tmp_path / "konfiguracja" / "poczta-systemowa.json")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO_PLIK", str(plik))
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_FROM", KONTO_SYSTEMOWE)

    poczta_portalu.wyslij(settings, portal_settings(settings), "klient@example.com", wiadomosc())

    [wyslana] = serwer_smtp
    assert (wyslana["host"], wyslana["port"]) == ("mail.danaco-nexus.pl", 465)
    assert wyslana["login"] == wyslana["koperta"] == KONTO_SYSTEMOWE
    assert parseaddr(str(wyslana["wiadomosc"]["From"])) == ("Danaco Nexus", KONTO_SYSTEMOWE)
    assert wyslana["do"] == ["klient@example.com"]
    assert skrzynki.read_text(encoding="utf-8") == przed
    assert [konto.address for konto in mail.load_accounts(settings)] == ["biuro@danaco-group.pl"]


def test_wiadomosc_przyjeta_przez_serwer_zostawia_slad_w_dzienniku(
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    serwer_smtp: list[dict[str, Any]],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Wiadomość przyjęta przez serwer SMTP zostawia wpis: konto, odbiorca, kod i Message-ID.

    Dziennik aplikacji milczał o poczcie, która wyszła — 29.09.2026 odpowiedź na pytanie „czy
    poczta w ogóle wychodzi” dał dopiero dziennik serwera poczty. Adresy są zamaskowane (Z35),
    a treść z odsyłaczem do dziennika nie trafia.
    """
    plik = zapisz_konto_systemowe(tmp_path / "poczta-systemowa.json")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO_PLIK", str(plik))
    tresc_z_odsylaczem = "https://danaco-nexus.pl/portal/konto?token=Sekret-123"

    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        poczta_portalu.wyslij(
            settings, portal_settings(settings), "klient@example.com", wiadomosc(tekst=tresc_z_odsylaczem)
        )

    [wyslana] = serwer_smtp
    assert "przekazana serwerowi SMTP kontem n***@danaco-nexus.pl" in caplog.text
    assert "do k***@example.com" in caplog.text
    assert "[reset-hasla]" in caplog.text
    assert str(wyslana["wiadomosc"]["Message-ID"]) in caplog.text
    assert "klient@example.com" not in caplog.text and KONTO_SYSTEMOWE not in caplog.text
    assert "token=" not in caplog.text and "Sekret-123" not in caplog.text


def test_bez_konta_systemowego_poczta_portalu_idzie_jak_dotad(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, serwer_smtp: list[dict[str, Any]]
) -> None:
    """Bez nowych ustawień (stary serwer bez własnej poczty) nadawca SMTP bierze skrzynkę domyślną."""
    zapisz_skrzynke_wlasciciela(settings)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")

    poczta_portalu.wyslij(settings, portal_settings(settings), "klient@example.com", wiadomosc())

    [wyslana] = serwer_smtp
    assert wyslana["host"] == "mail.danaco-group.pl"
    assert wyslana["login"] == wyslana["koperta"] == "biuro@danaco-group.pl"


def test_konto_systemowe_bez_pliku_nie_wysyla_skrzynka_wlasciciela(
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    serwer_smtp: list[dict[str, Any]],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Brak pliku konta systemowego to brak poczty systemowej, a nie wysyłka z prywatnej skrzynki."""
    zapisz_skrzynke_wlasciciela(settings)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    portal = portal_settings(settings)

    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        assert isinstance(poczta_portalu.nadawca(settings, portal), poczta_portalu.NadawcaDoDziennika)
        poczta_portalu.wyslij(settings, portal, "klient@example.com", wiadomosc())

    assert serwer_smtp == []
    assert poczta_portalu.PLIK_KONTA_SYSTEMOWEGO in caplog.text


def test_stan_portalu_widzi_konto_systemowe_bez_skrzynki_wlasciciela(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Produkcja 28.09.2026: poczta wychodzi kontem systemowym, skrzynki właściciela nie ma.

    Stan pytał o skrzynkę właściciela, więc ekran „Odzyskaj hasło” mówił klientowi, że odsyłacz
    nie dojdzie, choć wiadomość wychodziła. Stan idzie za tą samą regułą co nadawca.
    """
    plik = tmp_path / "konfiguracja" / "poczta-systemowa.json"
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO_PLIK", str(plik))
    assert client.get("/api/portal/stan").json()["poczta_dziala"] is False

    zapisz_konto_systemowe(plik)
    assert client.get("/api/portal/stan").json()["poczta_dziala"] is True

    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "dziennik")
    assert client.get("/api/portal/stan").json()["poczta_dziala"] is False


def test_blad_smtp_nie_zostawia_tokenow_w_dzienniku(
    client: TestClient,
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    serwer_smtp: list[dict[str, Any]],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Przy błędzie SMTP dziennik mówi, komu i dlaczego nie wysłano — bez ``token=`` i ``potwierdzenie=``."""
    plik = zapisz_konto_systemowe(tmp_path / "poczta-systemowa.json")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO_PLIK", str(plik))
    testowy: Any = smtplib.SMTP_SSL

    class SmtpZerwany(testowy):
        def send_message(self, *_args: Any, **_kwargs: Any) -> None:
            raise smtplib.SMTPServerDisconnected("Połączenie zerwane")

    monkeypatch.setattr(smtplib, "SMTP_SSL", SmtpZerwany)

    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        zarejestruj(client)
        client.post("/api/portal/konto/wylogowanie", headers=HEADERS)
        prosba = client.post(
            "/api/portal/konto/odzyskiwanie", json={"email": "klient@example.com"}, headers=HEADERS
        )

    assert prosba.status_code == 200
    assert serwer_smtp == []
    assert "nie powiodła się" in caplog.text and "Połączenie zerwane" in caplog.text
    # Nieudana wysyłka nie zostawia wpisu o wiadomości przekazanej serwerowi.
    assert "przekazana serwerowi" not in caplog.text
    assert "k***@example.com" in caplog.text and "klient@example.com" not in caplog.text
    assert "token=" not in caplog.text
    assert "potwierdzenie=" not in caplog.text


def test_diagnostyka_pilnuje_zgodnosci_naglowka_from_z_koperta(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Wiadomość z From w innej domenie niż konto wychodzi, ale nie przechodzi DMARC u odbiorcy."""
    from nexus.doctor import check_poczta_portalu

    plik = zapisz_konto_systemowe(tmp_path / "poczta-systemowa.json")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_NADAWCA", "smtp")
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO", KONTO_SYSTEMOWE)
    monkeypatch.setenv("NEXUS_PORTAL_MAIL_KONTO_PLIK", str(plik))

    zgodna = asyncio.run(check_poczta_portalu(settings))
    assert zgodna.ok is True
    assert KONTO_SYSTEMOWE in zgodna.detail

    monkeypatch.setenv("NEXUS_PORTAL_MAIL_FROM", "Danaco Nexus <powiadomienia@danaco-group.pl>")
    rozjazd = asyncio.run(check_poczta_portalu(settings))
    assert rozjazd.ok is False
    assert "DMARC" in rozjazd.detail

    monkeypatch.setenv("NEXUS_PORTAL_MAIL_FROM", f"Danaco Nexus <{KONTO_SYSTEMOWE}>")
    assert asyncio.run(check_poczta_portalu(settings)).ok is True


# --- potwierdzenie adresu poczty ------------------------------------------------------------------


def test_rejestracja_wysyla_odsylacz_potwierdzenia(
    client: TestClient, nadawca: NadawcaTestowy
) -> None:
    dane = zarejestruj(client)
    assert dane["email_confirmed"] is False
    odbiorca, temat, tresc_wiadomosci = nadawca.wiadomosci[0]
    assert odbiorca == "klient@example.com"
    assert "potwierdź adres" in temat.lower()
    assert "https://danaco-nexus.pl/portal/konto?potwierdzenie=" in tresc_wiadomosci


def test_potwierdzenie_adresu_dziala_tylko_raz(
    client: TestClient, nadawca: NadawcaTestowy
) -> None:
    zarejestruj(client)
    token = nadawca.token_potwierdzenia("klient@example.com")
    pierwsze = client.post("/api/portal/konto/potwierdzenie", json={"token": token}, headers=HEADERS)
    assert pierwsze.status_code == 200
    assert client.get("/api/portal/konto/ja").json()["email_confirmed"] is True
    powtorne = client.post("/api/portal/konto/potwierdzenie", json={"token": token}, headers=HEADERS)
    assert powtorne.status_code == 422
    assert "wygasł albo został już użyty" in powtorne.json()["detail"]


def test_przeterminowany_odsylacz_potwierdzenia_jest_odrzucany(
    client: TestClient, settings: Settings, nadawca: NadawcaTestowy
) -> None:
    zarejestruj(client)
    token = nadawca.token_potwierdzenia("klient@example.com")
    postarz_potwierdzenia(settings)
    odpowiedz = client.post("/api/portal/konto/potwierdzenie", json={"token": token}, headers=HEADERS)
    assert odpowiedz.status_code == 422
    assert client.get("/api/portal/konto/ja").json()["email_confirmed"] is False


def test_konto_dziala_bez_skonfigurowanej_wysylki(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    """Bez nadawcy SMTP konto działa ze stanem „niepotwierdzony”, a dziennik nie dostaje odsyłacza.

    Tak jest dziś na serwerze bez własnej poczty (nadawca „dziennik”): w dzienniku zostaje
    odbiorca i temat wiadomości, bez tokenu potwierdzenia.
    """
    with caplog.at_level("INFO", logger="nexus.portal.poczta"):
        dane = zarejestruj(client)
    assert dane["email_confirmed"] is False
    assert "k***@example.com" in caplog.text and "klient@example.com" not in caplog.text
    assert "potwierdź adres" in caplog.text.lower()
    assert "potwierdzenie=" not in caplog.text
    assert client.get("/api/portal/konto/ja").status_code == 200
    zalogowanie = client.post(
        "/api/portal/konto/logowanie",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200
    assert zalogowanie.json()["email_confirmed"] is False


def test_ponowna_wysylka_potwierdzenia_wymaga_sesji_i_ma_limit(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, nadawca: NadawcaTestowy
) -> None:
    monkeypatch.setenv("NEXUS_PORTAL_RESET_PROBY_15MIN", "2")
    assert client.post("/api/portal/konto/potwierdzenie/wyslij", headers=HEADERS).status_code == 401
    zarejestruj(client)
    assert client.post("/api/portal/konto/potwierdzenie/wyslij").status_code == 403
    assert client.post("/api/portal/konto/potwierdzenie/wyslij", headers=HEADERS).status_code == 200
    assert client.post("/api/portal/konto/potwierdzenie/wyslij", headers=HEADERS).status_code == 200
    assert client.post("/api/portal/konto/potwierdzenie/wyslij", headers=HEADERS).status_code == 429
    # Nowy odsyłacz unieważnia poprzedni – działa wyłącznie token z ostatniej wiadomości.
    stary = nadawca.wiadomosci[0][2].split("potwierdzenie=")[1].split()[0]
    assert client.post(
        "/api/portal/konto/potwierdzenie", json={"token": stary}, headers=HEADERS
    ).status_code == 422
    nowy = nadawca.token_potwierdzenia("klient@example.com")
    assert client.post(
        "/api/portal/konto/potwierdzenie", json={"token": nowy}, headers=HEADERS
    ).status_code == 200


def test_usuniecie_konta_kasuje_tokeny_potwierdzenia(
    client: TestClient, settings: Settings, nadawca: NadawcaTestowy
) -> None:
    zarejestruj(client)
    token = nadawca.token_potwierdzenia("klient@example.com")
    usuniecie = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO_KLIENTA, "confirmation": "USUWAM"},
        headers=HEADERS,
    )
    assert usuniecie.status_code == 200
    assert client.post(
        "/api/portal/konto/potwierdzenie", json={"token": token}, headers=HEADERS
    ).status_code == 422


def test_siec_prywatna_nie_jest_zaufanym_proxy(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Proxy wdrożenia stoi na pętli zwrotnej; maszyna z sieci prywatnej nie rozsypuje licznika."""
    monkeypatch.setenv("NEXUS_PORTAL_LOGIN_PROBY_15MIN", "2")
    dane = {"email": "nieznany@example.com", "password": "zle-haslo-2026"}
    with TestClient(create_app(settings), client=("10.0.0.5", 9000)) as z_sieci:
        kody = [
            z_sieci.post(
                "/api/portal/konto/logowanie",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"198.51.100.{numer}"},
            ).status_code
            for numer in range(3)
        ]
    assert kody == [401, 401, 429]


def test_stan_sesji_nie_jest_bledem_dla_goscia(client: TestClient) -> None:
    """Pytanie „czy ktoś jest zalogowany” to stan, nie zasób chroniony.

    Portal pytał o to przez `/konto/ja`, które gościowi odpowiada 401 — przeglądarka
    zapisywała wtedy błąd w konsoli na każdej stronie publicznej, choć nic złego się nie
    działo. Ten punkt odpowiada gościowi zwyczajnie.
    """
    odpowiedz = client.get("/api/portal/konto/sesja", headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"konto": None}
    # Zasób chroniony nadal odmawia — to nie jest obejście uwierzytelnienia.
    assert client.get("/api/portal/konto/ja", headers=HEADERS).status_code == 401


KORZEN = Path(__file__).resolve().parents[2]
MATERIAL = """# Pierwsze uruchomienie

Pierwszy akapit materiału.

## Sekcja

Treść sekcji.
"""


def test_material_bierze_tytul_z_naglowka_i_nie_powiela_go_w_tresci(tmp_path: Path) -> None:
    """Stronę pozycji rysuje tytuł osobno, więc treść zaczyna się pod nagłówkiem."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / "03-pierwsze-uruchomienie.md").write_text(MATERIAL, encoding="utf-8")
    (katalog / "README.md").write_text("# Opis katalogu\n\nNie jest materiałem.\n", encoding="utf-8")

    materialy = wczytaj_katalog(katalog, "dokumentacja")

    assert len(materialy) == 1, "README nie jest materiałem"
    pozycja = materialy[0]
    assert (pozycja.slug, pozycja.tytul, pozycja.pozycja) == (
        "pierwsze-uruchomienie",
        "Pierwsze uruchomienie",
        3,
    )
    assert not pozycja.tresc_md.startswith("# ")
    assert pozycja.tresc_md.startswith("Pierwszy akapit")


@pytest.mark.parametrize(
    ("nazwa", "tresc_pliku"),
    [
        ("bez-numeru.md", MATERIAL),
        ("04-bez-naglowka.md", "Sam akapit, bez nagłówka.\n"),
        ("05-sam-naglowek.md", "# Tytuł\n"),
    ],
)
def test_wadliwy_plik_jest_odrzucany_z_nazwa_pliku(tmp_path: Path, nazwa: str, tresc_pliku: str) -> None:
    """Błąd wskazuje plik — przy wczytywaniu katalogu to jedyna wskazówka dla człowieka."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / nazwa).write_text(tresc_pliku, encoding="utf-8")

    with pytest.raises(BladMaterialu, match=nazwa):
        wczytaj_katalog(katalog, "dokumentacja")


def test_powtorne_wczytanie_nadpisuje_pozycje_zamiast_ja_powielac(
    settings: Settings, tmp_path: Path
) -> None:
    """Poprawiony plik wczytuje się ponownie; adres pozycji zostaje ten sam."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    plik = katalog / "01-pierwsze-uruchomienie.md"
    plik.write_text(MATERIAL, encoding="utf-8")

    async def wczytaj(opublikuj: bool) -> list[tuple[str, str]]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return await zapisz(
                database, wczytaj_katalog(katalog, "dokumentacja"), opublikuj=opublikuj
            )
        finally:
            await database.close()

    assert asyncio.run(wczytaj(False)) == [("dokumentacja/pierwsze-uruchomienie", "nowa")]
    plik.write_text(MATERIAL.replace("Pierwszy akapit", "Poprawiony akapit"), encoding="utf-8")
    assert asyncio.run(wczytaj(True)) == [("dokumentacja/pierwsze-uruchomienie", "zmieniona")]

    async def stan() -> tuple[int, str, str]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                ile = await session.scalar(select(func.count()).select_from(PortalContent))
                rekord = await repozytorium.pobierz(session, "dokumentacja", "pierwsze-uruchomienie")
                return int(ile or 0), rekord.status, rekord.body
        finally:
            await database.close()

    ile, status, body = asyncio.run(stan())
    assert ile == 1
    assert status == "opublikowany"
    assert body.startswith("Poprawiony akapit")


def test_metadane_z_pliku_trafiaja_do_seo_zajawki_i_znacznikow(tmp_path: Path) -> None:
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / "01-pierwsze-uruchomienie.md").write_text(
        "---\nseo_tytul: Jak zacząć — Danaco Nexus\nseo_opis: Opis do wyników.\n"
        "zajawka: Krótko o starcie.\nznaczniki: start, konto\nautor: Zespół Danaco Nexus\n---\n"
        + MATERIAL,
        encoding="utf-8",
    )
    (pozycja,) = wczytaj_katalog(katalog, "dokumentacja")
    assert pozycja.tytul == "Pierwsze uruchomienie"
    assert (pozycja.seo_tytul, pozycja.seo_opis) == ("Jak zacząć — Danaco Nexus", "Opis do wyników.")
    assert (pozycja.zajawka, pozycja.znaczniki, pozycja.autor) == (
        "Krótko o starcie.",
        ("start", "konto"),
        "Zespół Danaco Nexus",
    )
    assert pozycja.tresc_md.startswith("Pierwszy akapit")


def test_nieznane_pole_metadanych_jest_bledem(tmp_path: Path) -> None:
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / "01-a.md").write_text("---\ntytul_seo: literówka\n---\n" + MATERIAL, encoding="utf-8")
    with pytest.raises(BladMaterialu, match="tytul_seo"):
        wczytaj_katalog(katalog, "dokumentacja")


def test_ponowne_wczytanie_bez_zmian_nie_przesuwa_daty_zmiany(settings: Settings, tmp_path: Path) -> None:
    """``lastmod`` w mapie witryny ma mówić o zmianie treści, a nie o chwili wczytania."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    plik = katalog / "01-pierwsze-uruchomienie.md"
    plik.write_text("---\nseo_opis: Opis.\n---\n" + MATERIAL, encoding="utf-8")

    async def wczytaj_i_odczytaj() -> tuple[list[tuple[str, str]], object, dict]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            wynik = await zapisz(database, wczytaj_katalog(katalog, "dokumentacja"), opublikuj=True)
            async with database.session() as session:
                rekord = await repozytorium.pobierz(session, "dokumentacja", "pierwsze-uruchomienie")
                return wynik, rekord.updated_at, dict(rekord.seo or {})
        finally:
            await database.close()

    _, pierwsza, seo = asyncio.run(wczytaj_i_odczytaj())
    assert seo == {"meta_description": "Opis."}
    wynik, druga, _ = asyncio.run(wczytaj_i_odczytaj())
    assert wynik == [("dokumentacja/pierwsze-uruchomienie", "bez zmian")]
    assert druga == pierwsza
    plik.write_text("---\nseo_opis: Nowy opis.\n---\n" + MATERIAL, encoding="utf-8")
    wynik, trzecia, seo = asyncio.run(wczytaj_i_odczytaj())
    assert wynik == [("dokumentacja/pierwsze-uruchomienie", "zmieniona")]
    assert trzecia != pierwsza and seo == {"meta_description": "Nowy opis."}


def test_centrum_wiedzy_czyta_sie_w_kolejnosci_redakcji(settings: Settings, tmp_path: Path) -> None:
    """Wiedza jest opracowaniem, nie kanałem: spis idzie numerami plików, nie datą."""
    katalog = tmp_path / "wiedza"
    katalog.mkdir()
    for numer, nazwa in ((1, "podstawy"), (2, "srodek"), (3, "szczegoly")):
        (katalog / f"0{numer}-{nazwa}.md").write_text(
            MATERIAL.replace("Pierwsze uruchomienie", nazwa.capitalize()), encoding="utf-8"
        )

    async def adresy() -> list[str]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            await zapisz(database, wczytaj_katalog(katalog, "wiedza"), opublikuj=True)
            async with database.session() as session:
                strona = await repozytorium.lista(session, kind="wiedza")
                return [pozycja["slug"] for pozycja in strona["items"]]
        finally:
            await database.close()

    assert asyncio.run(adresy()) == ["podstawy", "srodek", "szczegoly"]


def test_synchronizacja_usuwa_pozycje_spoza_katalogu(settings: Settings, tmp_path: Path) -> None:
    """Z `--synchronizuj` katalog jest jedynym źródłem prawdy: wycofany plik znika z portalu."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / "01-pierwsze-uruchomienie.md").write_text(MATERIAL, encoding="utf-8")
    wycofany = katalog / "02-do-wycofania.md"
    wycofany.write_text(MATERIAL.replace("Pierwsze uruchomienie", "Do wycofania"), encoding="utf-8")

    async def wczytaj(*, synchronizuj: bool) -> list[tuple[str, str]]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return await zapisz(
                database,
                wczytaj_katalog(katalog, "dokumentacja"),
                opublikuj=True,
                synchronizuj=synchronizuj,
            )
        finally:
            await database.close()

    assert len(asyncio.run(wczytaj(synchronizuj=False))) == 2

    wycofany.unlink()
    wynik = asyncio.run(wczytaj(synchronizuj=True))
    assert ("dokumentacja/do-wycofania", "usunięta") in wynik
    # Plik się nie zmienił, więc pozycja też nie — i nie dostaje nowej daty zmiany.
    assert ("dokumentacja/pierwsze-uruchomienie", "bez zmian") in wynik

    async def adresy() -> list[str]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                strona = await repozytorium.lista(
                    session, kind="dokumentacja", tylko_opublikowane=False
                )
                return [pozycja["slug"] for pozycja in strona["items"]]
        finally:
            await database.close()

    assert asyncio.run(adresy()) == ["pierwsze-uruchomienie"]


def test_synchronizacja_nie_rusza_pozycji_innego_rodzaju(
    settings: Settings, tmp_path: Path
) -> None:
    """Wczytanie bloga nie może wyczyścić dokumentacji — synchronizacja działa w obrębie rodzaju."""
    blog = tmp_path / "blog"
    blog.mkdir()
    (blog / "01-wpis.md").write_text(MATERIAL.replace("Pierwsze uruchomienie", "Wpis"), encoding="utf-8")
    dokumentacja = tmp_path / "dokumentacja"
    dokumentacja.mkdir()
    (dokumentacja / "01-pierwsze-uruchomienie.md").write_text(MATERIAL, encoding="utf-8")

    async def przebieg() -> list[str]:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            await zapisz(database, wczytaj_katalog(dokumentacja, "dokumentacja"), opublikuj=True)
            await zapisz(
                database, wczytaj_katalog(blog, "blog"), opublikuj=True, synchronizuj=True
            )
            async with database.session() as session:
                strona = await repozytorium.lista(
                    session, kind="dokumentacja", tylko_opublikowane=False
                )
                return [pozycja["slug"] for pozycja in strona["items"]]
        finally:
            await database.close()

    assert asyncio.run(przebieg()) == ["pierwsze-uruchomienie"]


def test_szkice_z_repozytorium_wczytuja_sie_bez_poprawek() -> None:
    """Materiały w `docs/portal/tresci-startowe` mają nadawać się do wczytania takie, jakie są."""
    materialy = wczytaj_katalog(KORZEN / "docs" / "portal" / "tresci-startowe", "dokumentacja")

    assert len(materialy) >= 5
    assert [pozycja.pozycja for pozycja in materialy] == sorted(
        pozycja.pozycja for pozycja in materialy
    )
    assert all(pozycja.tytul and pozycja.tresc_md for pozycja in materialy)


def test_szkice_nie_maja_zawinietych_akapitow() -> None:
    """Portal renderuje treść przez `marked` z `breaks: true` — złamany wiersz staje się `<br>`.

    Akapit rozbity na dwa wiersze wygląda w przeglądarce jak zdanie przecięte w połowie,
    a w pliku nie widać niczego podejrzanego. Stąd ten test: akapit ma być jednym wierszem.
    """
    # Wiersze zaczynające się od tych znaków to nagłówki, wypunktowania, tabele, cytaty
    # i bloki kodu — tam złamanie wiersza jest częścią składni, nie przypadkiem.
    skladnia = ("#", "-", "|", ">", "`", "*", "1.", "2.", "3.")
    zawiniete: list[str] = []
    katalog = KORZEN / "docs" / "portal" / "tresci-startowe"
    # README opisuje katalog człowiekowi i nie trafia do portalu, więc zawijanie mu wolno.
    for plik in sorted(p for p in katalog.glob("*.md") if p.name not in POMIJANE):
        poprzedni = ""
        wiersze = plik.read_text(encoding="utf-8").splitlines()
        # Blok metadanych „---” (tytuł SEO, opis, zajawka) nie jest treścią artykułu.
        poczatek = wiersze.index("---", 1) + 1 if wiersze and wiersze[0] == "---" else 0
        for numer, wiersz in enumerate(wiersze[poczatek:], start=poczatek + 1):
            proza = bool(wiersz.strip()) and not wiersz.startswith(skladnia)
            if proza and poprzedni.strip() and not poprzedni.startswith(skladnia):
                zawiniete.append(f"{plik.name}:{numer}")
            poprzedni = wiersz

    assert zawiniete == [], f"akapity złamane na dwa wiersze: {zawiniete}"


def test_katalog_materialow_dziala_takze_z_katalogu_uslugi(monkeypatch: pytest.MonkeyPatch) -> None:
    """Usługa pracuje w `backend/`, a materiały leżą w `docs/` — ścieżka z dokumentacji ma trafiać.

    Bez tego polecenie z README („--katalog docs/portal/tresci-startowe”) kończyło się
    „nie ma takiego katalogu”, zależnie od tego, skąd je uruchomiono.
    """
    monkeypatch.chdir(KORZEN / "backend")

    materialy = wczytaj_katalog(Path("docs/portal/tresci-startowe"), "dokumentacja")

    assert len(materialy) >= 5


def test_dwa_pliki_o_tym_samym_adresie_sa_bledem(tmp_path: Path) -> None:
    """Portal nadałby drugiemu adres „start-2” — cichy rozjazd nazwy pliku z adresem pozycji."""
    katalog = tmp_path / "materialy"
    katalog.mkdir()
    (katalog / "01-start.md").write_text(MATERIAL, encoding="utf-8")
    (katalog / "02-start.md").write_text(MATERIAL, encoding="utf-8")

    with pytest.raises(BladMaterialu, match="start"):
        wczytaj_katalog(katalog, "dokumentacja")


def test_diagnostyka_ostrzega_gdy_poczta_portalu_nie_dochodzi(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Rejestracja otwarta plus nadawca „dziennik” = klient czeka na wiadomość, która nie przyjdzie.

    Ekran i tak mówi „wysłaliśmy odsyłacz”, więc po stronie użytkownika nic tego nie zdradza.
    """
    from nexus.doctor import check_poczta_portalu

    monkeypatch.setenv("NEXUS_PORTAL_REJESTRACJA", "true")
    monkeypatch.delenv("NEXUS_PORTAL_MAIL_NADAWCA", raising=False)

    wynik = asyncio.run(check_poczta_portalu(settings))

    assert wynik.ok is False
    assert "nie dotrą" in wynik.detail

    # Zamknięta rejestracja i pusta baza kont: nikt nie czeka na wiadomość.
    monkeypatch.setenv("NEXUS_PORTAL_REJESTRACJA", "false")
    assert asyncio.run(check_poczta_portalu(settings)).ok is True

    # Ale gdy konta już są, odzyskanie hasła dotyczy ich niezależnie od rejestracji.
    async def zaloz_konto() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        async with database.session() as session:
            await konta.utworz_konto(session, email="klient@example.com", haslo=HASLO_KLIENTA, name="Klient")
        await database.close()

    asyncio.run(zaloz_konto())
    z_kontami = asyncio.run(check_poczta_portalu(settings))
    assert z_kontami.ok is False
    assert "odzyskanie hasła" in z_kontami.detail


def test_mapa_modulow_wymienia_wszystkie_moduly_okna() -> None:
    """Artykuł „Co gdzie znajdziesz” ma nadążać za paskiem modułów.

    Artykuł jest pierwszym miejscem, do którego klient zagląda, kiedy czegoś nie może
    znaleźć. Pasek modułów rośnie w kodzie i nikt nie pamięta, żeby dopisać nową pozycję
    do tekstu na portalu — tak wypadły z niego „Płatności”, czyli akurat ten moduł,
    w którym klient załatwia subskrypcję i faktury. Ten test pilnuje, żeby każdy moduł
    z rejestru interfejsu miał swój wiersz w artykule.
    """
    artykul = (KORZEN / "docs" / "portal" / "tresci-startowe" / "05-mapa-modulow.md").read_text(
        encoding="utf-8"
    )
    wymienione = set(re.findall(r"^- \*\*(.+?)\*\*", artykul, re.MULTILINE))

    # Opis modułu leży przy jego stronie: `export const module: NexusModule = { … }`.
    opis = re.compile(r"export const module: NexusModule = \{(.*?)\n\};", re.DOTALL)
    etykieta = re.compile(r'\blabel:\s*"([^"]+)"')
    nazwy: set[str] = set()
    for plik in (KORZEN / "frontend" / "src").rglob("index.tsx"):
        for blok in opis.findall(plik.read_text(encoding="utf-8")):
            znaleziona = etykieta.search(blok)
            if znaleziona:
                nazwy.add(znaleziona.group(1))

    assert nazwy, "nie znaleziono żadnego opisu modułu — zmienił się kształt rejestru"
    brakujace = sorted(nazwy - wymienione)
    assert brakujace == [], f"moduły bez wiersza w mapie modułów portalu: {brakujace}"


def test_rdzenie_slowa_obejmuja_polska_odmiane() -> None:
    """Wyszukiwarka dopasowuje początek wyrazu, a polszczyzna odmienia końcówki.

    Klient piszący „faktury” nie znajdował artykułu, w którym stoi „fakturach”: żadne
    z tych słów nie jest początkiem drugiego. Rdzenie zasypują tę dziurę, ale nie wolno
    im skracać w nieskończoność — inaczej wyszukiwanie zamienia się w zgadywanie.
    """
    from nexus.portal.repozytorium import MIN_RDZEN, _rdzenie

    # Warunek wyszukiwania brzmi „w tekście jest wyraz zaczynający się od wariantu”,
    # więc sprawdzamy to, co naprawdę rozstrzyga: czy któryś wariant zapytania jest
    # początkiem słowa zapisanego w treści.
    def trafia(zapytanie: str, w_tekscie: str) -> bool:
        return any(w_tekscie.startswith(wariant) for wariant in _rdzenie(zapytanie))

    assert trafia("faktury", "fakturach")
    assert trafia("faktura", "fakturami")
    assert trafia("umowa", "umowy")
    assert trafia("umowy", "umowie")
    # Bez rdzeni żadne z tych zapytań nie trafiało: „faktury” nie jest początkiem
    # „fakturach”, a „umowa” nie jest początkiem „umowy”.
    assert not "fakturach".startswith("faktury")
    assert not "umowy".startswith("umowa")

    # Całe słowo zawsze zostaje jako pierwszy wariant.
    assert _rdzenie("faktury")[0] == "faktury"

    # Krótkich słów nie skracamy wcale: „ai”, „ocr”, „kody”.
    for krotkie in ("ai", "ocr", "kody", "plik"):
        assert _rdzenie(krotkie) == [krotkie]

    # Żaden wariant nie schodzi poniżej progu.
    for slowo in ("dokumentach", "ustawienia", "faktury", "strona"):
        assert all(len(rdzen) >= MIN_RDZEN for rdzen in _rdzenie(slowo))


def test_znacznik_z_procentem_nie_pasuje_do_wszystkiego() -> None:
    """Znacznik idzie do wzorca `LIKE` prosto z adresu — wieloznaczniki muszą być zasłonięte.

    Słowa zapytania przechodzą przez `slowa_zapytania`, które przepuszcza wyłącznie litery
    i cyfry. Znacznik nie: `?tag=%` trafiał tą samą drogą do wzorca i pasował do każdej
    pozycji w bazie.
    """
    from nexus.portal.repozytorium import _zaslon

    assert _zaslon("%") == "\\%"
    assert _zaslon("a_b") == "a\\_b"
    assert _zaslon("100%") == "100\\%"
    # Sam znak zasłaniający też trzeba zasłonić, inaczej „\\%” przeszłoby jako wieloznacznik.
    assert _zaslon("\\") == "\\\\"
    # Zwykły znacznik zostaje bez zmian.
    assert _zaslon("cennik") == "cennik"


def _znajdz_owner(settings: Settings, email: str) -> Any:
    from nexus.models.portal import PortalUser

    async def run() -> Any:
        database = Database(settings.database_url)
        async with database.session() as session:
            konto = await session.scalar(select(PortalUser).where(PortalUser.email == email))
        await database.close()
        return konto.id if konto else None

    return asyncio.run(run())


def test_usuniecie_konta_kasuje_dane_aplikacji_i_konczy_sesje_aplikacji(
    client: TestClient, settings: Settings, nadawca: NadawcaTestowy
) -> None:
    """Konto portalu jest kontem aplikacji: po usunięciu nie zostaje ani sesja okna, ani rozmowy."""
    from nexus.db import Conversation

    zarejestruj(client)
    owner = _znajdz_owner(settings, "klient@example.com")

    async def haslo_instalacji() -> None:
        database = Database(settings.database_url)
        await set_admin_credentials(database, "admin", HASLO_ADMINISTRATORA)
        await database.close()

    # Okno aplikacji przyjmuje logowanie dopiero na instalacji z ustawionym administratorem.
    asyncio.run(haslo_instalacji())
    with TestClient(client.app) as okno:
        logowanie = okno.post(
            "/api/auth/login",
            json={"username": "klient@example.com", "password": HASLO_KLIENTA},
            headers=HEADERS,
        )
        assert logowanie.status_code == 200, logowanie.text
        assert okno.post("/api/conversations", json={"title": "Moja"}, headers=HEADERS).status_code == 201

        usuniecie = client.post(
            "/api/portal/konto/usuniecie",
            json={"password": HASLO_KLIENTA, "confirmation": "USUWAM"},
            headers=HEADERS,
        )
        assert usuniecie.status_code == 200, usuniecie.text
        # Sesja okna aplikacji ma wygasnąć razem z kontem.
        assert okno.get("/api/conversations").status_code == 401

    async def rozmowy() -> int:
        database = Database(settings.database_url)
        async with database.session() as session:
            liczba = await session.scalar(
                select(func.count()).select_from(Conversation).where(Conversation.owner_id == owner)
            )
        await database.close()
        return int(liczba or 0)

    assert asyncio.run(rozmowy()) == 0


def test_konta_z_oplacanym_planem_nie_da_sie_usunac(client: TestClient, settings: Settings) -> None:
    """Subskrypcja w Stripe pobierałaby opłaty za konto, którego już nie ma."""
    from nexus.platnosci.model import Subskrypcja

    zarejestruj(client)
    owner = _znajdz_owner(settings, "klient@example.com")

    async def oplacony() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            session.add(
                Subskrypcja(
                    uzytkownik=str(owner), plan_kod="pro", status="aktywna", stripe_subscription_id="sub_1"
                )
            )
        await database.close()

    asyncio.run(oplacony())
    odmowa = client.post(
        "/api/portal/konto/usuniecie",
        json={"password": HASLO_KLIENTA, "confirmation": "USUWAM"},
        headers=HEADERS,
    )
    assert odmowa.status_code == 409
    assert "Twój plan" in odmowa.json()["detail"]
    assert client.get("/api/portal/konto/ja").status_code == 200
