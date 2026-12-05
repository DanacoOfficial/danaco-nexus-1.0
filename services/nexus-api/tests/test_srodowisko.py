# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Plik `.env.example` musi dać się wczytać i powłoką, i systemd.

`deploy/nexus-cli.sh` wczytuje konfigurację poleceniem `.` (source). Wartość z niecytowanym
średnikiem rozpada się wtedy na dwa polecenia — tak przestały działać **wszystkie** polecenia
administracyjne, bo cennik Stripe jest zapisany jako `kod:okres=price_…;kod:okres=price_…`.
systemd czyta ten sam plik jako zwykły EnvironmentFile i problemu nie widzi, więc usługi
działały dalej i nic nie zwracało uwagi.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
WZOR = KORZEN / ".env.example"
#: Wzory plików etapów wdrożenia. Prawdziwe pliki czyta systemd i sięgają po nie skrypty, ale
#: do repozytorium nie należą (na nowym serwerze leżą w `konfiguracja/` etapu) — świeży klon
#: ich nie ma, więc test sprawdza wzory, a nie pliki z serwera.
ETAPY = (
    KORZEN / "deploy/wydania/staging.env.example",
    KORZEN / "deploy/wydania/production.env.example",
)
#: Znaki, które powłoka czyta jako składnię albo rozdzielacz, a nie jako treść wartości.
#: Spacja jest tu równie groźna co średnik: `NAZWA=Danaco Nexus` to przypisanie i próba
#: uruchomienia polecenia „Nexus”.
SKLADNIA_POWLOKI = ";&|<>`$()" + " \t*?[]{}~!#"
WPIS = re.compile(r'^([A-Za-z_][A-Za-z0-9_]*)=(?!")(.*)$')


def test_wartosci_ze_skladnia_powloki_sa_w_cudzyslowach() -> None:
    niecytowane = []
    for wzor in (WZOR, *ETAPY):
        for numer, wiersz in enumerate(wzor.read_text(encoding="utf-8").splitlines(), start=1):
            dopasowanie = WPIS.match(wiersz)
            if dopasowanie and any(znak in dopasowanie.group(2) for znak in SKLADNIA_POWLOKI):
                niecytowane.append(f"{wzor.name}:{numer}: {dopasowanie.group(1)}")

    assert niecytowane == [], f"ujmij wartość w cudzysłów, inaczej `source` ją rozetnie: {niecytowane}"


def test_wzor_konfiguracji_daje_sie_wczytac_powloka() -> None:
    """Sprawdzenie wprost: `bash -c 'set -a; . .env.example'` ma kończyć się zerem."""
    wynik = subprocess.run(
        ["bash", "-c", f'set -euo pipefail; set -a; . "{WZOR}"; set +a'],
        capture_output=True,
        text=True,
        check=False,
    )

    assert wynik.returncode == 0, wynik.stderr[-400:]
    assert not wynik.stderr.strip(), wynik.stderr[-400:]


def test_python_czyta_ten_sam_plik_tak_samo() -> None:
    """Cudzysłowy nie mogą wejść do wartości — pydantic-settings czyta je przez os.environ."""
    odczyt = "import os; print(os.environ['NEXUS_DATABASE_URL'])"
    polecenie = f'set -a; . "{WZOR}"; set +a; {sys.executable} -c "{odczyt}"'
    wynik = subprocess.run(["bash", "-c", polecenie], capture_output=True, text=True, check=False)

    assert wynik.returncode == 0, wynik.stderr[-300:]
    assert wynik.stdout.startswith("postgresql+asyncpg://"), wynik.stdout[:120]


def test_pliki_etapow_tez_daja_sie_wczytac() -> None:
    """Przedsionek i produkcja dokładają własne wpisy — ich wzory też muszą przejść przez `source`."""
    for plik in ETAPY:
        assert plik.is_file(), f"brak wzoru etapu: {plik}"
        wynik = subprocess.run(
            ["bash", "-c", f'set -euo pipefail; set -a; . "{plik}"; set +a'],
            capture_output=True,
            text=True,
            check=False,
        )
        assert wynik.returncode == 0, f"{plik.name}: {wynik.stderr[-300:]}"


