#!/usr/bin/env python3
"""Lista kontrolna wtyczki claude-code-konfiguracja na prawdziwym poleceniu i środowisku runnera.

Dla profili czat i kod składa polecenie ``build_command`` i środowisko ``cli_environment`` tak jak
przebieg Nexusa (z plikami ``nexus-<profil>.settings.json`` z tego katalogu) i ocenia je skryptem
``lista_kontrolna.py --profil usluga``. Raport: ``kontrola/<profil>.md`` (+ ``.flagi.txt``,
``.zmienne.txt``). Token konta nie trafia do plików (środowisko bez sekretów).
"""

from __future__ import annotations

import argparse
import json
import os
import shlex
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path

TU = Path(__file__).resolve().parent
sys.path.insert(0, str(TU.parents[1] / "backend"))

from nexus.agent.runner import (  # noqa: E402
    PRZEDROSTKI_CLI,
    RunOptions,
    build_command,
    cli_environment,
)
from nexus.config import Settings  # noqa: E402

#: Punkty listy, które Nexus spełnia innym mechanizmem niż ten, którego szuka skrypt wtyczki.
#: Każdy ma kontrolę maszynową (funkcja niżej) — bez niej punkt zostaje BRAK.
ROWNOWAZNIKI = {
    "R04": "lista poleceń „/” w runnerze (agent/polecenia.py): /config, /model, /effort… nie trafiają "
    "do CLI; --disable-slash-commands odrzucone decyzją właściciela 2026-10-02 (wyłącza też skille)",
    "S01": "sieć procesu CLI i poleceń wyłącznie przez pośrednika Nexusa (piaskownica bez sieci hosta, "
    "agent/posrednik_sieci.py); piaskownica CLI nie startuje w piaskownicy Nexusa (próba P1)",
    "S04": "token konta trafia do CLI deskryptorem opróżnianym przy starcie (token_potokiem), zmiennej "
    "w środowisku nie ma; SCRUB odrzucony (próba P2: tryb default, zaślepki w projekcie)",
}


def sprawdz_rownowaznik(ident: str) -> bool:
    from nexus.agent import polecenia, runner

    if ident == "R04":
        zrodlo = Path(runner.__file__).read_text(encoding="utf-8")
        zablokowane = all(
            polecenia.rozpoznaj(t).do_cli is None
            for t in (
                "/config model=haiku",
                "/model haiku",
                "/effort max",
                "/mcp disable nexus",
                "/heapdump",
                "/nieznane",
            )
        )
        return zablokowane and "polecenia.rozpoznaj(" in zrodlo
    if ident == "S01":
        return Settings().piaskownica_siec == "posrednik" and not runner.siec_hosta(Settings())
    if ident == "S04":
        srodowisko, potok = runner.token_potokiem({"CLAUDE_CODE_OAUTH_TOKEN": "atrapa-nie-sekret"})
        try:
            return "CLAUDE_CODE_OAUTH_TOKEN" not in srodowisko and potok is not None
        finally:
            if potok is not None:
                os.close(potok)
    return False


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wtyczka", type=Path, required=True)
    a = parser.parse_args()
    skrypt = a.wtyczka / "skills" / "bezpieczenstwo-wdrozenia" / "scripts" / "lista_kontrolna.py"
    wyjscie = TU / "kontrola"
    wyjscie.mkdir(exist_ok=True)
    kod_wyjscia = 0
    with tempfile.TemporaryDirectory() as katalog:
        tmp = Path(katalog)
        settings = Settings(
            data_dir=tmp / "dane",
            claude_profile_dir=tmp / "profil",
            claude_bin="claude",
            claude_konfiguracja_dir=TU,
        )
        projekt = tmp / "projekt"
        projekt.mkdir()
        for profil, opcje in (
            ("czat", RunOptions()),
            ("kod", RunOptions(mode="code", workspace=projekt)),
        ):
            run_dir = tmp / f"run-{profil}"
            run_dir.mkdir()
            polecenie = build_command(settings, run_dir / "mcp.json", str(uuid.uuid4()), False, options=opcje)
            env = cli_environment(settings, run_dir, code=profil == "kod", wlasciciel=uuid.uuid4())
            zmienne = {
                k: v
                for k, v in env.items()
                if k.startswith(PRZEDROSTKI_CLI) and k not in ("CLAUDE_CODE_OAUTH_TOKEN",)
            }
            flagi = wyjscie / f"{profil}.flagi.txt"
            # Katalog tymczasowy próby zastąpiony znacznikiem — raport nie zmienia się między biegami.
            tekst_flag = shlex.join(polecenie[1:]).replace(str(tmp), "<przebieg>")
            flagi.write_text(tekst_flag + "\n", encoding="utf-8")
            plik_zmiennych = wyjscie / f"{profil}.zmienne.txt"
            plik_zmiennych.write_text(
                "".join(f"{k}={v}\n" for k, v in sorted(zmienne.items())).replace(str(tmp), "<przebieg>"),
                encoding="utf-8",
            )
            argumenty = [
                sys.executable,
                str(skrypt),
                "--profil",
                "usluga",
                "--ustawienia",
                str(run_dir / "ustawienia.json"),
                "--flagi",
                str(flagi),
                "--zmienne",
                str(plik_zmiennych),
            ]
            raport = wyjscie / f"{profil}.md"
            subprocess.run([*argumenty, "--markdown", str(raport)], capture_output=True, check=False)
            tresc = raport.read_text(encoding="utf-8").replace(str(tmp), "<przebieg>")
            raport.write_text(tresc.replace(str(TU), "deploy/claude"), encoding="utf-8")
            wynik = json.loads(
                subprocess.run([*argumenty, "--json"], capture_output=True, text=True, check=False).stdout
            )
            wprost = sum(w["stan"] == "OK" for w in wynik["wyniki"])
            rownowazne = []
            print(f"== profil {profil}")
            for w in wynik["wyniki"]:
                if w["stan"] == "BRAK" and w["id"] in ROWNOWAZNIKI and sprawdz_rownowaznik(w["id"]):
                    rownowazne.append(w["id"])
                    print(f"  [OK-R ] {w['id']} {w['opis']} — {ROWNOWAZNIKI[w['id']]}")
                elif w["stan"] != "OK":
                    print(f"  [{w['stan']:<5}] {w['id']} {w['opis']} — {w['uwaga']}")
            razem = wprost + len(rownowazne)
            print(
                f"  wynik: {razem}/{len(wynik['wyniki'])} (wprost {wprost}, równoważnikiem {len(rownowazne)})"
            )
            with (wyjscie / f"{profil}.md").open("a", encoding="utf-8") as raport:
                raport.write(
                    "\nRównoważniki Nexusa (sprawdzone maszynowo w deploy/claude/kontrola.py): "
                    + ("; ".join(f"{i} — {ROWNOWAZNIKI[i]}" for i in rownowazne) or "brak")
                    + f"\n\nWynik: {razem}/{len(wynik['wyniki'])}.\n"
                )
            kod_wyjscia |= int(razem != len(wynik["wyniki"]))
    return kod_wyjscia


if __name__ == "__main__":
    sys.exit(main())
