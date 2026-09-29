"""Skrypt kopii zapasowej (deploy/kopia-zapasowa.sh) na układzie tymczasowym.

Prawdziwy klaster PostgreSQL z programów usług (initdb w katalogu testu, gniazdo w dane/run),
atrapa API migawek Qdranta i dwa repozytoria git. Skrypt działa z konta testu — konto usług
podaje NEXUS_USLUGA_UZYTKOWNIK, więc nie podnosi się przez sudo. Bez programów PostgreSQL usług
(maszyna inna niż serwer) test się pomija.
"""

from __future__ import annotations

import getpass
import io
import os
import shutil
import subprocess
import tarfile
import threading
import time
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
SKRYPT = KORZEN / "deploy" / "kopia-zapasowa.sh"
POSTGRESQL = Path("/danaco/uslugi/postgresql")
PG_BIN = POSTGRESQL / "usr/lib/postgresql/18/bin"
PG_LIB = POSTGRESQL / "usr/lib/x86_64-linux-gnu"
KLUCZ_QDRANTA = "klucz-testowy-qdrant"

pytestmark = pytest.mark.skipif(
    not (PG_BIN / "initdb").is_file() or shutil.which("zstd") is None or shutil.which("jq") is None,
    reason="brak programów PostgreSQL usług, zstd albo jq",
)


def _srodowisko_pg() -> dict[str, str]:
    return {**os.environ, "LD_LIBRARY_PATH": str(PG_LIB)}


def _pg(*argumenty: str, **opcje: object) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        list(argumenty), capture_output=True, text=True, check=True, env=_srodowisko_pg(), **opcje
    )


class _AtrapaQdranta(BaseHTTPRequestHandler):
    """POST /snapshots, GET i DELETE /snapshots/<nazwa> — jak API migawek pełnych Qdranta."""

    wymagany_klucz: str | None = None
    zdarzenia: list[str] = []

    def log_message(self, *_: object) -> None:
        pass

    def _klucz_poprawny(self) -> bool:
        if self.wymagany_klucz is None or self.headers.get("api-key") == self.wymagany_klucz:
            return True
        self.send_response(401)
        self.end_headers()
        return False

    def do_POST(self) -> None:  # noqa: N802 - nazwa z http.server
        if not self._klucz_poprawny():
            return
        self.zdarzenia.append("utworz")
        tresc = b'{"result":{"name":"full-snapshot-test.snapshot"},"status":"ok"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(tresc)))
        self.end_headers()
        self.wfile.write(tresc)

    def do_GET(self) -> None:  # noqa: N802
        if not self._klucz_poprawny():
            return
        bufor = io.BytesIO()
        with tarfile.open(fileobj=bufor, mode="w") as archiwum:
            dane = b"migawka"
            wpis = tarfile.TarInfo("collections/wiedza/segment")
            wpis.size = len(dane)
            archiwum.addfile(wpis, io.BytesIO(dane))
        self.zdarzenia.append("pobierz")
        self.send_response(200)
        self.send_header("Content-Length", str(len(bufor.getvalue())))
        self.end_headers()
        self.wfile.write(bufor.getvalue())

    def do_DELETE(self) -> None:  # noqa: N802
        if not self._klucz_poprawny():
            return
        self.zdarzenia.append("usun")
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()


@pytest.fixture
def qdrant() -> Iterator[tuple[str, type[_AtrapaQdranta]]]:
    obsluga = type("Atrapa", (_AtrapaQdranta,), {"wymagany_klucz": KLUCZ_QDRANTA, "zdarzenia": []})
    serwer = ThreadingHTTPServer(("127.0.0.1", 0), obsluga)
    watek = threading.Thread(target=serwer.serve_forever, daemon=True)
    watek.start()
    try:
        yield f"http://127.0.0.1:{serwer.server_address[1]}", obsluga
    finally:
        serwer.shutdown()
        serwer.server_close()


def _git(katalog: Path, *argumenty: str) -> None:
    subprocess.run(
        ["git", "-C", str(katalog), "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
         *argumenty],
        check=True,
        capture_output=True,
    )


