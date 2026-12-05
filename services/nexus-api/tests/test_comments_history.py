# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_comments_history.py
# Responsibility:   Implements test_comments_history.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zapadka komentarzy z narracją historii i datami w kodzie klientów."""

from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

from product_root import product_root

KORZEN = product_root()
SKRYPT = KORZEN / "narzedzia" / "check" / "comments-history.py"


def _modul():
    spec = importlib.util.spec_from_file_location("komentarze_historia", SKRYPT)
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def test_wykrywa_narracje_i_daty_tylko_w_komentarzach(tmp_path: Path) -> None:
    modul = _modul()
    (tmp_path / "a.ts").write_text(
        "// Wcześniej stał tu przycisk.\n"
        "const url = 'https://danaco-nexus.pl/28.09.2026';  // adres z datą w napisie to nie komentarz\n"
        "/* Blok:\n * zmienione we wrześniu 2026\n */\n"
        'const napis = "dotąd // nie komentarz";\n'
        "// Format nagłówka: „wrzesień 2026”, np. 20 września 2026.\n",
        encoding="utf-8",
    )
    (tmp_path / "b.kt").write_text("// Od 28.09.2026 inaczej\nval x = 1\n", encoding="utf-8")
    (tmp_path / "c.py").write_text("# Wcześniej — plik spoza kodu klientów\n", encoding="utf-8")
    (tmp_path / "node_modules").mkdir()
    (tmp_path / "node_modules" / "d.js").write_text("// Wcześniej\n", encoding="utf-8")

    trafienia = modul.trafienia([tmp_path])
    wiersze = sorted(pozycja.split(": ", 1)[0].rsplit("/", 1)[-1] for pozycja in trafienia)
    assert wiersze == ["a.ts:1", "a.ts:4", "b.kt:1"]


def test_prog_zapadki_i_zapis(tmp_path: Path) -> None:
    """Więcej trafień niż próg → kod 1; mniej → kod 0 z prośbą o obniżenie; --zapisz-prog zapisuje."""
    kontrola = tmp_path / "tools" / "nexus" / "check"
    kontrola.mkdir(parents=True)
    kopia = kontrola / "comments-history.py"
    kopia.write_text(SKRYPT.read_text(encoding="utf-8"), encoding="utf-8")
    zrodla = tmp_path / "apps" / "nexus-web" / "src"
    zrodla.mkdir(parents=True)
    (zrodla / "a.tsx").write_text("// Do tej pory tak było\n// dotąd też\n", encoding="utf-8")
    prog = kontrola / "comments-history.threshold"

    def uruchom(*argumenty: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(kopia), *argumenty], capture_output=True, text=True, timeout=60, check=False
        )

    prog.write_text("1\n", encoding="utf-8")
    wynik = uruchom("apps/nexus-web/src")
    assert wynik.returncode == 1 and "Przybyło 1" in wynik.stderr
    prog.write_text("3\n", encoding="utf-8")
    wynik = uruchom("apps/nexus-web/src")
    assert wynik.returncode == 0 and "obniż próg" in wynik.stdout
    assert uruchom("--zapisz-prog", "apps/nexus-web/src").returncode == 0
    assert prog.read_text(encoding="utf-8") == "2\n"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
