"""`deploy/serwer/przenies-dane.sh`: dane Nexusa w nowym układzie, bez kluczy i bez pominięć.

Próby idą na atrapie starego drzewa w katalogu tymczasowym, z celem lokalnym (`--host ''`): bez
ssh, sudo i zmiany właściciela. Mapowanie czyta skrypt z `deploy/serwer/mapowanie-danych.tsv` —
tego samego pliku, którego używa `sprawdz-przeniesienie.sh`.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(shutil.which("rsync") is None, reason="brak rsync")

REPO = Path(__file__).resolve().parents[2]
SKRYPT = REPO / "deploy" / "serwer" / "przenies-dane.sh"
MAPOWANIE = REPO / "deploy" / "serwer" / "mapowanie-danych.tsv"

KLUCZE_APP = (
    "chmura-token",
    "google-api-key",
    "semantic-scholar-key",
    "stripe-klucz",
    "stripe-webhook",
    "vapid",
    "poczta.json",
)
#: Źródło (względem starego korzenia) → cel (względem katalogu aplikacji) dla plików próbnych.
OCZEKIWANE = {
    "dane/app/files/ab/plik.pdf": "produkcja/uzytkownicy/pliki/ab/plik.pdf",
    "dane/app/kod/projekt/main.py": "produkcja/uzytkownicy/kod/projekt/main.py",
    "dane/app/strony/sklep/index.html": "produkcja/uzytkownicy/strony/sklep/index.html",
    "dane/app/poczta/jan.json": "produkcja/uzytkownicy/poczta-konta/jan.json",
    "dane/app/chmura-konta/jan.json": "produkcja/uzytkownicy/chmura-konta/jan.json",
    "dane/nextcloud/dane/.ncdata": "produkcja/uzytkownicy/chmura/.ncdata",
    "dane/nextcloud/dane/jan/files/a.txt": "produkcja/uzytkownicy/chmura/jan/files/a.txt",
    "dane/app/work/cli-1/wynik.txt": "produkcja/dane/praca/work/cli-1/wynik.txt",
    "dane/app/agent/notatka.md": "produkcja/dane/praca/agent/notatka.md",
    "dane/app/cache/thumbnails/t.jpg": "produkcja/dane/cache/thumbnails/t.jpg",
    "dane/app/pobieranie/nexus.exe": "produkcja/dane/pobieranie/nexus.exe",
    "dane/nextcloud/nextcloud/occ": "produkcja/dane/nextcloud/nextcloud/occ",
    "dane/nextcloud/nextcloud/config/config.php": "produkcja/dane/nextcloud/nextcloud/config/config.php",
    "dane/claude-profil/projects/p/sesja.jsonl": "produkcja/dane/claude-profil/projects/p/sesja.jsonl",
    "dane/qdrant/storage/kolekcja/segment": "produkcja/dane/qdrant/storage/kolekcja/segment",
    "wydania/dane-przedsionek/app/files/cd/p.pdf": "przedsionek/dane/app/files/cd/p.pdf",
    # Projekt klienta może mieć pliki o nazwach kluczy — to jego dane i jadą.
    "dane/app/kod/projekt/stripe-klucz": "produkcja/uzytkownicy/kod/projekt/stripe-klucz",
}
#: Pliki, które nie mogą pojawić się nigdzie po stronie celu.
SEKRETY = (
    *(f"dane/app/{k}" for k in KLUCZE_APP),
    "dane/app/android-keystore/nexus.jks",
    "dane/app/poczta-zapas/poczta.json",
    "dane/klucze/android/upload.jks",
    "dane/nextcloud/db-haslo",
    "dane/nextcloud/admin-haslo-poczatkowe",
    "dane/claude-profil/oauth-token",
    "dane/claude-profil/.credentials.json",
    "wydania/dane-przedsionek/app/vapid",
)
POMINIETE = (
    "dane/postgres/PG_VERSION",
    "dane/kopie/20260927/pliki.tar.zst",
    "dane/app/logs/api.log",
    "dane/nextcloud/nextcloud.log",
    "dane/qdrant/tmp/t",
    "dane/.cache/uv/x",
    "wydania/dane-przedsionek/app/logs/api.log",
)


@pytest.fixture
def drzewa(tmp_path: Path) -> tuple[Path, Path]:
    """Atrapa starego korzenia Nexusa i przygotowany (przez W1) katalog aplikacji na celu."""
    stary, aplikacja = tmp_path / "stary", tmp_path / "aplikacja"
    for sciezka in (*OCZEKIWANE, *POMINIETE):
        plik = stary / sciezka
        plik.parent.mkdir(parents=True, exist_ok=True)
        plik.write_text(f"dane {sciezka}\n", encoding="utf-8")
    for sciezka in SEKRETY:
        plik = stary / sciezka
        plik.parent.mkdir(parents=True, exist_ok=True)
        plik.write_text("SEKRET-ATRAPA\n", encoding="utf-8")
    for katalog in ("produkcja", "przedsionek/dane/app"):
        (aplikacja / katalog).mkdir(parents=True)
    # Klucz, który koordynator położył już na celu: --delete nie może go usunąć.
    (aplikacja / "przedsionek/dane/app/vapid").write_text("KLUCZ-KOORDYNATORA\n", encoding="utf-8")
    return stary, aplikacja


def uruchom(stary: Path, aplikacja: Path, *opcje: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [
            "bash",
            str(SKRYPT),
            "--zrodlo",
            str(stary),
            "--cel",
            str(aplikacja),
            "--host",
            "",
            "--dziennik",
            str(aplikacja.parent / "dziennik.log"),
            *opcje,
        ],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )


def pliki(katalog: Path) -> set[str]:
    return {str(p.relative_to(katalog)) for p in katalog.rglob("*") if p.is_file()}


def test_sprawdz_niczego_nie_zmienia_i_pokazuje_wykluczenia(drzewa: tuple[Path, Path]) -> None:
    stary, aplikacja = drzewa
    przed = pliki(aplikacja)

    wynik = uruchom(stary, aplikacja, "--wstepnie", "--sprawdz")

    assert wynik.returncode == 0, wynik.stdout[-3000:] + wynik.stderr[-500:]
    assert pliki(aplikacja) == przed
    assert "dane/app/files → produkcja/uzytkownicy/pliki" in wynik.stdout
    assert "/oauth-token (klucz, przenosi koordynator)" in wynik.stdout
    assert "klucz      dane/app/vapid" in wynik.stdout
    assert "zostaje    dane/postgres" in wynik.stdout


def test_kopia_w_nowym_ukladzie_bez_kluczy(drzewa: tuple[Path, Path]) -> None:
    stary, aplikacja = drzewa

    wynik = uruchom(stary, aplikacja, "--wstepnie")

    assert wynik.returncode == 0, wynik.stdout[-3000:] + wynik.stderr[-500:]
    na_celu = pliki(aplikacja)
    for zrodlo, cel in OCZEKIWANE.items():
        assert cel in na_celu, zrodlo
        assert (aplikacja / cel).read_text(encoding="utf-8") == f"dane {zrodlo}\n"
    tresci = [(aplikacja / p).read_text(encoding="utf-8") for p in na_celu]
    assert "SEKRET-ATRAPA\n" not in tresci
    assert (aplikacja / "przedsionek/dane/app/vapid").read_text(encoding="utf-8") == "KLUCZ-KOORDYNATORA\n"
    for pominiety in POMINIETE:
        assert Path(pominiety).name not in {Path(p).name for p in na_celu}, pominiety

    powtorka = uruchom(stary, aplikacja, "--wstepnie")
    assert powtorka.returncode == 0
    assert pliki(aplikacja) == na_celu


def test_nieznana_pozycja_zrodla_konczy_sie_kodem_3(drzewa: tuple[Path, Path]) -> None:
    stary, aplikacja = drzewa
    (stary / "dane" / "nowy-modul").mkdir()

    wynik = uruchom(stary, aplikacja, "--wstepnie", "--sprawdz")

    assert wynik.returncode == 3
    assert "NIEZNANE   dane/nowy-modul" in wynik.stdout


def test_klucz_bez_wykluczenia_w_mapowaniu_zatrzymuje_przed_kopia(
    drzewa: tuple[Path, Path], tmp_path: Path
) -> None:
    stary, aplikacja = drzewa
    mapowanie = tmp_path / "mapowanie.tsv"
    mapowanie.write_text(MAPOWANIE.read_text(encoding="utf-8").replace(",/vapid", ""), encoding="utf-8")

    wynik = uruchom(stary, aplikacja, "--wstepnie", "--mapowanie", str(mapowanie))

    assert wynik.returncode == 1
    assert "wydania/dane-przedsionek/app/vapid" in wynik.stderr
    assert not (aplikacja / "przedsionek/dane/app/files").exists()


def test_dosylka_odmawia_przy_dzialajacych_uslugach(drzewa: tuple[Path, Path]) -> None:
    """Jednostka systemd, która na pewno działa, udaje usługę Nexusa."""
    if shutil.which("systemctl") is None:
        pytest.skip("brak systemctl")
    stan = subprocess.run(
        ["systemctl", "is-active", "init.scope"], capture_output=True, text=True, check=False
    )
    if stan.stdout.strip() != "active":
        pytest.skip("systemd nie działa")
    stary, aplikacja = drzewa

    wynik = uruchom(stary, aplikacja, "--dosylka", "--uslugi", "init.scope")

    assert wynik.returncode == 1
    assert "działają init.scope" in wynik.stderr
    assert not (aplikacja / "produkcja" / "uzytkownicy").exists()