def _repozytorium(katalog: Path, pliki: dict[str, str]) -> None:
    for sciezka, tresc in pliki.items():
        (katalog / sciezka).parent.mkdir(parents=True, exist_ok=True)
        (katalog / sciezka).write_text(tresc, encoding="utf-8")
    _git(katalog, "init", "-q", "-b", "main")
    _git(katalog, "add", "-A")
    _git(katalog, "commit", "-q", "-m", "początek")


@pytest.fixture
def uklad(tmp_path_factory: pytest.TempPathFactory) -> Iterator[dict[str, Path]]:
    """Układ katalogów produkcji w miniaturze z działającym klastrem na gnieździe dane/run."""
    # Krótki katalog: ścieżka gniazda PostgreSQL ma najwyżej 107 bajtów, a nazwy tmp_path
    # od nazwy testu łatwo ją przekraczają.
    tmp_path = tmp_path_factory.mktemp("k")
    dane = tmp_path / "dane"
    run = dane / "run"
    run.mkdir(parents=True)
    klaster = tmp_path / "klaster"
    _pg(str(PG_BIN / "initdb"), "-D", str(klaster), "-A", "peer", "-U", getpass.getuser(), "--no-sync")
    _pg(
        str(PG_BIN / "pg_ctl"), "-D", str(klaster), "-w", "-l", str(tmp_path / "klaster.log"),
        "-o", f"-k {run} -p 5433 -c listen_addresses=''", "start",
    )
    try:
        for baza in ("nexus", "nextcloud", "nexus_przedsionek", "nexus_test"):
            _pg(str(PG_BIN / "createdb"), "-h", str(run), "-p", "5433", baza)
        _pg(
            str(PG_BIN / "psql"), "-h", str(run), "-p", "5433", "-d", "nexus", "-c",
            "CREATE TABLE users (id int); INSERT INTO users VALUES (1), (2);",
        )

        (dane / "nextcloud/nextcloud/config").mkdir(parents=True)
        (dane / "nextcloud/nextcloud/config/config.php").write_text("<?php $CONFIG = [];\n")
        profil = dane / "claude-profil"
        for sciezka in ("oauth-token", "oauth-tokeny/konto-1", "sessions/s1", "session-env/e1", "projects/p"):
            (profil / sciezka).parent.mkdir(parents=True, exist_ok=True)
            (profil / sciezka).write_text("x")
        (dane / "poczta.json").write_text("{}\n")
        (dane / "poczta-zapas").mkdir()
        (dane / "poczta-zapas/poczta.json.1").write_text("{}\n")

        konfiguracja = tmp_path / "produkcja/konfiguracja"
        konfiguracja.mkdir(parents=True)
        (konfiguracja / "nexus.env").write_text("NEXUS_X=1\n")
        # Ręczna kopia roota: konto usług jej nie przeczyta — kopia ma ją pominąć, nie paść.
        (konfiguracja / "nexus.env.przed-zmiana").write_text("NEXUS_X=0\n")
        (konfiguracja / "nexus.env.przed-zmiana").chmod(0)
        (konfiguracja / "android-keystore").mkdir()
        (konfiguracja / "android-keystore/nexus-release.jks").write_bytes(b"\x00klucz")
        przedsionek = tmp_path / "przedsionek/konfiguracja"
        przedsionek.mkdir(parents=True)
        (przedsionek / "nexus.env").write_text("NEXUS_X=2\n")
        uzytkownicy = tmp_path / "produkcja/uzytkownicy"
        (uzytkownicy / "pliki/1").mkdir(parents=True)
        (uzytkownicy / "pliki/1/umowa.pdf").write_text("pdf")

        repozytorium = tmp_path / "repozytorium"
        _repozytorium(
            repozytorium,
            {
                "backend/nexus/__init__.py": "",
                "deploy/kopia-zapasowa.sh": "#!/bin/sh\n",
                ".gitignore": "/marka/\n/frontend/public/film/\nnode_modules/\n",
            },
        )
        for sciezka in ("marka/design-system/tokeny.json", "marka/landing/a.html", "marka/logo/znak.svg",
                        "frontend/public/film/intro.mp4", "frontend/node_modules/x/index.js"):
            (repozytorium / sciezka).parent.mkdir(parents=True, exist_ok=True)
            (repozytorium / sciezka).write_text("m")
        (repozytorium / "backend/nieuzbrojone.py").write_text("# praca poza commitem\n")
        witryna = tmp_path / "witryna"
        _repozytorium(witryna, {"index.html": "<h1>Nexus</h1>\n"})
        klucz = tmp_path / "qdrant-api-key"
        klucz.write_text(KLUCZ_QDRANTA + "\n")

        yield {
            "dane": dane,
            "run": run,
            "konfiguracja": konfiguracja,
            "przedsionek": przedsionek,
            "uzytkownicy": uzytkownicy,
            "repozytorium": repozytorium,
            "witryna": witryna,
            "klucz": klucz,
            "kopie": tmp_path / "kopie",
        }
    finally:
        subprocess.run(
            [str(PG_BIN / "pg_ctl"), "-D", str(klaster), "-m", "immediate", "stop"],
            capture_output=True, env=_srodowisko_pg(), check=False,
        )


