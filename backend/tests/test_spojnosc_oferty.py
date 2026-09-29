"""Spójność oferty (S37): jedna lista wiążących faktów o planach i teksty wszystkich powierzchni.

Lista (``nexus.platnosci.fakty``) wynika z katalogu planów, cennika przedłużeń, kasy, konta
próbnego i konfiguracji — ``plany.py`` zostaje bez zmian. Test sprawdza **fakty, nie brzmienie**:
stronę produktu, portal (z regulaminem i artykułami), aplikację, cennik i wiadomości przeszukuje
pod kątem liczb o znaczeniu (przestrzeń, zadania naraz, dni próbne, krotność zakresu, kwoty,
miejsca, skrzynki, czas zadania, liczba i nazwy planów). Teksty przepisywane innymi słowami
przechodzą; inna liczba albo sztuczna zmiana katalogu kończy się błędem.
"""

from __future__ import annotations

import dataclasses
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.platnosci import fakty, kredyty, plany, powiadomienia, uslugi
from nexus.platnosci.fakty import Segment

KORZEN = Path(__file__).resolve().parents[2]


def _fakty() -> fakty.Fakty:
    # Wartości z kodu, nie ze środowiska maszyny: bramka ma dawać ten sam wynik wszędzie.
    return fakty.z_katalogu(fakty.ustawienia_domyslne())


def _podmien(monkeypatch: pytest.MonkeyPatch, kod: str, **zmiany: object) -> None:
    """Sztuczna zmiana pozycji katalogu na czas testu — ``plany.py`` zostaje nietknięty."""
    nowy = tuple(
        dataclasses.replace(pozycja, **zmiany) if pozycja.kod == kod else pozycja for pozycja in plany.KATALOG
    )
    monkeypatch.setattr(plany, "KATALOG", nowy)
    monkeypatch.setattr(plany, "KATALOG_WG_KODU", {p.kod: p for p in (*nowy, plany.PLAN_BEZ_LIMITU)})


def _rodzaje(teksty: list[str], f: fakty.Fakty | None = None) -> list[str]:
    segmenty = [Segment("próba", tekst) for tekst in teksty]
    return [r.rodzaj for r in fakty.sprawdz_teksty(f or _fakty(), segmenty)]


# --- lista faktów ---------------------------------------------------------------------------------


def test_lista_wynika_z_katalogu() -> None:
    f = _fakty()
    assert [plan.nazwa for plan in f.plany] == [pozycja.nazwa for pozycja in plany.KATALOG]
    osobisty, pro, grupa = (f.plan(kod) for kod in ("osobisty", "pro", "zespol"))
    assert osobisty and pro and grupa
    assert (osobisty.zadania_naraz, pro.zadania_naraz, grupa.zadania_naraz) == (4, 8, 8)
    assert (osobisty.przestrzen_mb, pro.przestrzen_mb, grupa.przestrzen_mb) == (1024, 2048, 2048)
    assert (osobisty.okres_probny_dni, pro.okres_probny_dni, grupa.okres_probny_dni) == (7, 0, 0)
    assert f.krotnosc(pro) == 5
    assert f.plik_mb == 2048, "pojedynczy plik do 2 GB w każdym planie (potwierdzone przez właściciela)"
    assert f.doladowania_gr == kredyty.KWOTY_DOLADOWANIA_GR
    assert grupa.miejsca_min == uslugi.MIEJSC_MIN


def test_najmniejsza_liczba_miejsc_ma_jedno_zrodlo() -> None:
    """Kasa i cennik biorą ``uslugi.MIEJSC_MIN``, wiadomości — własną stałą. Muszą się zgadzać."""
    assert powiadomienia.MIEJSC_MIN == uslugi.MIEJSC_MIN


def test_lista_w_dokumentacji_jest_aktualna() -> None:
    zapisana = (KORZEN / fakty.PLIK_LISTY).read_text(encoding="utf-8")
    assert zapisana == fakty.lista_markdown(_fakty()), (
        "docs/platnosci/FAKTY.md rozjechał się z katalogiem — w katalogu backend/ uruchom "
        "python -m nexus.platnosci.fakty --zapisz"
    )


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://danaco-nexus.test",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        push_enabled=False,
    )


def test_cennik_serwera_podaje_te_same_fakty_i_zdania(settings: Settings) -> None:
    """``GET /api/platnosci/cennik`` (strona produktu, portal, moduł Płatności) mówi to, co lista."""
    with TestClient(create_app(settings)) as klient:
        cennik = klient.get("/api/platnosci/cennik").json()
    lista = fakty.z_katalogu(settings)
    assert fakty.porownaj(lista, fakty.z_cennika(cennik, lista)) == []
    rozbieznosci = fakty.sprawdz_teksty(lista, fakty.segmenty_cennika(cennik))
    assert not rozbieznosci, "\n".join(map(str, rozbieznosci))


