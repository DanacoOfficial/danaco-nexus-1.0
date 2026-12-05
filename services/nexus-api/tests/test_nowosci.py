# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_nowosci.py
# Responsibility:   Implements test_nowosci.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""„Co nowego”: wykaz zmian wydania czytany z dziennika zmian.

Produkt zmienia się po kilkanaście razy dziennie, a użytkownik nie miał gdzie tego
zobaczyć. Testy pilnują, żeby okno dostawało zdania, a nie składnię Markdowna, i żeby
brał się z najnowszej sekcji — nie z całej historii.
"""

from __future__ import annotations

from product_root import product_root

from nexus.api.modules.nowosci import czytaj_nowosci

DZIENNIK = """# Dziennik zmian

## [Nieopublikowane]

### Dodano

- **Montaż filmu ze zdjęć (`video_compose`).** Nexus umiał dotąd wyłącznie przerabiać
  gotowe nagranie — nie umiał go *złożyć*.
- **Spot dźwiękowy.** Kwestie lektora i podkład z biblioteki.

### Zmieniono

- **Ustawienia przestały być trzema kafelkami.** Teraz jest [profil](README.md) i reszta.

## [0.9.0] - 2026-09-01

### Dodano

- **Stara pozycja.** Nie powinna się pokazać.
"""


def test_bierze_tylko_najnowsza_sekcje() -> None:
    dane = czytaj_nowosci(DZIENNIK)

    assert dane["wersja"] == "Nieopublikowane"
    assert dane["wszystkich"] == 3
    assert all("Stara pozycja" not in p["tytul"] for p in dane["pozycje"])


def test_pozycje_maja_tytul_tresc_i_rodzaj() -> None:
    pozycje = czytaj_nowosci(DZIENNIK)["pozycje"]

    assert pozycje[0]["tytul"] == "Montaż filmu ze zdjęć (video_compose)"
    assert pozycje[0]["rodzaj"] == "Dodano"
    assert pozycje[2]["rodzaj"] == "Zmieniono"
    # Ciąg dalszy z wciętego wiersza dokleja się do treści.
    assert "nie umiał go" in pozycje[0]["tresc"]


def test_skladnia_markdowna_nie_wychodzi_do_okna() -> None:
    pozycje = czytaj_nowosci(DZIENNIK)["pozycje"]

    caly = " ".join(f"{p['tytul']} {p['tresc']}" for p in pozycje)
    assert "`" not in caly
    assert "**" not in caly
    assert "](" not in caly, "odsyłacz ma zostawić sam tekst"
    assert "profil" in pozycje[2]["tresc"]


def test_limit_obcina_wykaz() -> None:
    dane = czytaj_nowosci(DZIENNIK, limit=1)

    assert len(dane["pozycje"]) == 1
    assert dane["wszystkich"] == 3, "liczba wszystkich zostaje, żeby dało się powiedzieć „i więcej”"


def test_pusty_dziennik_nie_wywraca_odczytu() -> None:
    assert czytaj_nowosci("")["pozycje"] == []
    assert czytaj_nowosci("# Dziennik zmian\n\nbez sekcji\n")["pozycje"] == []


def test_tytul_bez_dwukropka_a_tresc_skrocona() -> None:
    """Wpisy w dzienniku pisze się dla kogoś, kto wchodzi w kod — w oknie ma zostać zdanie."""
    dziennik = (
        "# Dziennik zmian\n\n## [Nieopublikowane]\n\n### Dodano\n\n"
        "- **Zestaw po rozbudowie:** motywy 10 → 50, każdy z opisem i sprawdzonym kontrastem.\n"
        "  Weryfikator liczył wszystko od nowa i budował witryny: dwadzieścia budów na nowych\n"
        "  motywach, dwie regresyjne na starych, a do tego dwanaście presetów branżowych, które\n"
        "  wszystkie budują się bez błędu, więc urośnięcie biblioteki niczego nie zepsuło.\n"
    )

    pozycja = czytaj_nowosci(dziennik)["pozycje"][0]

    assert pozycja["tytul"] == "Zestaw po rozbudowie"
    assert len(pozycja["tresc"]) <= 224
    assert pozycja["tresc"].endswith((".", "…"))


def test_wyroznienie_przez_zlamanie_wiersza_nie_zostawia_gwiazdek() -> None:
    """Para gwiazdek potrafi rozjechać się na dwa wiersze dziennika."""
    dziennik = (
        "# Dziennik zmian\n\n## [Nieopublikowane]\n\n### Zmieniono\n\n"
        "- **Coś.** Przejścia to 26 wbudowanych **oraz 21\n  własnych** z biblioteki serwera.\n"
    )

    tresc = czytaj_nowosci(dziennik)["pozycje"][0]["tresc"]

    assert "*" not in tresc
    assert "oraz 21 własnych" in tresc


def test_pochylenie_tez_znika() -> None:
    dziennik = (
        "# Dziennik zmian\n\n## [Nieopublikowane]\n\n### Dodano\n\n"
        "- **Montaż.** Nexus umiał przerabiać nagranie — nie umiał go *złożyć*.\n"
    )

    tresc = czytaj_nowosci(dziennik)["pozycje"][0]["tresc"]

    assert "*" not in tresc
    assert "złożyć" in tresc


# --- Plik dla klienta (NOWOSCI.md), nie dziennik zmian zespołu -------------------------------

from pathlib import Path  # noqa: E402
from types import SimpleNamespace  # noqa: E402

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from nexus.api.auth import require_session  # noqa: E402
from nexus.api.modules import nowosci as modul  # noqa: E402

NOWOSCI = """# Co nowego

