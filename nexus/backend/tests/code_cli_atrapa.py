"""Atrapa polecenia ``danaco-code-cli`` dla testów funkcji, które biorą program Claude z miejsc Code CLI.

Atrapa odpowiada na ``polecenie <projekt>/<miejsce>`` tak jak prawdziwe polecenie dla rodzaju
``krotka-odpowiedz``: program, argumenty programu Claude, zmienne i właściwości jednostki. Dla miejsca
spoza wykazu kończy się kodem 1 z komunikatem jak przy miejscu niezłożonym.
"""

from __future__ import annotations

import json
import stat
import sys
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from nexus.config import Settings

MIEJSCA = {
    "nexus/quick-question": "claude-sonnet-5-5",
    "nexus/translator": "claude-sonnet-5-5",
    "nexus/account-checks": "claude-opus-5-5",
}

JEDNOSTKA = [
    "User=danaco-nexus",
    "ProtectSystem=strict",
    "CapabilityBoundingSet=~CAP_SYS_ADMIN CAP_SYS_MODULE CAP_SYS_PTRACE",
]

ZMIENNE = {
    "DISABLE_AUTOUPDATER": "1",
    "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1",
    "CLAUDE_CODE_PROJECT_DIR_NAME": "nexus-miejsce",
    "CLAUDE_CONFIG_DIR": "<katalog konfiguracji miejsca>",
}

SKRYPT = """#!{interpreter}
import json, sys

dane = json.loads({dane!r})
if len(sys.argv) == 3 and sys.argv[1] == "command" and sys.argv[2] in dane:
    print(json.dumps(dane[sys.argv[2]]))
    sys.exit(0)
miejsce = sys.argv[2] if len(sys.argv) > 2 else ""
komunikat = "danaco-code-cli: {{0}}: brak konfiguracji złożonej (danaco-code-cli render {{0}})\\n"
sys.stderr.write(komunikat.format(miejsce))
sys.exit(1)
"""


def argumenty_krotkiej_odpowiedzi(model: str, instrukcja: str) -> list[str]:
    return [
        "-p",
        "--output-format",
        "json",
        "--no-session-persistence",
        "--disable-slash-commands",
        "--system-prompt-snapshot",
        "off",
        "--permission-prompts",
        "none",
        "--model",
        model,
        "--setting-sources",
        "",
        "--settings",
        "/miejsca/ustawienia.json",
        "--tools",
        "",
        "--permission-mode",
        "dontAsk",
        "--system-prompt-file",
        instrukcja,
        "--strict-mcp-config",
    ]


def zapisz_atrape(
    katalog: Path, program: Path | str | None = None, jednostka: list[str] | None = None
) -> Path:
    """Zapisuje atrapę ``danaco-code-cli`` w ``katalog`` i zwraca jej ścieżkę.

    ``program`` to program Claude wskazany w poleceniach miejsc (domyślnie interpreter testów),
    ``jednostka`` — właściwości systemd miejsc (np. ``RuntimeMaxSec=...``).
    """
    katalog.mkdir(parents=True, exist_ok=True)
    program_claude = str(program or sys.executable)
    dane = {
        miejsce: {
            "miejsce": miejsce,
            "program": program_claude,
            "argumenty": argumenty_krotkiej_odpowiedzi(model, f"/miejsca/{miejsce}/instrukcja.txt"),
            "zmienne": {**ZMIENNE, "DANACO_PROFILE": miejsce},
            "jednostka": [*JEDNOSTKA, *(jednostka or [])],
        }
        for miejsce, model in MIEJSCA.items()
    }
    plik = katalog / "danaco-code-cli-atrapa"
    plik.write_text(SKRYPT.format(interpreter=sys.executable, dane=json.dumps(dane)), encoding="utf-8")
    plik.chmod(plik.stat().st_mode | stat.S_IXUSR)
    return plik


def ustaw_program_claude(settings: Settings, program: Path | str, jednostka: list[str] | None = None) -> None:
    """Przestawia funkcje ``settings`` na atrapę, której miejsca wskazują ``program`` jako program Claude."""
    katalog = Path(settings.data_dir) / "atrapa-code-cli"
    settings.code_cli = str(zapisz_atrape(katalog, program, jednostka))