def test_porownanie_z_cennikiem_wychwytuje_rozjazd() -> None:
    lista = _fakty()
    cennik = {
        "waluta": "pln",
        "doladowania_gr": [2000, 5000],
        "plany": [
            {
                "kod": p.kod,
                "nazwa": p.nazwa,
                "przestrzen_mb": p.przestrzen_mb,
                "kredyty_okresowo": p.kredyty_okresowo,
                "okres_probny_dni": p.okres_probny_dni,
                "skrzynki_poczty": p.skrzynki_poczty,
                "wersjonowanie": p.wersjonowanie,
                "synchronizacja": p.synchronizacja,
                "oplata_za_miejsce": p.oplata_za_miejsce,
                "miejsca_min": p.miejsca_min,
                "probny": {"przestrzen_mb": p.probny_przestrzen_mb, "kredyty": p.probny_kredyty},
                "limity": {
                    "zadania_rownolegle": 6 if p.kod == "pro" else p.zadania_naraz,
                    "plik_mb": lista.plik_mb,
                },
            }
            for p in lista.plany
        ],
    }
    roznice = fakty.porownaj(lista, fakty.z_cennika(cennik, lista))
    assert any("pro.zadania_naraz" in roznica for roznica in roznice)
    assert any("doladowania_gr" in roznica for roznica in roznice)


# --- powierzchnie w repozytorium ------------------------------------------------------------------


def test_powierzchnie_oferty_zgodne_z_lista_faktow() -> None:
    wynik = fakty.sprawdz_powierzchnie(_fakty(), KORZEN)
    assert not wynik.nowe, "Teksty niezgodne z listą faktów:\n" + "\n".join(map(str, wynik.nowe))
    # Kontrola widzi teksty, a nie pustą listę plików (strona, portal, aplikacja, poczta, cennik).
    assert wynik.zdania > 5000


def test_znane_rozbieznosci_nadal_wystepuja() -> None:
    """Wpis w ``ZNANE`` bez rozbieżności to martwy wyjątek — po decyzji trzeba go usunąć."""
    wynik = fakty.sprawdz_powierzchnie(_fakty(), KORZEN)
    powody = {powod for _, powod in wynik.znane}
    for sciezka, rodzaj, powod in fakty.ZNANE:
        assert powod in powody, f"ZNANE: {sciezka} ({rodzaj}) — rozbieżności już nie ma, usuń wpis"


@pytest.mark.parametrize(
    ("kod", "zmiany", "oczekiwany"),
    [
        ("pro", {"przestrzen_mb": 3072}, "przestrzeń planu Pro"),
        ("osobisty", {"przestrzen_mb": 5120}, "przestrzeń"),
        ("pro", {"kredyty_okresowo": 30_000}, "krotność zakresu pracy"),
        ("osobisty", {"okres_probny_dni": 14}, "okres próbny"),
        ("osobisty", {"probny_przestrzen_mb": 200}, "przestrzeń albo limit pliku"),
        ("pro", {"skrzynki_poczty": 5}, "adresy e-mail"),
    ],
)
def test_sztuczna_zmiana_katalogu_konczy_sie_bledem(
    monkeypatch: pytest.MonkeyPatch, kod: str, zmiany: dict[str, object], oczekiwany: str
) -> None:
    _podmien(monkeypatch, kod, **zmiany)
    wynik = fakty.sprawdz_powierzchnie(_fakty(), KORZEN)
    rodzaje = sorted({r.rodzaj for r in wynik.nowe})
    assert any(oczekiwany in rodzaj for rodzaj in rodzaje), f"{kod} {zmiany}: wykryto tylko {rodzaje}"


@pytest.mark.parametrize(("kod", "zadania"), [("osobisty", 6), ("pro", 10)])
def test_zmiana_zadan_naraz_konczy_sie_bledem(
    monkeypatch: pytest.MonkeyPatch, kod: str, zadania: int
) -> None:
    pozycja = plany.KATALOG_WG_KODU[kod]
    _podmien(monkeypatch, kod, limity={**pozycja.limity, "zadania_rownolegle": zadania})
    wynik = fakty.sprawdz_powierzchnie(_fakty(), KORZEN)
    assert any("zadania naraz" in r.rodzaj for r in wynik.nowe), [str(r) for r in wynik.nowe]