## [Bieżące wydanie]

### Zmieniono

- **Ustawienia przewijają się do końca.** Cała treść modułu jest osiągalna także na telefonie.
- **Podgląd plików PDF i TXT w rozmowie działa.** Widać treść pliku.
"""

ZLY_DZIENNIK = """# Dziennik zmian

## [Nieopublikowane]

### Serwer

- **Certyfikat poczty:** kopia z katalogu wystawcy w
  /opt/test-services (`deploy/poczta/PROBA.md`).
"""


def _wydanie(tmp_path: Path, *, nowosci: str | None, dziennik: str | None = None) -> TestClient:
    """Wydanie: <wydanie>/apps/nexus-web/dist i <wydanie>/services/nexus-api/content/release-notes.md."""
    korzen = tmp_path / "wydanie"
    (korzen / "apps" / "nexus-web" / "dist").mkdir(parents=True)
    if nowosci is not None:
        tresci = korzen / "services" / "nexus-api" / "content"
        tresci.mkdir(parents=True)
        (tresci / "release-notes.md").write_text(nowosci, encoding="utf-8")
    if dziennik is not None:
        (korzen / "CHANGELOG.md").write_text(dziennik, encoding="utf-8")
    aplikacja = FastAPI()
    aplikacja.include_router(modul.router)
    aplikacja.dependency_overrides[require_session] = lambda: None
    aplikacja.state.settings = SimpleNamespace(static_dir=korzen / "apps" / "nexus-web" / "dist")
    return TestClient(aplikacja)


def test_endpoint_zwraca_wylacznie_wpisy_z_pliku_dla_klienta(tmp_path: Path) -> None:
    klient = _wydanie(tmp_path, nowosci=NOWOSCI, dziennik=ZLY_DZIENNIK)

    dane = klient.get("/api/news").json()

    assert [p["tytul"] for p in dane["pozycje"]] == [
        "Ustawienia przewijają się do końca",
        "Podgląd plików PDF i TXT w rozmowie działa",
    ]
    assert dane["wszystkich"] == 2


def test_changelog_jest_ignorowany(tmp_path: Path) -> None:
    """Sam dziennik zmian, bez pliku dla klienta, daje pusty wykaz."""
    klient = _wydanie(tmp_path, nowosci=None, dziennik=ZLY_DZIENNIK)

    dane = klient.get("/api/news").json()

    assert dane["pozycje"] == []
    assert "Certyfikat" not in str(dane)


def test_pusty_plik_daje_pusta_liste(tmp_path: Path) -> None:
    klient = _wydanie(tmp_path, nowosci="", dziennik=ZLY_DZIENNIK)

    dane = klient.get("/api/news").json()

    assert dane["pozycje"] == []
    assert dane["wszystkich"] == 0


def test_odpowiedz_nie_ma_sciezek_serwerow_ani_numerow_zadan(tmp_path: Path) -> None:
    """Nawet gdy redaktor wklei wpis z wnętrza produktu, nie wychodzi on do klienta."""
    wpis = (
        NOWOSCI
        + "- **Poprawka w frontend/src/api.ts.** Zmiana w pliku.\n"
        + "- **Serwer danaco-nexus.** Kopia na other-server.\n"
        + "- **Certyfikat (Z77).** Numer zadania w tytule.\n"
        + "- **Wpis z karty 4.5.** Odwołanie do planu.\n"
    )
    klient = _wydanie(tmp_path, nowosci=wpis)

    tekst = str(klient.get("/api/news").json())

    for zakazane in ("frontend/", "danaco-nexus", "other-server", "Z77", "4.5", "/danaco", ".ts"):
        assert zakazane not in tekst, zakazane
    assert "Ustawienia przewijają się do końca" in tekst


def test_plik_nowosci_z_repozytorium_jest_czysty_dla_klienta() -> None:
    """Pierwszy wpis (szkic zmian etapu 0) przechodzi filtr w całości."""
    korzen = product_root()
    tresc = (korzen / "services" / "nexus-api" / "content" / "release-notes.md").read_text(encoding="utf-8")

    dane = czytaj_nowosci(tresc)

    assert dane["pozycje"], "pierwszy wpis nie może być odfiltrowany"
    assert not modul.SLADY_WEWNETRZNE.search(" ".join(f"{p['tytul']} {p['tresc']}" for p in dane["pozycje"]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
