# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/environment/check_environment_values.py
# Responsibility:   Implements check_environment_values.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola wartości zależnych od środowiska w kodzie (ścieżki, hosty, adresy, porty, bazy).

Kod nie zawiera wartości zależnych od środowiska: ścieżki, nazwy hostów, adresy, porty i adresy baz
pochodzą z konfiguracji (zmienne środowiskowe opisane w ``.env.example``). Kontrola ma dwa poziomy:

* ścieżki serwera (``/danaco-*``, ``/home/danaco``, ``/etc/danaco``, ``/srv/`` …): zero trafień, bez wyjątków;
* adresy z portem (``127.0.0.1:8930``), adresy baz (``postgresql://``) i domeny własne (``danaco-nexus.pl``):
  liczba trafień w pliku nie może przekroczyć wiersza z ``baseline.tsv``; nowy plik z trafieniem albo
  wzrost liczby oznacza błąd, a spadek wymaga obniżenia wiersza (zapadka).

Użycie: ``python3 -I tests/environment/check_environment_values.py [--write-baseline]``.
Kod wyjścia: 0 — zgodne, 1 — naruszenia.
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BASELINE = Path(__file__).with_name("baseline.tsv")
EXTENSIONS = (
    ".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".sh", ".kt", ".java", ".rs", ".html", ".json", ".yaml", ".yml", ".toml",
)
#: Katalogi poza kontrolą: dokumentacja, makiety, testy, kontrakty, narzędzie standardu, przykłady środowiska.
EXCLUDED_TOP = ("docs/", "design/", "tests/", "contracts/", "tools/standard/", ".github/", "environments/")
EXCLUDED_PARTS = (
    "/tests/",
    "/test/",
    "/__tests__/",
    "/e2e/",
    ".test.",
    ".spec.",
    "/fixtures/",
    "/test-support/",
    "/node_modules/",
    ".stories.",
    "/migrations/",
    "/mail_templates/",
    "/gen/schemas/",
)
#: Karta wydania jest adapterem dla ``danaco-release``: jedyny plik z nazwami jednostek i adresami kontroli.
EXCLUDED_FILES = ("deploy/release.conf",)
COMMENT_PREFIXES = ("#", "//", "*", "/*", "<!--")
LEVEL_ZERO = re.compile(
    r"(?<![\w.-])/(?:danaco-(?:nexus|users|services|programs|cache|config|projects|trash|vm)(?![\w.]*\.pl)"
    r"|home/danaco|etc/danaco|srv/|opt/danaco|var/lib/danaco|run/danaco)"
)
LEVEL_RATCHET = {
    "port": re.compile(r"(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d{2,5}"),
    "database": re.compile(r"postgres(?:ql)?(?:\+\w+)?://"),
    "domain": re.compile(r"(?<![\w-])(?:[\w-]+\.)?(?:danaco-nexus\.pl|nexus\.mail\.pl)|(?<![\w.@-])danaco-group\.pl"),
}


def tracked_files() -> list[str]:
    out = subprocess.run(["git", "-C", str(REPO), "ls-files", "-z"], capture_output=True, text=True, check=True)
    return [name for name in out.stdout.split("\0") if name]


def in_scope(name: str) -> bool:
    if not name.endswith(EXTENSIONS) or name in EXCLUDED_FILES or name.startswith(EXCLUDED_TOP):
        return False
    if any(part in "/" + name for part in EXCLUDED_PARTS):
        return False
    return "lock" not in Path(name).name and not name.endswith("package.json")


def scan(files: list[str] | None = None) -> tuple[list[str], Counter[tuple[str, str]]]:
    """Zwraca trafienia poziomu zerowego („plik:wiersz: treść”) i liczniki zapadki (plik, kategoria)."""
    zero: list[str] = []
    counts: Counter[tuple[str, str]] = Counter()
    for name in files if files is not None else tracked_files():
        if not in_scope(name):
            continue
        try:
            lines = (REPO / name).read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError):
            continue
        for number, line in enumerate(lines, 1):
            if line.strip().startswith(COMMENT_PREFIXES):
                continue
            if LEVEL_ZERO.search(line):
                zero.append(f"{name}:{number}: {line.strip()[:120]}")
            for category, pattern in LEVEL_RATCHET.items():
                if pattern.search(line):
                    counts[(name, category)] += 1
    return zero, counts


def read_baseline() -> dict[tuple[str, str], tuple[int, str]]:
    rows: dict[tuple[str, str], tuple[int, str]] = {}
    if BASELINE.is_file():
        for line in BASELINE.read_text(encoding="utf-8").splitlines():
            if line.startswith("#") or not line.strip():
                continue
            name, category, count, reason = line.split("\t", 3)
            rows[(name, category)] = (int(count), reason)
    return rows


def violations() -> list[str]:
    zero, counts = scan()
    result = [f"ścieżka serwera: {item}" for item in zero]
    baseline = read_baseline()
    for key, count in sorted(counts.items()):
        allowed = baseline.get(key, (0, ""))[0]
        if count > allowed:
            result.append(f"{key[0]} [{key[1]}]: {count} trafień, dopuszczalne {allowed} (wartość przenieś do konfiguracji)")
    for key, (allowed, reason) in sorted(baseline.items()):
        if not reason.strip():
            result.append(f"baseline.tsv: {key[0]} [{key[1]}] bez uzasadnienia")
        elif counts.get(key, 0) < allowed:
            result.append(f"{key[0]} [{key[1]}]: {counts.get(key, 0)} trafień, w baseline.tsv {allowed} (obniż wiersz)")
    return result


REASONS = {
    "port": "dług zamrożony: adres lokalny z portem do przeniesienia do konfiguracji (zmienna w .env.example)",
    "database": "dług zamrożony: adres bazy domyślny w module konfiguracji; docelowo wyłącznie ze zmiennej środowiskowej",
    "domain": "dług zamrożony: domena publiczna produktu w kodzie; docelowo adres publiczny ze zmiennej środowiskowej",
}


def write_baseline() -> None:
    _zero, counts = scan()
    old = read_baseline()
    header = (
        "# Zapadka wartości zależnych od środowiska: plik, kategoria, liczba trafień, uzasadnienie.\n"
        "# Liczba może tylko maleć; nowy wiersz oznacza nową wartość w kodzie, której tu być nie powinno.\n"
    )
    rows = [
        f"{name}\t{category}\t{count}\t{old.get((name, category), (0, REASONS[category]))[1] or REASONS[category]}"
        for (name, category), count in sorted(counts.items())
    ]
    BASELINE.write_text(header + "\n".join(rows) + "\n", encoding="utf-8")
    print(f"zapisano {len(rows)} wierszy w {BASELINE.relative_to(REPO)}")


def main(argv: list[str]) -> int:
    if "--write-baseline" in argv:
        write_baseline()
        return 0
    problems = violations()
    for problem in problems:
        print(problem, file=sys.stderr)
    print(f"wartości zależne od środowiska: {len(problems)} naruszeń")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
