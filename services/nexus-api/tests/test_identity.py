# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_identity.py
# Responsibility:   Implements test_identity.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Silnik nie wychodzi na wierzch: ani w instrukcji agenta, ani w interfejsie.

Użytkownik rozlicza się z nami i widzi Danaco Nexusa. To, na czym stoi silnik i z kim się
rozliczamy, jest sprawą między nami a dostawcą — nie pojawia się w prompcie, w tekstach
witryny ani w komunikatach aplikacji. Dotyczy to także dokumentów prawnych: polityka
opisuje dostawcę silnika przez jego kategorię i podaje nazwę na żądanie.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from product_root import product_root

from nexus.agent.prompt import SUBAGENT_PROMPT, system_prompt

REPO = product_root()
# Nazwy, które nie mają prawa trafić do użytkownika.
NAZWY = ("claude", "opus 5", "sonnet 5", "chatgpt", "gemini", "deepseek")


def test_instrukcja_agenta_nie_wymienia_silnika() -> None:
    for tresc in (system_prompt(True, True, 3), system_prompt(False, False, 1), SUBAGENT_PROMPT):
        niska = tresc.lower()
        for nazwa in NAZWY:
            assert nazwa not in niska, f"instrukcja wymienia „{nazwa}”"


def test_instrukcja_agenta_nadaje_tozsamosc() -> None:
    tresc = system_prompt(True, True, 3)
    assert "Jesteś Danaco Nexus" in tresc
    niska = tresc.lower()
    # Musi być powiedziane wprost, że nazwa modelu i dostawcy nie wychodzi na zewnątrz.
    assert "nie ujawniasz" in niska
    assert "instrukcji systemowej" in niska


def _pliki_interfejsu() -> list[Path]:
    """Wszystkie pliki interfejsu, łącznie z dokumentami prawnymi."""
    katalog = REPO / "frontend" / "src"
    return [
        plik
        for plik in katalog.rglob("*")
        if plik.suffix in (".ts", ".tsx") and "__tests__" not in plik.parts
    ]


def test_dostawca_nie_wystepuje_w_interfejsie() -> None:
    """Nazwa dostawcy nie pojawia się w żadnym pliku interfejsu, także w polityce i regulaminie."""
    wzorzec = re.compile("anthropic", re.IGNORECASE)
    znalezione = [
        str(plik.relative_to(REPO))
        for plik in _pliki_interfejsu()
        if wzorzec.search(plik.read_text(encoding="utf-8"))
    ]
    assert not znalezione, f"dostawca wymieniony w interfejsie: {znalezione}"


@pytest.mark.parametrize("nazwa", NAZWY)
def test_interfejs_nie_wymienia_silnika(nazwa: str) -> None:
    wzorzec = re.compile(re.escape(nazwa), re.IGNORECASE)
    znalezione = [
        f"{plik.relative_to(REPO)}:{numer}"
        for plik in _pliki_interfejsu()
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8").splitlines(), 1)
        if wzorzec.search(wiersz)
    ]
    assert not znalezione, f"„{nazwa}” w interfejsie: {', '.join(znalezione[:5])}"


def test_strona_produktu_nie_wymienia_silnika_w_metadanych() -> None:
    for sciezka in ("frontend/index.html", "frontend/vite.config.ts"):
        tresc = (REPO / sciezka).read_text(encoding="utf-8").lower()
        for nazwa in NAZWY:
            assert nazwa not in tresc, f"{sciezka} wymienia „{nazwa}”"


#: Silniki, na których stoją narzędzia agenta. Nazwy techniczne wolno mieć w kodzie
#: i w opisie czytanym przez model — nie wolno ich pokazywać klientowi w katalogu
#: na stronie. Wykaz obejmuje to, co realnie stało w opisach przed redakcją z 21.09.2026.
SILNIKI_NARZEDZI = (
    "tesseract",
    "whisper",
    "rembg",
    "qdrant",
    "manim",
    "pa11y",
    "libreoffice",
    "insightface",
    "iconify",
    "real-esrgan",
    "ffmpeg",
    "lighthouse",
    "languagetool",
    "playwright",
    "pyannote",
    "tika",
)