def _kopia(uklad: dict[str, Path], qdrant_url: str, **zmiany: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        "PATH": os.environ["PATH"],
        "HOME": os.environ.get("HOME", "/tmp"),
        "NEXUS_USLUGA_UZYTKOWNIK": getpass.getuser(),
        "NEXUS_DANE": str(uklad["dane"]),
        "NEXUS_KONFIGURACJA": str(uklad["konfiguracja"]),
        "NEXUS_PRZEDSIONEK_KONFIGURACJA": str(uklad["przedsionek"]),
        "NEXUS_UZYTKOWNICY": str(uklad["uzytkownicy"]),
        "NEXUS_REPOZYTORIUM": str(uklad["repozytorium"]),
        "NEXUS_WITRYNA": str(uklad["witryna"]),
        "NEXUS_QDRANT_URL": qdrant_url,
        "NEXUS_QDRANT_API_KEY_FILE": str(uklad["klucz"]),
        **zmiany,
    }
    return subprocess.run(
        ["bash", str(SKRYPT), str(uklad["kopie"])], capture_output=True, text=True, env=srodowisko,
        check=False, timeout=300,
    )


def _kopie(katalog: Path) -> list[Path]:
    return sorted(p for p in katalog.iterdir() if p.is_dir() and not p.name.startswith("."))


def _lista(archiwum: Path) -> list[str]:
    wynik = subprocess.run(
        ["tar", "--use-compress-program=zstd -d -q", "-tf", str(archiwum)],
        capture_output=True, text=True, check=True,
    )
    return wynik.stdout.splitlines()


