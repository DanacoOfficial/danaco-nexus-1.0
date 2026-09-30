"""Regresje lejka sprzedażowego: punkty naprawione od audytu zostają naprawione (plan lejka S15).

Cztery punkty: krotność zakresu Pro względem Osobistego w cenniku, odmiana „zadań naraz”
w komunikacie odmowy, przestrzeń Grupy „2 GB dla każdej osoby” w opisach oraz odsyłacz
zaproszenia do modułu Płatności — ten ostatni pilnuje już
`test_grupy.py::test_odsylacz_zaproszenia_prowadzi_do_modulu_platnosci`.
Teksty sprzedażowe są pisane na stałe, więc zmiana katalogu planów bez zmiany tekstu
(albo powrót do starego brzmienia) ma się kończyć czerwonym testem, a nie obietnicą,
której produkt nie spełnia.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from nexus.api.conversations import _liczba_zadan
from nexus.platnosci.plany import KATALOG, pozycja_katalogu

REPO = Path(__file__).resolve().parents[2]
CENNIK = REPO / "frontend" / "src" / "portal" / "strony" / "Cennik.tsx"
TRESC_STRONY = REPO / "frontend" / "src" / "landing" / "tresc.ts"
KROTNOSCI = {
    "dwukrotnie": 2,
    "trzykrotnie": 3,
    "czterokrotnie": 4,
    "pięciokrotnie": 5,
    "sześciokrotnie": 6,
    "siedmiokrotnie": 7,
    "ośmiokrotnie": 8,
    "dziewięciokrotnie": 9,
    "dziesięciokrotnie": 10,
}


def _plan(kod: str):
    pozycja = pozycja_katalogu(kod)
    assert pozycja is not None, kod
    return pozycja


def _tekst(plik: Path) -> str:
    # Łamanie wierszy w JSX nie może ukryć frazy przed testem.
    return re.sub(r"\s+", " ", plik.read_text(encoding="utf-8"))


def test_krotnosc_zakresu_pro_w_cenniku_liczona_z_katalogu() -> None:
    """„Zakres pracy rośnie pięciokrotnie” — tyle, ile wynika z przydziałów Pro i Osobistego."""
    krotnosc = _plan("pro").kredyty_okresowo / _plan("osobisty").kredyty_okresowo
    znalezione = re.findall(r"Zakres pracy rośnie (\w+krotnie)", _tekst(CENNIK))
    assert znalezione, "cennik nie opisuje już krotności zakresu Pro — usuń albo przenieś ten test"
    for slowo in znalezione:
        assert slowo in KROTNOSCI, f"nieznany liczebnik „{slowo}”"
        assert KROTNOSCI[slowo] == krotnosc, (
            f"cennik obiecuje „{slowo}”, a katalog daje {krotnosc:g} razy większy zakres Pro"
        )


@pytest.mark.parametrize(
    ("liczba", "napis"),
    [
        (1, "1 zadanie"),
        (2, "2 zadania"),
        (4, "4 zadania"),
        (5, "5 zadań"),
        (8, "8 zadań"),
        (12, "12 zadań"),
        (14, "14 zadań"),
        (22, "22 zadania"),
        (25, "25 zadań"),
    ],
)
def test_odmiana_zadan_w_komunikacie_odmowy(liczba: int, napis: str) -> None:
    assert _liczba_zadan(liczba) == napis


def test_komunikat_odmowy_dla_planow_katalogu() -> None:
    """Każdy plan z katalogu dostaje w odmowie poprawną formę: Pro i Grupa — „8 zadań”, nie „8 zadania”."""
    for plan in KATALOG:
        liczba = plan.limity["zadania_rownolegle"]
        napis = _liczba_zadan(liczba)
        assert not re.fullmatch(r"([5-9]|1\d|[2-9][05-9]) zadania", napis), napis
    assert _liczba_zadan(_plan("pro").limity["zadania_rownolegle"]) == "8 zadań"


def test_teksty_bez_blednej_odmiany_osmiu_zadan() -> None:
    """Zła forma „8 zadania” / „osiem zadania” nie wraca do tekstów aplikacji ani serwera."""
    bledne = re.compile(r"\b(8|osiem|Osiem) zadania\b")
    zrodla = [*(REPO / "frontend" / "src").rglob("*.ts*"), *(REPO / "backend" / "nexus").rglob("*.py")]
    trafienia = [
        f"{plik.relative_to(REPO)}: {wynik.group(0)}"
        for plik in zrodla
        if "__tests__" not in plik.parts and not plik.name.endswith((".test.ts", ".test.tsx"))
        for wynik in bledne.finditer(plik.read_text(encoding="utf-8", errors="ignore"))
    ]
    assert trafienia == []


def test_przestrzen_grupy_dla_kazdej_osoby_w_opisach() -> None:
    """Grupa: przestrzeń z katalogu na każdą osobę — w katalogu, cenniku i tekstach strony."""
    grupa = _plan("zespol")
    assert grupa.oplata_za_miejsce is True
    gb = f"{grupa.przestrzen_gb:g} GB"
    assert grupa.przestrzen_mb == _plan("pro").przestrzen_mb
    assert f"z {gb} przestrzeni" in grupa.opis
    assert f"{gb} na pliki i chmurę dla każdej osoby – poczta nie zajmuje miejsca" in grupa.zawartosc
    assert f"każda osoba ma własne {gb} przestrzeni" in _tekst(CENNIK)
    strona = _tekst(TRESC_STRONY)
    assert f"{gb} na osobę w Grupie" in strona
    # Stare brzmienie („10 GB w Grupie”, przestrzeń wspólna) nie wraca.
    assert not re.search(r"\d+ GB w Grupie", strona), re.search(r"\d+ GB w Grupie", strona)