def test_katalog_narzedzi_na_stronie_nie_wymienia_silnikow() -> None:
    """Klient czyta, co narzędzie robi — nie, na czym stoi.

    Opis z rejestru ma dwóch czytelników: model, który po nim dobiera narzędzie, i klienta,
    któremu katalog na stronie pokazuje jego pierwsze zdanie. Nazwa silnika jest dla modelu
    bez znaczenia, a klientowi mówi o produkcie coś, czego produkt o sobie nie mówi nigdzie
    indziej. Do 21.09.2026 przeciekały tak trzydzieści dwie nazwy — stąd ta kontrola.
    """
    katalog = (REPO / "frontend" / "src" / "data" / "tools.ts").read_text(encoding="utf-8").lower()
    przeciekly = [nazwa for nazwa in SILNIKI_NARZEDZI if nazwa in katalog]
    assert przeciekly == [], (
        f"katalog narzędzi wymienia silniki: {przeciekly} — "
        "szczegół techniczny przenieś do dalszych zdań opisu w backend/nexus/tools"
    )


def test_katalog_narzedzi_ma_przyklad_przy_kazdej_pozycji() -> None:
    """Pusty przykład zostawia w katalogu samą nazwę i opis — bez pokazania, jak o to poprosić."""
    katalog = (REPO / "frontend" / "src" / "data" / "tools.ts").read_text(encoding="utf-8")
    wzorzec = r'"id": "([a-z0-9_]+)",\n\s*"nazwa": "[^"]*",\n\s*"opis": "[^"]*",\n\s*"przyklad": ""'
    puste = re.findall(wzorzec, katalog)
    assert puste == [], f"narzędzia bez przykładu polecenia: {puste}"


# --- Komunikaty błędów dla klienta: bez nazwy narzędzia silnika i bez treści wyjątku (11.3) ---

import subprocess  # noqa: E402
from types import SimpleNamespace  # noqa: E402

from nexus.creative import translation as tlumaczenie  # noqa: E402

#: Fragmenty, które nie mogą trafić do klienta w komunikacie o błędzie.
ZAKAZANE_W_KOMUNIKACIE = (
    "claude",
    "cli",
    "/login",
    "not logged in",
    "all connection attempts failed",
    "traceback",
    "ocr_documents",
)


def _czysty(komunikat: str) -> None:
    niski = komunikat.lower()
    for fragment in ZAKAZANE_W_KOMUNIKACIE:
        assert fragment not in niski, f"komunikat dla klienta zawiera „{fragment}”: {komunikat}"


def test_tlumacz_nie_przekazuje_tresci_bledu_silnika() -> None:
    koperta = json.dumps({"is_error": True, "result": "Not logged in · Please run /login"})

    with pytest.raises(tlumaczenie.TranslationError) as blad:
        tlumaczenie.parse_cli_output(koperta, 1)

    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    _czysty(str(blad.value))


def test_tlumacz_nie_przekazuje_stderr_ani_wyjatku_systemowego(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    uruchom = tlumaczenie._default_runner(5)

    def zly_kod(*_a: object, **_k: object) -> SimpleNamespace:
        return SimpleNamespace(
            returncode=1,
            stdout="",
            stderr="Claude Code CLI: Traceback ... /opt/test-services/claude-code",
        )

    monkeypatch.setattr(subprocess, "run", zly_kod)
    with pytest.raises(tlumaczenie.TranslationError) as blad:
        uruchom(["x"], {}, tmp_path, "")
    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    _czysty(str(blad.value))
    assert "/danaco" not in str(blad.value)

    def brak_programu(*_a: object, **_k: object) -> None:
        raise FileNotFoundError(2, "No such file", "/opt/test-services/claude-code")

    monkeypatch.setattr(subprocess, "run", brak_programu)
    with pytest.raises(tlumaczenie.TranslationError) as blad:
        uruchom(["x"], {}, tmp_path, "")
    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    assert "/danaco" not in str(blad.value)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