def test_kopia_obejmuje_wszystkie_skladniki(uklad: dict[str, Path], qdrant, tmp_path: Path) -> None:
    url, atrapa = qdrant
    # Poświadczenie z LoadCredential= (klucz Androida zostaje u właściciela pliku, decyzja D24).
    poswiadczenia = tmp_path / "poswiadczenia"
    poswiadczenia.mkdir()
    (poswiadczenia / "android_nexus-release.jks").write_bytes(b"\x00klucz-u-admina")
    wynik = _kopia(uklad, url, CREDENTIALS_DIRECTORY=str(poswiadczenia))
    assert wynik.returncode == 0, wynik.stdout + wynik.stderr

    (kopia,) = _kopie(uklad["kopie"])
    assert not [p for p in uklad["kopie"].iterdir() if p.name.startswith(".w-toku-")]
    nazwy = {p.name for p in kopia.iterdir()}
    assert {
        "nexus.dump", "nextcloud.dump", "nexus_przedsionek.dump", "role-i-uprawnienia.sql",
        "uzytkownicy.tar.zst", "nextcloud.tar.zst", "qdrant.snapshot", "sekrety.tar.zst",
        "materialy.tar.zst", "zrodla.tar.zst", "repozytorium.bundle", "witryna.bundle", "SUMY.sha256",
    } <= nazwy
    # Bazy testowe i pomocnicze są poza kopią.
    assert "nexus_test.dump" not in nazwy and "postgres.dump" not in nazwy
    subprocess.run(["sha256sum", "--quiet", "-c", "SUMY.sha256"], cwd=kopia, check=True)
    lista_zrzutu = _pg(str(PG_BIN / "pg_restore"), "--list", str(kopia / "nexus.dump")).stdout
    assert "TABLE DATA public users" in lista_zrzutu
    # Kopia (wszystkie składniki) tylko dla konta usług.
    assert all((p.stat().st_mode & 0o077) == 0 for p in kopia.iterdir())

    sekrety = _lista(kopia / "sekrety.tar.zst")
    assert any(w.endswith("produkcja/konfiguracja/nexus.env") for w in sekrety)
    assert any(w.endswith("android-keystore/nexus-release.jks") for w in sekrety)
    assert "poswiadczenia/android_nexus-release.jks" in sekrety
    assert any(w.endswith("przedsionek/konfiguracja/nexus.env") for w in sekrety)
    assert any(w.endswith("claude-profil/oauth-tokeny/konto-1") for w in sekrety)
    assert any(w.endswith("dane/poczta.json") for w in sekrety)
    assert any("poczta-zapas/" in w for w in sekrety)
    assert not [w for w in sekrety if ".przed-" in w or "/sessions/" in w or "/session-env/" in w]
    assert any(w.endswith("pliki/1/umowa.pdf") for w in _lista(kopia / "uzytkownicy.tar.zst"))
    assert any(w.endswith("nextcloud/config/config.php") for w in _lista(kopia / "nextcloud.tar.zst"))
    materialy = _lista(kopia / "materialy.tar.zst")
    for katalog in ("design-system", "landing", "logo"):
        assert any(w.startswith(f"marka/{katalog}/") for w in materialy), katalog
    assert "frontend/public/film/intro.mp4" in materialy
    zrodla = _lista(kopia / "zrodla.tar.zst")
    assert "./backend/nieuzbrojone.py" in zrodla
    assert not [w for w in zrodla if w.startswith(("./.git/", "./marka/")) or "node_modules" in w]
    for pakiet in ("repozytorium.bundle", "witryna.bundle"):
        subprocess.run(["git", "bundle", "list-heads", str(kopia / pakiet)], check=True, capture_output=True)
    # Migawka Qdranta pobrana i usunięta z Qdranta — kluczem API.
    assert atrapa.zdarzenia == ["utworz", "pobierz", "usun"]


def test_brak_zrodla_przerywa_kopie_bez_katalogu(uklad: dict[str, Path], qdrant) -> None:
    url, _ = qdrant
    shutil.rmtree(uklad["uzytkownicy"])
    wynik = _kopia(uklad, url)
    assert wynik.returncode != 0
    # Skrypt kieruje oba strumienie do dziennika kopii (tee), więc komunikat jest w stdout.
    assert "brak źródła" in wynik.stdout
    assert _kopie(uklad["kopie"]) == []
    assert not [p for p in uklad["kopie"].iterdir() if p.name.startswith(".w-toku-")]


def test_odrzucony_klucz_qdranta_przerywa_kopie(uklad: dict[str, Path], qdrant) -> None:
    url, atrapa = qdrant
    uklad["klucz"].write_text("zly-klucz\n")
    wynik = _kopia(uklad, url)
    assert wynik.returncode != 0
    assert "Qdrant nie utworzył migawki" in wynik.stdout
    assert _kopie(uklad["kopie"]) == []
    assert atrapa.zdarzenia == []


def test_druga_kopia_dowiazuje_niezmienione_ciezkie_skladniki(uklad: dict[str, Path], qdrant) -> None:
    url, _ = qdrant
    assert _kopia(uklad, url).returncode == 0
    time.sleep(1.1)  # znacznik kopii ma rozdzielczość sekundy
    (uklad["repozytorium"] / "marka/logo/znak.svg").write_text("nowy znak")
    druga = _kopia(uklad, url)
    assert druga.returncode == 0, druga.stdout + druga.stderr

    pierwsza, nowa = _kopie(uklad["kopie"])
    # Historia git bez zmian — ten sam plik w obu kopiach; materiały zmienione — nowe archiwum.
    assert (pierwsza / "repozytorium.bundle").stat().st_ino == (nowa / "repozytorium.bundle").stat().st_ino
    assert (pierwsza / "materialy.tar.zst").stat().st_ino != (nowa / "materialy.tar.zst").stat().st_ino
    subprocess.run(["sha256sum", "--quiet", "-c", "SUMY.sha256"], cwd=nowa, check=True)
