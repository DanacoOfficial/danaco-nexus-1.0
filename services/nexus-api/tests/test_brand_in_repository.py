# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_brand_in_repository.py
# Responsibility:   Implements test_brand_in_repository.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pakiety marki w gicie: lekkie źródła wymagane przez interfejs, bez renderów i nagrań.

W `marka/` repozytorium leżą tylko pliki, z których `frontend/scripts/assets.py` składa wymagane części
`frontend/public` (kroje, znak, ikony PWA, kod ekranu ładowania i teł), kod ruchu i dokumenty systemu
projektowego. Plik powyżej 1 MB to znak, że do gita trafił render albo nagranie. Media pakietów marki
są dla budowy opcjonalne tylko w trybie `--media-opcjonalne` (świeży klon), a brak źródła wymaganego
przerywa ją zawsze.
"""

from __future__ import annotations

import importlib.util
import re
import shutil
import subprocess
from pathlib import Path
from types import ModuleType

import pytest
from product_root import product_root

KORZEN = product_root()


def _sledzone() -> list[str]:
    polecenie = ["git", "-C", str(KORZEN), "ls-files", "-z", "--", "design/brand/nexus"]
    wynik = subprocess.run(polecenie, capture_output=True, text=True, check=False)
    if wynik.returncode != 0:
        pytest.skip("poza repozytorium git (np. źródła w wersji wydania)")
    return [sciezka for sciezka in wynik.stdout.split("\0") if sciezka]


def _zasoby() -> ModuleType:
    skrypt = KORZEN / "frontend" / "scripts" / "assets.py"
    spec = importlib.util.spec_from_file_location("zasoby_marki", skrypt)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def test_marka_w_gicie_bez_plikow_ponad_1_mb() -> None:
    sledzone = _sledzone()
    assert "design/brand/nexus/landing/loading/loading.js" in sledzone
    ciezkie = [sciezka for sciezka in sledzone if (KORZEN / sciezka).stat().st_size > 1_000_000]
    assert not ciezkie, f"pliki powyżej 1 MB w marka/ (render albo nagranie?): {ciezkie}"
    # Kroje na licencji OFL 1.1: warunek 2 — licencja z notami autorów obok każdej kopii krojów.
    katalogi_krojow = {Path(sciezka).parent for sciezka in sledzone if sciezka.endswith(".woff2")}
    assert katalogi_krojow
    for katalog in katalogi_krojow:
        assert str(katalog / "OFL.txt") in sledzone, f"brak licencji OFL obok krojów w {katalog}"


def test_wymagane_zrodla_zasobow_sa_w_gicie() -> None:
    sledzone = {sciezka.removeprefix("design/brand/nexus/") for sciezka in _sledzone()}
    zasoby = _zasoby()
    wymagane = {zrodlo for zrodlo, _ in zasoby.PLIKI if zasoby.wymagane(zrodlo)}
    kod_i_znak = {"landing/loading/loading.js", "landing/backgrounds/aurora/aurora.js", "logo/svg/symbol.svg"}
    assert kod_i_znak <= wymagane
    assert wymagane <= sledzone, sorted(wymagane - sledzone)
    # Nagrania, plakaty i grafiki teł to media — świeży klon buduje interfejs bez nich.
    for medium in ("landing/backgrounds/grafiki/aurora-mgla@2x.avif", "promocja/film/wideo/nexus-60s-16x9.mp4"):  # noqa: E501
        assert not zasoby.wymagane(medium)


def test_zasoby_bez_mediow_i_bez_zrodel_wymaganych(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Świeży klon: brak mediów liczony bez błędu (--media-opcjonalne); brak kodu ładowania — błąd."""
    zasoby = _zasoby()
    repo = tmp_path / "repo"
    (repo / "apps" / "nexus-web" / "src").mkdir(parents=True)
    # Tokeny i ścieżki programów serwera (ffmpeg dla zajawek) — z repozytorium.
    for katalog in ("packages/nexus-design-tokens", "services/nexus-api"):
        (repo / katalog).parent.mkdir(parents=True, exist_ok=True)
        (repo / katalog).symlink_to(KORZEN / katalog)
    publiczny = repo / "apps" / "nexus-web" / "public"
    monkeypatch.setattr(zasoby, "REPO", repo)
    monkeypatch.setattr(zasoby, "PUBLIC", publiczny)
    monkeypatch.setattr(zasoby, "MEDIA", tmp_path / "bez-mediow")
    marka = tmp_path / "design" / "brand" / "nexus"
    for sciezka in _sledzone():
        (tmp_path / sciezka).parent.mkdir(parents=True, exist_ok=True)
        # Dowiązania (marka/design-tokens → ../design-tokens) kopiujemy jako dowiązania, nie jako katalogi.
        shutil.copy2(KORZEN / sciezka, tmp_path / sciezka, follow_symlinks=False)
    monkeypatch.setattr(zasoby, "MARKA", marka)
    # Spis nagrań jest śledzony przez gita — bez mediów zostaje taki, jak zatwierdzony.
    spis = repo / "apps" / "nexus-web" / "src" / "media" / "catalog-films.ts"
    spis.parent.mkdir(parents=True)
    spis.write_text("// spis zatwierdzony\n", encoding="utf-8")

    assert zasoby.main(["--media-opcjonalne"]) == 0
    assert spis.read_text(encoding="utf-8") == "// spis zatwierdzony\n"
    assert sorted(plik.name for plik in spis.parent.iterdir()) == ["catalog-films.ts"]
    wyjscie = capsys.readouterr().out
    brakujace = re.search(r"braków wymaganych: 0, brakujących mediów: (\d+) \(media opcjonalne\)", wyjscie)
    assert brakujace and int(brakujace.group(1)) > 0, wyjscie
    kod_ladowania = (marka / "landing" / "loading" / "loading.js").read_bytes()
    assert (publiczny / "loading" / "loading.js").read_bytes() == kod_ladowania
    assert (publiczny / "tla" / "aurora" / "aurora.js").is_file()
    # Bez trybu mediów opcjonalnych brak mediów zatrzymuje budowę, jak dotąd.
    assert zasoby.main([]) == 1
    capsys.readouterr()

    # Bez kodu ekranu ładowania w gicie — błąd także w trybie mediów opcjonalnych.
    (marka / "landing" / "loading" / "loading.js").unlink()
    shutil.rmtree(publiczny)
    assert zasoby.main(["--media-opcjonalne"]) == 1
    wynik = capsys.readouterr()
    assert "braków wymaganych: 1" in wynik.out and "brak wymaganych źródeł marki" in wynik.err
    assert "brak źródła: " in wynik.err and "landing/loading/loading.js" in wynik.err

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
