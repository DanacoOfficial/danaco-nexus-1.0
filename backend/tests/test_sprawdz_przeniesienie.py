"""`deploy/serwer/sprawdz-przeniesienie.sh` i jego wykazy: kontrola obejmuje wszystkie tabele modeli.

Wykaz tabel (`tabele-przeniesienia.tsv`) ma decyzję dla każdej tabeli z `Base.metadata`, a każda
pozycja wskazuje plik, który tę tabelę definiuje — nowa tabela bez decyzji zatrzymuje bramkę.
Tryb `--sprawdz` tylko pokazuje polecenia, więc działa bez sieci, sudo i baz.
"""

from __future__ import annotations

import importlib
import pkgutil
import re
import subprocess
from pathlib import Path

import nexus.models
from nexus.db import Base

REPO = Path(__file__).resolve().parents[2]
SERWER = REPO / "deploy" / "serwer"
SKRYPT = SERWER / "sprawdz-przeniesienie.sh"


def wiersze(plik: Path) -> list[list[str]]:
    return [
        w.split("\t")
        for w in plik.read_text(encoding="utf-8").splitlines()
        if w.strip() and not w.startswith("#")
    ]


def tabele_modeli() -> set[str]:
    for modul in pkgutil.iter_modules(nexus.models.__path__):
        importlib.import_module(f"nexus.models.{modul.name}")
    return set(Base.metadata.tables)


def test_wykaz_tabel_ma_decyzje_dla_kazdej_tabeli_modeli() -> None:
    wykaz = wiersze(SERWER / "tabele-przeniesienia.tsv")
    nazwy = [w[0] for w in wykaz]

    assert len(nazwy) == len(set(nazwy))
    assert set(nazwy) == tabele_modeli()
    for tabela, kontrola, model, uwaga in wykaz:
        assert kontrola in {"liczba", "pomin"}, tabela
        assert uwaga.strip(), tabela
        zrodlo = (REPO / model).read_text(encoding="utf-8")
        assert re.search(rf'__tablename__\s*=\s*"{tabela}"', zrodlo), (
            f"{tabela} nie jest zdefiniowana w {model}"
        )


def test_kluczowe_tabele_sa_liczone() -> None:
    """Plan W2c pkt 6 i Weryfikacja W4: portal_users, conversations, files."""
    liczone = {w[0] for w in wiersze(SERWER / "tabele-przeniesienia.tsv") if w[1] == "liczba"}

    assert {"portal_users", "conversations", "files", "messages", "sessions"} <= liczone


def test_mapowanie_ma_szesc_pol_i_cele_w_ukladzie_planu() -> None:
    for pola in wiersze(SERWER / "mapowanie-danych.tsv"):
        assert len(pola) == 6, pola
        zrodlo, cel, kontrola, pomin, rozne, _opis = pola
        if cel == "-":
            assert (kontrola, pomin, rozne) == ("-", "-", "-"), zrodlo
            continue
        assert cel.startswith(("produkcja/uzytkownicy/", "produkcja/dane/", "przedsionek/dane/")), cel
        assert kontrola in {"pliki", "tresc", "brak"}, zrodlo
        if kontrola == "pliki":
            assert cel.startswith("produkcja/uzytkownicy/"), zrodlo


def test_sprawdz_pokazuje_polecenia_dla_wszystkich_par_i_tabel(tmp_path: Path) -> None:
    wynik = subprocess.run(
        ["bash", str(SKRYPT), "--sprawdz", "--dziennik", str(tmp_path / "dziennik.log")],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )

    assert wynik.returncode == 0, wynik.stdout[-2000:] + wynik.stderr[-500:]
    pary = [w for w in wiersze(SERWER / "mapowanie-danych.tsv") if w[1] != "-" and w[2] != "brak"]
    for zrodlo, cel, *_ in pary:
        assert f"   {zrodlo} → {cel}\n" in wynik.stdout
        assert f"admin@10.10.0.2:/danaco/nexus/aplikacja/{cel}/" in wynik.stdout
    assert "rsync --dry-run --checksum --itemize-changes --delete" in wynik.stdout
    assert "'portal_users'" in wynik.stdout
    # PostgreSQL starego serwera ze starego układu, nowego — z usług Nexusa w /danaco/uslugi.
    psql = [w for w in wynik.stdout.splitlines() if "/psql " in w or "/pg_isready " in w]
    zdalne = [w for w in psql if "[admin@10.10.0.2]" in w]
    lokalne = [w for w in psql if w not in zdalne]
    assert len(zdalne) == 2 and len(lokalne) == 2, psql
    for w in zdalne:
        assert "LD_LIBRARY_PATH=/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu" in w, w
        assert " /danaco/uslugi/postgresql/usr/lib/postgresql/18/bin/" in w, w
        assert "/danaco/programy/" not in w, w
    for w in lokalne:
        assert " /danaco/programy/postgresql-18/usr/lib/postgresql/18/bin/" in w, w
        assert "/danaco/uslugi/" not in w, w
    assert "== Plan gotowy — nic nie zostało uruchomione (kod 0)" in wynik.stdout