def _zmienne_wzorow() -> set[str]:
    """Nazwy zmiennych we wzorach, także w wierszach zakomentowanych (wartość domyślna z kodu)."""
    nazwy: set[str] = set()
    for wzor in (WZOR, *ETAPY):
        nazwy |= set(re.findall(r"^#?\s*(NEXUS_[A-Z0-9_]+)=", wzor.read_text(encoding="utf-8"), re.MULTILINE))
    return nazwy


def test_wzory_wymieniaja_kazde_ustawienie_aplikacji() -> None:
    """Zmienna spoza wzoru zostaje na wartości domyślnej, o której operator nie wie — tak produkcja
    wskazywała Sync Nexus One przez domyślny adres nieopisany we wzorze."""
    from nexus.config import Settings
    from nexus.lejek.ustawienia import UstawieniaLejka
    from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek

    oczekiwane: set[str] = set()
    for klasa in (Settings, UstawieniaLejka, UstawieniaSkrzynek):
        prefiks = klasa.model_config.get("env_prefix", "")
        for nazwa, pole in klasa.model_fields.items():
            alias = pole.validation_alias
            oczekiwane.add(alias.upper() if isinstance(alias, str) else f"{prefiks}{nazwa.upper()}")
    portal = (KORZEN / "backend" / "nexus" / "portal" / "ustawienia.py").read_text(encoding="utf-8")
    oczekiwane |= {f"NEXUS_PORTAL_{n}" for n in re.findall(r'_(?:text|number|flag)\("([A-Z0-9_]+)"', portal)}

    assert sorted(oczekiwane - _zmienne_wzorow()) == []


