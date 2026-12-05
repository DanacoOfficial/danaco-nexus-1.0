# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Buduje szablony korespondencji stałej do pakietu ``backend/nexus/portal/szablony_poczty``.

Źródłem prawdy są ``system.py`` (oprawa, komponenty) i ``tresci.py`` (treści, zmienne,
przykłady); katalog w pakiecie jest wynikiem tego skryptu i nie podlega ręcznej edycji —
tak jak ``design-tokens/dist`` jest wynikiem ``build.py`` tokenów.

    python3 narzedzia/poczta/build.py            # zapisuje szablony i wiadomosci.json
    python3 narzedzia/poczta/build.py --sprawdz  # kod 1, gdy pakiet rozjechał się ze źródłami
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import system  # noqa: E402
from tresci import WSPOLNE, Wiadomosc, wdrozone  # noqa: E402

KORZEN = Path(__file__).resolve().parents[3]
CEL = KORZEN / "services" / "nexus-api" / "nexus" / "portal" / "szablony_poczty"
METADANE = "wiadomosci.json"

_ZMIENNA = re.compile(r"\{\{\s*([a-z_][a-z0-9_]*)")
_WARUNEK = re.compile(r"\{%\s*(?:if|elif)\s+([a-z_][a-z0-9_]*)")
_PETLA = re.compile(r"\{%\s*for\s+\w+\s+in\s+([a-z_][a-z0-9_]*)")
# Zmienne pętli w rachunku i listach — nie są zmiennymi wiadomości.
ZMIENNE_PETLI = {"p", "pozycja"}


def zmienne_szablonu(tresc: str) -> set[str]:
    """Nazwy zmiennych użytych w szablonie (wstawienia, warunki, pętle)."""
    nazwy = set(_ZMIENNA.findall(tresc)) | set(_WARUNEK.findall(tresc)) | set(_PETLA.findall(tresc))
    return nazwy - ZMIENNE_PETLI


def _metadane(w: Wiadomosc, html: str, tekst: str) -> dict[str, object]:
    uzyte = zmienne_szablonu(html + tekst + w.temat + w.preheader)
    wlasne = sorted(uzyte - set(WSPOLNE))
    brak_opisu = [nazwa for nazwa in wlasne if nazwa not in w.zmienne]
    if brak_opisu:
        raise SystemExit(f"{w.kod}: zmienne bez opisu w tresci.py: {brak_opisu}")
    # Przykład rachunku (pozycje z kwotami) zastępuje ogólny opis zmiennej.
    przyklady = w.warianty.get("przyklad", {})
    zbedne = sorted(set(w.zmienne) - uzyte)
    if zbedne:
        raise SystemExit(f"{w.kod}: zmienne opisane, ale nieużyte w szablonie: {zbedne}")
    return {
        "kod": w.kod,
        "kategoria": w.kategoria,
        "nazwa": w.nazwa,
        "temat": w.temat,
        "preheader": w.preheader,
        "zmienne": {nazwa: {"opis": w.zmienne[nazwa][0], "przyklad": przyklady.get(nazwa, w.zmienne[nazwa][1])} for nazwa in wlasne},
        "zmienne_wspolne": sorted(uzyte & set(WSPOLNE)),
    }


def zbuduj() -> dict[str, str]:
    """Pliki pakietu: nazwa → treść (szablony HTML i tekstowe oraz metadane)."""
    pliki: dict[str, str] = {}
    wiadomosci = []
    for w in wdrozone():
        html, tekst = system.wiadomosc(w.temat, w.preheader, w.bloki, w.powod, w.dopisek)
        pliki[f"{w.kod}.html"] = html
        pliki[f"{w.kod}.txt"] = tekst
        wiadomosci.append(_metadane(w, html, tekst))
    wspolne = {nazwa: {"opis": opis, "przyklad": przyklad} for nazwa, (opis, przyklad) in WSPOLNE.items()}
    pliki[METADANE] = (
        json.dumps({"wspolne": wspolne, "wiadomosci": wiadomosci}, ensure_ascii=False, indent=2) + "\n"
    )
    return pliki


def roznice(pliki: dict[str, str], katalog: Path = CEL) -> list[str]:
    """Pliki, których treść na dysku różni się od wyniku generatora (albo których być nie powinno)."""
    na_dysku = {p.name for p in katalog.iterdir() if p.is_file()} if katalog.is_dir() else set()
    wynik = sorted(nazwa for nazwa in na_dysku - set(pliki))
    for nazwa, tresc in sorted(pliki.items()):
        sciezka = katalog / nazwa
        if not sciezka.is_file() or sciezka.read_text(encoding="utf-8") != tresc:
            wynik.append(nazwa)
    return wynik


def main(argumenty: list[str]) -> int:
    pliki = zbuduj()
    if "--sprawdz" in argumenty:
        rozne = roznice(pliki)
        if rozne:
            print("Szablony w pakiecie różnią się od generatora: " + ", ".join(rozne), file=sys.stderr)
            print("Uruchom: python3 narzedzia/poczta/build.py", file=sys.stderr)
            return 1
        print(f"Szablony zgodne z generatorem ({len(pliki)} plików).")
        return 0
    CEL.mkdir(parents=True, exist_ok=True)
    for nazwa in roznice(pliki):
        sciezka = CEL / nazwa
        if nazwa in pliki:
            sciezka.write_text(pliki[nazwa], encoding="utf-8")
        else:
            sciezka.unlink()
    print(f"Zapisano {len(pliki)} plików w {CEL.relative_to(KORZEN)}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
