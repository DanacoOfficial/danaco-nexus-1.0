#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/agent-config/check.py
# Responsibility:   Implements check.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Lista kontrolna wtyczki claude-code-konfiguracja na prawdziwym poleceniu i środowisku runnera.

Dla profili czat i kod składa polecenie ``build_command`` i środowisko ``cli_environment`` tak jak
przebieg Nexusa (z plikami ``nexus-<profil>.settings.json`` z tego katalogu) i ocenia je skryptem
``lista_kontrolna.py --profil usluga``. Raport: ``check/<profil>.md`` (+ ``.flags.txt``,
``.variables.txt``). Token konta nie trafia do plików (środowisko bez sekretów).
"""

from __future__ import annotations

import argparse
import json
import os
import re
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

#: Nazwy pozycji listy kontrolnej. Wtyczka numeruje punkty własnymi identyfikatorami (klucze poniżej);
#: w raportach, komunikatach i równoważnikach pozycje występują wyłącznie pod nazwami.
NAZWY_POZYCJI = {
    "U01": "tryb-omijania-zablokowany",
    "U02": "jawny-tryb-uprawnien",
    "U03": "tryb-auto",
    "U04": "brak-szerokich-zgod",
    "U05": "odczyt-sekretow-zablokowany",
    "U06": "sudo-zablokowane",
    "U07": "ostrzezenie-trybu-niebezpiecznego",
    "U08": "katalogi-dodatkowe",
    "U09": "regula-edit-i-write",
    "S01": "ograniczenie-sieci",
    "S02": "piaskownica-bez-cichej-degradacji",
    "S03": "brak-ucieczki-z-piaskownicy",
    "S04": "poswiadczenia-poza-podprocesami",
    "K01": "sekrety-w-env-ustawien",
    "K02": "hooki-http-dozwolone-adresy",
    "R01": "mcp-tylko-jawna-konfiguracja",
    "R02": "mcp-bez-automatycznej-zgody",
    "R03": "izolacja-od-plikow-konfiguracji",
    "R04": "polecenia-ukosnika",
    "R05": "publikacja-i-zdalny-dostep",
    "R06": "konektory-claude-ai",
    "D01": "katalog-na-dzierzawce",
    "D02": "pamiec-automatyczna",
    "D03": "przypieta-wersja-cli",
    "D04": "retencja-transkryptow",
    "C01": "limit-tur-i-budzetu",
    "C02": "kontrola-modeli-i-effortu",
    "P01": "telemetria-bez-tresci",
}


def nazwa_pozycji(identyfikator: str) -> str:
    return NAZWY_POZYCJI.get(identyfikator, identyfikator)


def nazwij_pozycje_w_raporcie(tresc: str) -> str:
    """Zastępuje identyfikatory wtyczki nazwami pozycji w pierwszej kolumnie raportu Markdown."""
    wiersze = []
    for wiersz in tresc.split("\n"):
        trafienie = re.match(r"\| ([A-Z][0-9]{2}) \|", wiersz)
        if wiersz.startswith("| Id |"):
            wiersz = wiersz.replace("| Id |", "| Pozycja |", 1)
        elif trafienie:
            wiersz = wiersz.replace(trafienie.group(1), nazwa_pozycji(trafienie.group(1)), 1)
        wiersze.append(wiersz)
    return "\n".join(wiersze)


#: Punkty listy, które Nexus spełnia innym mechanizmem niż ten, którego szuka skrypt wtyczki.
#: Każdy ma kontrolę maszynową (funkcja niżej) — bez niej punkt zostaje BRAK.
ROWNOWAZNIKI = {
    "polecenia-ukosnika": "lista poleceń „/” w runnerze (agent/commands.py): /config, /model, /effort… "
    "nie trafiają do CLI; --disable-slash-commands odrzucone decyzją właściciela 2026-10-02 "
    "(wyłącza też skille)",
    "ograniczenie-sieci": "sieć procesu CLI i poleceń wyłącznie przez proxy Nexusa (piaskownica bez "
    "sieci hosta, agent/proxy_network.py); piaskownica CLI nie startuje w piaskownicy Nexusa (próba "
    "uruchomienia CLI w piaskownicy Nexusa)",
    "poswiadczenia-poza-podprocesami": "token konta trafia do CLI deskryptorem opróżnianym przy starcie "
    "(token_potokiem), zmiennej w środowisku nie ma; czyszczenie środowiska zmienną SCRUB odrzucone "
    "(próba: wymusza tryb default, zaślepki w projekcie)",
}


def sprawdz_rownowaznik(nazwa: str) -> bool:
    from nexus.agent import commands as polecenia
    from nexus.agent import runner

    if nazwa == "polecenia-ukosnika":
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
    if nazwa == "ograniczenie-sieci":
        return Settings().piaskownica_siec == "proxy" and not runner.siec_hosta(Settings())
    if nazwa == "poswiadczenia-poza-podprocesami":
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
    wyjscie = TU / "check"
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
            flagi = wyjscie / f"{profil}.flags.txt"
            # Katalog tymczasowy próby zastąpiony znacznikiem — raport nie zmienia się między biegami.
            tekst_flag = shlex.join(polecenie[1:]).replace(str(tmp), "<przebieg>")
            flagi.write_text(tekst_flag + "\n", encoding="utf-8")
            plik_zmiennych = wyjscie / f"{profil}.variables.txt"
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
            tresc = nazwij_pozycje_w_raporcie(tresc.replace(str(TU), "tools/nexus/agent-config"))
            raport.write_text(tresc, encoding="utf-8")
            wynik = json.loads(
                subprocess.run([*argumenty, "--json"], capture_output=True, text=True, check=False).stdout
            )
            wprost = sum(w["stan"] == "OK" for w in wynik["wyniki"])
            rownowazne = []
            print(f"== profil {profil}")
            for w in wynik["wyniki"]:
                nazwa = nazwa_pozycji(w["id"])
                if w["stan"] == "BRAK" and nazwa in ROWNOWAZNIKI and sprawdz_rownowaznik(nazwa):
                    rownowazne.append(nazwa)
                    print(f"  [OK-R ] {nazwa} {w['opis']} — {ROWNOWAZNIKI[nazwa]}")
                elif w["stan"] != "OK":
                    print(f"  [{w['stan']:<5}] {nazwa} {w['opis']} — {w['uwaga']}")
            razem = wprost + len(rownowazne)
            print(
                f"  wynik: {razem}/{len(wynik['wyniki'])} (wprost {wprost}, równoważnikiem {len(rownowazne)})"
            )
            with (wyjscie / f"{profil}.md").open("a", encoding="utf-8") as raport:
                raport.write(
                    "\nRównoważniki Nexusa (sprawdzone maszynowo w tools/nexus/agent-config/check.py): "
                    + ("; ".join(f"{i} — {ROWNOWAZNIKI[i]}" for i in rownowazne) or "brak")
                    + f"\n\nWynik: {razem}/{len(wynik['wyniki'])}.\n"
                )
            kod_wyjscia |= int(razem != len(wynik["wyniki"]))
    return kod_wyjscia


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