def test_zmiana_kwot_przedluzenia_i_miejsc_konczy_sie_bledem(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(kredyty, "KWOTY_DOLADOWANIA_GR", (3_000, 6_000, 12_000))
    monkeypatch.setattr(uslugi, "MIEJSC_MIN", 3)
    rodzaje = _rodzaje(
        [
            "Dostęp przedłużysz jedną z kwot: 20, 50, 100, 150 albo 200 zł.",
            "Opłata za plan i za każdego użytkownika (co najmniej 2).",
        ]
    )
    assert "kwoty przedłużenia" in rodzaje
    assert "najmniejsza liczba użytkowników Grupy" in rodzaje


# --- fakty, nie brzmienie -------------------------------------------------------------------------


@pytest.mark.parametrize(
    "tekst",
    [
        "Plan Osobisty daje 1 GB, Pro 2 GB, Grupa 2 GB na każdą osobę, a pierwsze 7 dni 100 MB.",
        "W planie Osobistym masz 1 GB, a w Pro i Grupie po 2 GB na osobę.",
        "Jeden plik może mieć do 2 GB — w każdym planie.",
        "Osiem zadań naraz zamiast czterech.",
        "Pro pozwala prowadzić osiem zadań jednocześnie.",
        "Plan Osobisty zaczyna się od siedmiu dni bez opłaty.",
        "Po siedmiu dniach próbnych plan przechodzi w płatny.",
        "Konto próbne żyje dwa dni.",
        "Zakres pracy rośnie pięciokrotnie.",
        "Nexus ma trzy plany: Osobisty, Pro i Grupa.",
        "Dostęp przedłużasz jedną z kwot: 20, 50, 100, 150 albo 200 zł.",
        "Opłata za plan i za każdego użytkownika (min. 2).",
        "Adresów e-mail będzie do 10 zamiast jednego.",
    ],
)
def test_zdania_zgodne_z_faktami_przechodza_niezaleznie_od_brzmienia(tekst: str) -> None:
    assert _rodzaje([tekst]) == []


@pytest.mark.parametrize(
    ("tekst", "rodzaj"),
    [
        ("Plan Pro daje 5 GB na pliki.", "przestrzeń albo limit pliku"),
        ("Przestrzeń: 2 GB w planie Osobistym.", "przestrzeń planu Osobisty"),
        ("Sześć zadań naraz w każdym planie.", "zadania naraz"),
        ("Cztery w planie Pro — tyle zadań naraz.", "zadania naraz w planie Pro"),
        ("Plan Osobisty zaczyna się od 14 dni próbnych.", "okres próbny"),
        ("Plan Pro ma 7 dni próbnych.", "okres próbny w planie bez okresu próbnego"),
        ("Konto próbne znika po 3 dniach.", "czas życia konta próbnego"),
        ("Pro daje trzykrotnie większy zakres pracy.", "krotność zakresu pracy"),
        ("Pliki do 4 GB.", "przestrzeń albo limit pliku"),
        ("Co najmniej 3 użytkowników w planie Grupa.", "najmniejsza liczba użytkowników Grupy"),
        ("Wybierz plan Premium.", "nazwa planu"),
        ("Nexus ma cztery plany.", "liczba planów"),
        ("Kwotę wybierasz Ty.", "kwota przedłużenia do wyboru"),
        ("Doładuj od 10 zł.", "najniższa kwota przedłużenia"),
        ("Raport badawczy trwa do 8 godzin.", "limit czasu zadania badawczego"),
    ],
)
def test_zdania_z_inna_liczba_koncza_sie_bledem(tekst: str, rodzaj: str) -> None:
    assert rodzaj in _rodzaje([tekst])


def test_ceny_sprawdzane_tylko_z_cennikiem_instalacji() -> None:
    bez_cen = _fakty()
    assert _rodzaje(["Plan Pro kosztuje 199 zł miesięcznie."], bez_cen) == []
    z_cenami = dataclasses.replace(
        bez_cen,
        ceny_znane=True,
        plany=tuple(
            dataclasses.replace(
                plan,
                cena_miesiac_gr={"osobisty": 8_900, "pro": 24_900, "zespol": 24_900}[plan.kod],
                cena_miejsca_miesiac_gr=4_900 if plan.oplata_za_miejsce else 0,
            )
            for plan in bez_cen.plany
        ),
    )
    assert (
        _rodzaje(["Plan Pro kosztuje 249 zł miesięcznie, a każdy użytkownik Grupy 49 zł za osobę."], z_cenami)
        == []
    )
    assert "cena planu" in _rodzaje(["Plan Pro kosztuje 199 zł miesięcznie."], z_cenami)
