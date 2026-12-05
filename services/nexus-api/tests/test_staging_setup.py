# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""`deploy/wydania/staging-setup.sh`: przedsionek na zasobach osobnych od produkcji.

Skrypt uruchamia koordynator na serwerze. Test puszcza go w katalogu tymczasowym, jako bieżące
konto (bez sudo) i na atrapach psql, createdb i valkey-cli. Pilnuje trzech obietnic: skrypt
dopisuje wyłącznie brakujące zmienne, drugi bieg niczego nie zmienia, a zasobu produkcji nie
przyjmie — ani zastanego w konfiguracji przedsionka, ani podanego opcją.
"""

from __future__ import annotations

import os
import pwd
import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

import pytest

from nexus.config import Settings

KORZEN = Path(__file__).resolve().parents[2]
SKRYPT = KORZEN / "deploy/wydania/staging-setup.sh"
WZOR = KORZEN / "deploy/wydania/staging.env.example"


@dataclass
class Stanowisko:
    katalog: Path
    przedsionek: Path
    produkcja: Path
    dane: Path
    dziennik: Path
    baza_jest: Path
    opcje: list[str]

    def uruchom(self, *dodatkowe: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", str(SKRYPT), *self.opcje, *dodatkowe], capture_output=True, text=True, check=False
        )

    def migawka(self) -> tuple[str, bytes, list[str]]:
        """Wszystko, co bieg mógłby zmienić: konfiguracja przedsionka, produkcji i drzewo katalogów."""
        sciezki = sorted(
            str(sciezka.relative_to(self.katalog))
            for sciezka in self.katalog.rglob("*")
            if sciezka != self.dziennik
        )
        return self.przedsionek.read_text(encoding="utf-8"), self.produkcja.read_bytes(), sciezki

    def wywolania(self) -> str:
        return self.dziennik.read_text(encoding="utf-8") if self.dziennik.exists() else ""


def _atrapa(sciezka: Path, tresc: str) -> None:
    sciezka.write_text("#!/bin/sh\n" + tresc, encoding="utf-8")
    sciezka.chmod(0o755)


def _zmienne(plik: Path) -> dict[str, str]:
    """Przypisania z pliku zmiennych (późniejsze wygrywa, jak w systemd), bez cudzysłowów."""
    wynik: dict[str, str] = {}
    for wiersz in plik.read_text(encoding="utf-8").splitlines():
        if "=" in wiersz and not wiersz.lstrip().startswith("#"):
            nazwa, wartosc = wiersz.split("=", 1)
            wynik[nazwa.strip()] = wartosc.strip().strip('"')
    return wynik


def _domyslna(pole: str) -> str:
    return str(Settings.model_fields[pole].default)


@pytest.fixture
def stanowisko(tmp_path: Path) -> Stanowisko:
    """Baza przedsionka jest, a jego konfiguracja ma już bazę i dane (układ ns341156 w tmp_path)."""
    konto = pwd.getpwuid(os.getuid()).pw_name
    run = tmp_path / "dane" / "run"
    run.mkdir(parents=True)
    dane = tmp_path / "przedsionek" / "dane"
    dane.mkdir(parents=True)
    atrapy = tmp_path / "atrapy"
    atrapy.mkdir()
    dziennik = tmp_path / "wywolania.log"
    baza_jest = tmp_path / "baza-jest"
    baza_jest.touch()
    _atrapa(atrapy / "psql", f'echo psql >> "{dziennik}"\n[ -e "{baza_jest}" ] && echo 1\nexit 0\n')
    _atrapa(atrapy / "createdb", f'echo "createdb $*" >> "{dziennik}"\ntouch "{baza_jest}"\n')
    _atrapa(atrapy / "valkey-cli", f'echo "valkey-cli $*" >> "{dziennik}"\necho PONG\n')
    produkcja = tmp_path / "nexus.env"
    produkcja.write_text(
        f'NEXUS_DATABASE_URL="postgresql+asyncpg://{konto}@/nexus?host={run}&port=5433"\n'
        f"NEXUS_DATA_DIR={tmp_path}/dane\n"
        f"NEXUS_CLAUDE_PROFILE_DIR={tmp_path}/dane/claude-profil\n"
        f'NEXUS_REDIS_URL="unix://{run}/valkey.sock?db=0"\n',
        encoding="utf-8",
    )
    przedsionek = tmp_path / "przedsionek.env"
    przedsionek.write_text(
        f'NEXUS_DATABASE_URL="postgresql+asyncpg://{konto}@/nexus_przedsionek?host={run}&port=5433"\n'
        f"NEXUS_DATA_DIR={dane}\n"
        "NEXUS_WORKER_CONCURRENCY=1\n",
        encoding="utf-8",
    )
    opcje = [
        "--konto", konto,
        "--konfiguracja", str(przedsionek),
        "--produkcja", str(produkcja),
        "--dane", str(dane),
        "--pg-gniazdo", str(run),
        "--pg-bin", str(atrapy),
        "--pg-lib", str(atrapy),
        "--valkey-gniazdo", str(run / "valkey.sock"),
        "--valkey-cli", str(atrapy / "valkey-cli"),
    ]  # fmt: skip
    return Stanowisko(tmp_path, przedsionek, produkcja, dane, dziennik, baza_jest, opcje)


def test_dopisuje_brakujace_i_nie_rusza_zastanych(stanowisko: Stanowisko) -> None:
    przed = stanowisko.przedsionek.read_text(encoding="utf-8")
    produkcja = stanowisko.produkcja.read_bytes()

    wynik = stanowisko.uruchom()

    assert wynik.returncode == 0, wynik.stderr
    assert stanowisko.przedsionek.read_text(encoding="utf-8").startswith(przed)
    zmienne = _zmienne(stanowisko.przedsionek)
    assert zmienne["NEXUS_QDRANT_COLLECTION"] == "nexus_przedsionek"
    assert zmienne["NEXUS_REDIS_URL"] == f"unix://{stanowisko.katalog}/dane/run/valkey.sock?db=2"
    # Bez tokenu profil nie przechodzi: przedsionek zostaje przy profilu produkcji, zamiast stracić agenta.
    assert "NEXUS_CLAUDE_PROFILE_DIR" not in zmienne
    assert (stanowisko.dane / "claude-profil").is_dir()
    assert "createdb" not in stanowisko.wywolania()
    assert stanowisko.produkcja.read_bytes() == produkcja
    # Plik czyta też powłoka (`.`) — dopiski muszą przez nią przejść.
    zrodlo = subprocess.run(
        ["bash", "-c", f'set -euo pipefail; set -a; . "{stanowisko.przedsionek}"; set +a'],
        capture_output=True,
        text=True,
        check=False,
    )
    assert zrodlo.returncode == 0, zrodlo.stderr


def test_drugi_bieg_niczego_nie_zmienia(stanowisko: Stanowisko) -> None:
    assert stanowisko.uruchom().returncode == 0
    po_pierwszym = stanowisko.migawka()

    wynik = stanowisko.uruchom()

    assert wynik.returncode == 0, wynik.stderr
    assert "Nic do zmiany." in wynik.stdout
    assert stanowisko.migawka() == po_pierwszym
    # Brak tokenu to jeszcze nie koniec pracy (kod 1), ale sprawdzenie też niczego nie zmienia.
    sprawdzenie = stanowisko.uruchom("--sprawdz")
    assert sprawdzenie.returncode == 1
    assert "token Claude" in sprawdzenie.stdout
    assert stanowisko.migawka() == po_pierwszym


def test_profil_przechodzi_dopiero_z_tokenem(stanowisko: Stanowisko) -> None:
    assert stanowisko.uruchom().returncode == 0
    token = stanowisko.dane / "claude-profil" / "oauth-token"
    token.write_text("sk-ant-oat01-atrapa\n", encoding="utf-8")
    token.chmod(0o600)

    wynik = stanowisko.uruchom()

    assert wynik.returncode == 0, wynik.stderr
    profil = _zmienne(stanowisko.przedsionek)["NEXUS_CLAUDE_PROFILE_DIR"]
    assert profil == str(stanowisko.dane / "claude-profil")
    koniec = stanowisko.uruchom("--sprawdz")
    assert koniec.returncode == 0, koniec.stdout + koniec.stderr
    assert "nic do zrobienia" in koniec.stdout


def test_nowa_konfiguracja_dostaje_komplet_i_prawa_600(stanowisko: Stanowisko) -> None:
    """Nowy serwer: pliku konfiguracji jeszcze nie ma, bazy przedsionka też nie."""
    stanowisko.baza_jest.unlink()
    nowa = stanowisko.katalog / "konfiguracja" / "przedsionek.env"
    nowa.parent.mkdir()
    dane = stanowisko.katalog / "przedsionek" / "dane"
    opcje = ("--konfiguracja", str(nowa), "--dane", str(dane), "--dane-aplikacji", str(dane))

    wynik = stanowisko.uruchom(*opcje)

    assert wynik.returncode == 0, wynik.stderr
    assert nowa.stat().st_mode & 0o777 == 0o600
    zmienne = _zmienne(nowa)
    assert set(zmienne) == {
        "NEXUS_DATABASE_URL",
        "NEXUS_DATA_DIR",
        "NEXUS_QDRANT_COLLECTION",
        "NEXUS_REDIS_URL",
    }
    assert "/nexus_przedsionek?" in zmienne["NEXUS_DATABASE_URL"]
    assert zmienne["NEXUS_DATA_DIR"] == str(dane)
    assert (dane / "claude-profil").is_dir()
    assert stanowisko.wywolania().count("createdb") == 1
    tresc = nowa.read_text(encoding="utf-8")
    assert stanowisko.uruchom(*opcje).returncode == 0
    assert nowa.read_text(encoding="utf-8") == tresc
    assert stanowisko.wywolania().count("createdb") == 1


def _bez(plik: Path, nazwa: str) -> None:
    wiersze = plik.read_text(encoding="utf-8").splitlines(keepends=True)
    plik.write_text("".join(w for w in wiersze if not w.startswith(f"{nazwa}=")), encoding="utf-8")


def _dopisz(plik: Path, wiersz: str) -> None:
    with plik.open("a", encoding="utf-8") as strumien:
        strumien.write(wiersz + "\n")


@pytest.mark.parametrize(
    "przypadek",
    [
        "kolekcja domyślna z config.py",
        "baza domyślna z config.py",
        "baza Valkey produkcji",
        "baza Valkey Nextcloud",
        "profil produkcji",
        "chmura produkcji (adres domyślny z config.py)",
        "chmura bez occ.sh przedsionka",
    ],
)
def test_zasob_produkcji_zatrzymuje_bieg_bez_zmian(stanowisko: Stanowisko, przypadek: str) -> None:
    """Wartości domyślne config.py obowiązują produkcję, gdy jej pliki milczą — skrypt musi je znać."""
    opcje: tuple[str, ...] = ()
    if przypadek == "kolekcja domyślna z config.py":
        _dopisz(stanowisko.przedsionek, f"NEXUS_QDRANT_COLLECTION={_domyslna('qdrant_collection')}")
    elif przypadek == "baza domyślna z config.py":
        _bez(stanowisko.produkcja, "NEXUS_DATABASE_URL")
        _dopisz(stanowisko.przedsionek, f'NEXUS_DATABASE_URL="{_domyslna("database_url")}"')
    elif przypadek == "baza Valkey produkcji":
        opcje = ("--valkey-baza", "0")
    elif przypadek == "baza Valkey Nextcloud":
        opcje = ("--valkey-baza", "1")
    elif przypadek.startswith("chmura"):
        _chmura_przedsionka(stanowisko)
        if przypadek == "chmura bez occ.sh przedsionka":
            _bez(stanowisko.przedsionek, "NEXUS_CHMURA_OCC")
        else:
            _bez(stanowisko.przedsionek, "NEXUS_CHMURA_URL")
            _dopisz(stanowisko.przedsionek, f"NEXUS_CHMURA_URL={_domyslna('chmura_url')}")
    else:
        opcje = ("--profil", str(stanowisko.katalog / "dane" / "claude-profil"))
    stanowisko.baza_jest.unlink()
    przed = stanowisko.migawka()

    wynik = stanowisko.uruchom(*opcje)

    assert wynik.returncode == 1, wynik.stdout
    assert "BŁĄD" in wynik.stderr and "Nic nie zmieniono." in wynik.stderr
    assert stanowisko.migawka() == przed
    assert "createdb" not in stanowisko.wywolania()


def _chmura_przedsionka(stanowisko: Stanowisko) -> None:
    """Zmienne, które deploy/chmura/staging.sh ustawia w konfiguracji przedsionka."""
    for wiersz in (
        "NEXUS_CHMURA_URL=http://127.0.0.1:8945",
        f"NEXUS_CHMURA_TOKEN_FILE={stanowisko.katalog}/przedsionek/konfiguracja/chmura-token",
        f"NEXUS_CHMURA_OCC={stanowisko.katalog}/przedsionek/wersja/deploy/chmura/occ.sh",
        f"NEXUS_CHMURA_KATALOG={stanowisko.dane}/nextcloud",
    ):
        _dopisz(stanowisko.przedsionek, wiersz)


@pytest.mark.parametrize(("wiersz", "stan"), [(None, "z nexus.env"), ("NEXUS_CHMURA_URL=", "wyłączona")])
def test_chmura_wylaczona_albo_dziedziczona(stanowisko: Stanowisko, wiersz: str | None, stan: str) -> None:
    if wiersz:
        _dopisz(stanowisko.przedsionek, wiersz)

    wynik = stanowisko.uruchom("--sprawdz")

    assert f"chmura: {stan}" in wynik.stdout, wynik.stdout + wynik.stderr
    assert "BŁĄD" not in wynik.stderr


def test_osobna_chmura_przedsionka_przechodzi(stanowisko: Stanowisko) -> None:
    """Układ po deploy/chmura/staging.sh: własny Nextcloud, hasło aplikacji, occ.sh przedsionka."""
    _chmura_przedsionka(stanowisko)
    przed = stanowisko.przedsionek.read_text(encoding="utf-8")

    wynik = stanowisko.uruchom()

    assert wynik.returncode == 0, wynik.stderr
    assert "chmura: osobna instancja http://127.0.0.1:8945" in wynik.stdout
    # Zmiennych chmury skrypt nie dopisuje ani nie zmienia.
    assert stanowisko.przedsionek.read_text(encoding="utf-8").startswith(przed)


def test_konfiguracja_przedsionka_nie_moze_byc_plikiem_produkcji(stanowisko: Stanowisko) -> None:
    przed = stanowisko.migawka()

    wynik = stanowisko.uruchom("--konfiguracja", str(stanowisko.produkcja))

    assert wynik.returncode == 2
    assert stanowisko.migawka() == przed


def _liczba(wzor: str, plik: Path) -> int:
    trafienie = re.search(wzor, plik.read_text(encoding="utf-8"), re.MULTILINE)
    assert trafienie, f"{plik.relative_to(KORZEN)}: brak {wzor}"
    return int(trafienie.group(1))


def test_baza_valkey_przedsionka_wolna_i_w_zakresie() -> None:
    """Bazy Valkey 0 i 1 są zajęte (produkcja, Nextcloud), a `databases` ogranicza numery."""
    przedsionek = _liczba(r"^VALKEY_BAZA=(\d+)$", SKRYPT)
    chmura = _liczba(r"redis dbindex[^\n]*?(\d+)[^\d\n]*$", KORZEN / "deploy/chmura/konfiguracja.sh")
    produkcja = _liczba(r"^NEXUS_REDIS_URL=.*db=(\d+)", KORZEN / ".env.example")
    bazy = _liczba(r"^databases (\d+)$", KORZEN / "deploy/valkey/valkey.conf.szablon")

    assert _liczba(r"^VALKEY_BAZA_CHMURY=(\d+)$", SKRYPT) == chmura
    assert _liczba(r"^NEXUS_REDIS_URL=.*db=(\d+)", WZOR) == przedsionek
    assert przedsionek not in {chmura, produkcja}
    assert przedsionek < bazy


def test_wartosci_domyslne_to_uklad_serwera() -> None:
    """Bez opcji skrypt celuje w przedsionek i produkcję w
    /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments (pliki środowiska w katalogu sekretów),
    konto danaco-nexus."""
    wynik = subprocess.run(["bash", str(SKRYPT), "--help"], capture_output=True, text=True, check=True)
    projekt = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments"
    sekrety = "/etc/danaco/secrets/danaco-nexus-1.0/nexus"
    oczekiwane = {
        "--konto": "[danaco-nexus]",
        "--konfiguracja": f"[{sekrety}/staging/staging.env]",
        "--produkcja": f"[{sekrety}/production/nexus.env "
        f"{sekrety}/production/production.env]",
        "--dane KATALOG": f"[{projekt}/staging/nexus/data]",
        "--pg-gniazdo": f"[{projekt}/production/nexus/data/run]",
        "--pg-bin": "[/danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin]",
        "--valkey-cli": "[/danaco-nexus/danaco-services/valkey/bin/valkey-cli]",
    }
    # Wartość domyślna stoi na końcu opisu opcji (przy --produkcja — w wierszu kontynuacji).
    opisy = re.split(r"\n(?=  --)", wynik.stdout)
    for opcja, wartosc in oczekiwane.items():
        (opis,) = [o for o in opisy if o.strip().startswith(opcja)]
        assert opis.rstrip().endswith(wartosc), opis