def test_diagnostyka_liczy_wydania_i_wolne_miejsce(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Stare wydania zjadają dysk po cichu — kontrola ma je policzyć i podpowiedzieć sprzątanie.

    Każde wydanie to ok. 0,65 GB, a powstaje ich po kilkanaście dziennie; nic ich nie kasuje
    samoczynnie. Brak miejsca odbija się naraz na bazie, kopii zapasowej i pracy agenta,
    a widać go dopiero po awarii.
    """
    import shutil
    from collections import namedtuple

    from nexus.config import Settings
    from nexus.doctor import WYDAN_PROG, check_miejsce

    dane = tmp_path / "dane" / "app"
    dane.mkdir(parents=True)
    # Stan dysku podstawiony: test nie może zależeć od tego, ile akurat zostało miejsca na
    # serwerze budowy (28.09.2026 dysk był zajęty w 91% i kontrola stanęła na tym teście).
    Uzycie = namedtuple("Uzycie", "total used free")
    gb = 1024**3
    monkeypatch.setattr(shutil, "disk_usage", lambda _sciezka: Uzycie(1000 * gb, 600 * gb, 400 * gb))
    wynik = check_miejsce(Settings(data_dir=dane))
    assert wynik.ok is True
    assert "wolne" in wynik.detail and "GB" in wynik.detail

    # Poniżej progu kontrola zgłasza błąd — ta sama, która w produkcji ostrzega o pełnym dysku.
    monkeypatch.setattr(shutil, "disk_usage", lambda _sciezka: Uzycie(1000 * gb, 950 * gb, 50 * gb))
    assert check_miejsce(Settings(data_dir=dane)).ok is False
    monkeypatch.setattr(shutil, "disk_usage", lambda _sciezka: Uzycie(1000 * gb, 600 * gb, 400 * gb))
    wynik = check_miejsce(Settings(data_dir=dane))

    # Katalog wydań liczony jest od korzenia repozytorium, nie od `data_dir`: przedsionek
    # trzyma swoje dane **wewnątrz** `wydania/`, więc wyprowadzanie ścieżki z `data_dir`
    # dawało dla niego `wydania/wydania/wersje` i zawsze zero.
    wersje = KORZEN / "wydania" / "wersje"
    if wersje.is_dir():
        ile = len(list(wersje.iterdir()))
        assert f"wydań na dysku: {ile}" in wynik.detail or f"{ile} wydań" in wynik.detail
        if ile > WYDAN_PROG:
            assert "sprzataj.sh" in wynik.detail


def test_kontrola_kopii_zapasowej_tylko_informuje(tmp_path: Path) -> None:
    """Aplikacja nie robi kopii zapasowych (decyzja właściciela): kontrola zawsze ostrzega."""
    from nexus.config import Settings
    from nexus.doctor import check_kopia_zapasowa

    dane = tmp_path / "dane" / "app"
    dane.mkdir(parents=True)
    ustawienia = Settings(data_dir=dane)

    brak = check_kopia_zapasowa(ustawienia)
    assert brak.ok is True and brak.ostrzezenie is True and "nie robi kopii" in brak.detail

    # Katalog o nazwie „kopie” nie zmienia wyniku: kopii nie ocenia się ani z wieku, ani ze składników.
    (tmp_path / "dane" / "kopie" / "20260921T033558Z").mkdir(parents=True)
    z_katalogiem = check_kopia_zapasowa(ustawienia)
    assert z_katalogiem.ok is True and z_katalogiem.ostrzezenie is True
    assert "20260921T033558Z" not in z_katalogiem.detail


def test_ograniczony_ruch_zeruje_takze_opoznienia() -> None:
    """Wyciszenie ruchu obejmuje cały przebieg — opóźnienie też.

    Pomiar w przeglądarce na wydaniu z 21 września 2026 pokazał, że przy
    ``prefers-reduced-motion: reduce`` czas trwania spada do 0,00001 s, ale opóźnienie
    kaskady zostaje (0,08–0,32 s). Przy ``animation-fill-mode: both`` treść stoi wtedy
    na kryciu 0 i wyskakuje schodkami — czyli robi dokładnie to, przed czym ograniczenie
    ruchu ma chronić. Sprawdzenie stoi po stronie Pythona, bo jsdom nie liczy kaskady CSS,
    a projekt interfejsu nie ma typów ``node`` do czytania plików.
    """
    from pathlib import Path

    arkusz = (Path(__file__).resolve().parents[2] / "frontend" / "src" / "styles.css").read_text(
        encoding="utf-8"
    )

    galezie = {
        "systemowa": "@media (prefers-reduced-motion: reduce) {",
        "z ustawień konta": ':root[data-ruch="ograniczony"] *,',
    }
    for nazwa, poczatek in galezie.items():
        assert poczatek in arkusz, f"brak gałęzi {nazwa}"
        blok = arkusz[arkusz.index(poczatek) :]
        blok = blok[: blok.index("scroll-behavior: auto !important;")]
        assert "animation-delay: 0ms !important;" in blok, nazwa
        assert "transition-delay: 0ms !important;" in blok, nazwa


def test_kaskada_milczy_w_czasie_przejscia_widoku() -> None:
    """Dwa ruchy na jednej zmianie czytają się jak usterka (motion, sekcja „Przejścia między widokami”).

    Treść modułu bywa na miejscu od razu — szybka odpowiedź serwera albo lista z pamięci —
    i wtedy kaskada wejścia startuje równocześnie z przejściem widoku. Zmierzone na
    zbudowanym interfejsie 21 września 2026: przez pierwsze 480 ms osiem pozycji animowało
    się przy ``data-przejscie="true"``. Reguła zdejmuje animację na czas przejścia; po
    zdjęciu znacznika wraca i rusza od początku, więc kaskada gra po przejściu, nie razem
    z nim.
    """
    from pathlib import Path

    arkusz = (
        Path(__file__).resolve().parents[2] / "frontend" / "src" / "ruch" / "wejscia.css"
    ).read_text(encoding="utf-8")

    for selektor in (
        '.ruch-widok[data-przejscie="true"] > .ui-widok',
        '.ruch-widok[data-przejscie="true"] .ui-wejscie',
    ):
        assert selektor in arkusz, selektor
        blok = arkusz[arkusz.index(selektor) :]
        assert "animation: none;" in blok[: blok.index("}")], selektor
