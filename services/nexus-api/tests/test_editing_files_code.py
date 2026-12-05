# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_editing_files_code.py
# Responsibility:   Implements test_editing_files_code.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zapis pliku z okna (nadpisanie) – część serwera Kodu.

PUT /api/kod/projekty/{name}/plik nadpisuje plik pod kontrolą ``If-Match`` (skrót z odczytu):
zmiana w tle daje 412 z wersją serwera, trwający przebieg agenta – 409, a ścieżki spoza projektu
i katalog ``.git`` są zamknięte.
"""

from __future__ import annotations

import asyncio
import hashlib
import uuid
from pathlib import Path

from fastapi.testclient import TestClient
from session_help import zaloguj as zaloguj_przestrzen
from session_help import zaloguj_administratora
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.config import Settings
from nexus.db import Conversation, Database, Run

PROJEKT = "edycja"


def sha(tresc: str | bytes) -> str:
    return hashlib.sha256(tresc.encode() if isinstance(tresc, str) else tresc).hexdigest()


def zaloguj(klient: TestClient) -> None:
    zaloguj_administratora(klient)


def drugi_klient(klient: TestClient) -> TestClient:
    """Drugi klient tej samej aplikacji z własnymi ciasteczkami (inne konto).

    Dzieli z pierwszym portal i pętlę zdarzeń: bez tego każde żądanie startuje nową pętlę, a połączenia
    asyncpg puli PostgreSQL, związane z pętlą pierwszego klienta, przestają działać.
    """
    drugi = TestClient(klient.app)
    drugi.portal = klient.portal
    return drugi


def z_projektem(klient: TestClient, ustawienia: Settings, nazwa: str = PROJEKT) -> Path:  # noqa: F811
    przygotuj_baze(ustawienia)
    zaloguj_administratora(klient)
    assert klient.post("/api/kod/projekty", json={"name": nazwa}, headers=HEADERS).status_code == 201
    return ustawienia.kod_dir / nazwa


def zapisz(klient: TestClient, sciezka: str, tresc: str, if_match: str | None = None, nazwa: str = PROJEKT):  # noqa: ANN201
    naglowki = dict(HEADERS)
    if if_match is not None:
        naglowki["If-Match"] = if_match
    return klient.put(
        f"/api/kod/projekty/{nazwa}/plik",
        params={"sciezka": sciezka},
        json={"tresc": tresc},
        headers=naglowki,
    )


def dodaj_przebieg(ustawienia: Settings, projekt: str, tytul: str = "Sesja A", drzewo: str = "") -> uuid.UUID:  # noqa: F811
    """Rozmowa Kodu z trwającym przebiegiem – tak, jak widzi ją baza w trakcie pracy agenta."""
    from nexus.db import ADMIN_OWNER

    async def run() -> uuid.UUID:
        baza = Database(ustawienia.database_url)
        meta: dict[str, object] = {"mode": "code", "workspace": projekt}
        if drzewo:
            meta["drzewo"] = drzewo
        rozmowa = Conversation(id=uuid.uuid4(), owner_id=ADMIN_OWNER, title=tytul, meta=meta)
        async with baza.session() as sesja:
            sesja.add(rozmowa)
            await sesja.flush()
            sesja.add(Run(conversation_id=rozmowa.id, status="running"))
        await baza.close()
        return rozmowa.id

    return asyncio.run(run())


def test_odczyt_zwraca_sha256_calego_pliku(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_bytes(b"witaj\n")
    dane = client.get(f"/api/kod/projekty/{PROJEKT}/plik", params={"sciezka": "a.txt"}).json()
    assert dane["sha256"] == sha("witaj\n")


def test_zapis_z_aktualnym_if_match(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("stare\n", encoding="utf-8")
    wynik = zapisz(client, "a.txt", "nowe – zażółć\n", if_match=f'"{sha("stare" + chr(10))}"')
    assert wynik.status_code == 200, wynik.text
    assert wynik.json() == {"sha256": sha("nowe – zażółć\n"), "rozmiar": len("nowe – zażółć\n".encode())}
    assert (katalog / "a.txt").read_text(encoding="utf-8") == "nowe – zażółć\n"
    assert not [p for p in katalog.iterdir() if p.name.startswith(".nexus-zapis-")], "został plik tymczasowy"
    # kolejny zapis z nowym skrótem przechodzi
    assert zapisz(client, "a.txt", "trzecie", if_match=wynik.json()["sha256"]).status_code == 200


def test_zapis_zachowuje_prawa_pliku(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    skrypt = katalog / "run.sh"
    skrypt.write_text("echo 1\n", encoding="utf-8")
    skrypt.chmod(0o755)
    assert zapisz(client, "run.sh", "echo 2\n", if_match=sha("echo 1\n")).status_code == 200
    assert skrypt.stat().st_mode & 0o777 == 0o755


def test_nowy_plik_bez_if_match_i_w_nowym_katalogu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    assert zapisz(client, "nowy/glebiej/plik.md", "# tytuł\n").status_code == 200
    assert (katalog / "nowy/glebiej/plik.md").read_text(encoding="utf-8") == "# tytuł\n"
    # ten sam zapis bez If-Match do istniejącego pliku to konflikt, nie nadpisanie
    ponowny = zapisz(client, "nowy/glebiej/plik.md", "inny")
    assert ponowny.status_code == 412
    assert (katalog / "nowy/glebiej/plik.md").read_text(encoding="utf-8") == "# tytuł\n"


def test_zmiana_w_tle_daje_412_z_wersja_serwera(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("wersja 1", encoding="utf-8")
    odczytany = sha("wersja 1")
    (katalog / "a.txt").write_text("wersja 2 z tła", encoding="utf-8")
    wynik = zapisz(client, "a.txt", "moje zmiany", if_match=odczytany)
    assert wynik.status_code == 412, wynik.text
    assert wynik.json() == {"wersja_serwera": "wersja 2 z tła", "sha256": sha("wersja 2 z tła")}
    assert (katalog / "a.txt").read_text(encoding="utf-8") == "wersja 2 z tła"


def test_plik_usuniety_w_tle_daje_412(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    wynik = zapisz(client, "nie-ma.txt", "x", if_match=sha("cokolwiek"))
    assert wynik.status_code == 412
    assert wynik.json() == {"wersja_serwera": "", "sha256": ""}


def test_trwajacy_przebieg_agenta_daje_409(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("x", encoding="utf-8")
    dodaj_przebieg(settings, PROJEKT, "Sesja główna")
    wynik = zapisz(client, "a.txt", "y", if_match=sha("x"))
    assert wynik.status_code == 409, wynik.text
    assert "W projekcie pracuje sesja" in wynik.json()["detail"]
    assert (katalog / "a.txt").read_text(encoding="utf-8") == "x"


def test_zapis_w_git_jest_zabroniony(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    for sciezka in (".git/config", ".git/hooks/pre-commit", "sub/.git/config", ".GIT/HEAD"):
        wynik = zapisz(client, sciezka, "[core]\n")
        assert wynik.status_code == 403, f"{sciezka}: {wynik.status_code}"
    assert not (katalog / ".git/hooks/pre-commit").exists()


def test_limit_5_mb(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    granica = "a" * (5 * 1024 * 1024)
    assert zapisz(client, "granica.txt", granica).status_code == 200
    za_duzy = zapisz(client, "duzy.txt", granica + "b")
    assert za_duzy.status_code == 413
    assert not (katalog / "duzy.txt").exists()


def test_sciezka_poza_projektem_jest_odrzucona(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    for sciezka in ("../wyjscie.txt", "/etc/nexus-proba", "a/../../b"):
        wynik = zapisz(client, sciezka, "x")
        assert wynik.status_code == 400, f"{sciezka}: {wynik.status_code}"
    (katalog.parent / "cel.txt").write_text("cudzy", encoding="utf-8")
    (katalog / "dowiazanie").symlink_to(katalog.parent / "cel.txt")
    assert zapisz(client, "dowiazanie", "x", if_match=sha("cudzy")).status_code == 400
    assert (katalog.parent / "cel.txt").read_text(encoding="utf-8") == "cudzy"


def test_zapis_do_katalogu_i_pliku_binarnego_odrzucany(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "katalog").mkdir()
    assert zapisz(client, "katalog", "x").status_code == 400
    (katalog / "obraz.bin").write_bytes(b"\x00\x01\x02")
    assert zapisz(client, "obraz.bin", "x", if_match=sha(b"\x00\x01\x02")).status_code == 415


def test_cudzy_projekt_jest_jak_nieistniejacy(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("x", encoding="utf-8")
    obcy = drugi_klient(client)
    zaloguj_przestrzen(obcy, uuid.uuid4())
    wynik = zapisz(obcy, "a.txt", "podmiana", if_match=sha("x"))
    assert wynik.status_code == 404
    assert (katalog / "a.txt").read_text(encoding="utf-8") == "x"


def test_zapis_wymaga_logowania(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    assert zapisz(client, "a.txt", "x").status_code == 401


def test_czlon_podmieniony_na_dowiazanie_po_sprawdzeniu_nie_wychodzi_poza_projekt(tmp_path: Path) -> None:
    """Terminal konta podmienia katalog projektu na dowiązanie już po ``safe_path``.

    Odczyt, zapis, utworzenie i usunięcie przez sprawdzoną wcześniej ścieżkę kończą się błędem,
    a plik poza projektem zostaje nietknięty.
    """
    import pytest
    from fastapi import HTTPException

    from nexus.api.modules import code as kod

    projekt = tmp_path / "projekt"
    obcy = tmp_path / "obcy"
    (projekt / "src").mkdir(parents=True)
    obcy.mkdir()
    (obcy / "tajne.txt").write_text("sekret", encoding="utf-8")
    sprawdzona = projekt.resolve() / "src" / "tajne.txt"
    (projekt / "src").rmdir()
    (projekt / "src").symlink_to(obcy)

    with pytest.raises(OSError):
        kod._otworz_plik(projekt, sprawdzona)
    with pytest.raises(HTTPException) as zapis:
        kod._porownaj_i_zapisz(projekt, sprawdzona, b"nadpisane", sha("sekret"))
    assert zapis.value.status_code == 400
    with pytest.raises(OSError):
        kod._otworz_katalog(projekt, ["src"], utworz=True)
    assert (obcy / "tajne.txt").read_text(encoding="utf-8") == "sekret"
    assert sorted(p.name for p in obcy.iterdir()) == ["tajne.txt"]


def test_zapis_i_odczyt_przez_deskryptor_w_projekcie(tmp_path: Path) -> None:
    """Zwykła ścieżka projektu: zapis zakłada katalogi, odczyt zwraca deskryptor zwykłego pliku."""
    import os

    from nexus.api.modules import code as kod

    projekt = tmp_path / "projekt"
    projekt.mkdir()
    cel = projekt.resolve() / "a" / "b" / "plik.txt"
    assert kod._porownaj_i_zapisz(projekt, cel, b"tresc", None) == ("ok", None)
    fd = kod._otworz_plik(projekt, cel)
    try:
        assert os.read(fd, 100) == b"tresc"
    finally:
        os.close(fd)
    assert kod._porownaj_i_zapisz(projekt, cel, b"nowa", sha("tresc")) == ("ok", None)
    assert cel.read_bytes() == b"nowa"
    assert [p.name for p in cel.parent.iterdir()] == ["plik.txt"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
