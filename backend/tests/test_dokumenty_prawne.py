"""Dokumenty prawne a kod serwera: kwoty doładowania w projekcie regulaminu 1.4 i wersje dokumentów.

Kwoty doładowania rozstrzyga serwer (``KWOTY_DOLADOWANIA_GR``), a regulamin je wymienia — test czyta
projekt regulaminu (``frontend/src/portal/tresc-prawna-projekt.ts``) jako tekst i porównuje listę.
Brzmienia zakazane w nowej wersji sprawdza ``tresc-prawna-projekt.test.ts`` na wyrenderowanym tekście.

Wersje dokumentów serwer czyta z ``dokumenty_prawne.json`` (``tools/dokumenty/wersje.mjs``), a strona
z ``WERSJE`` w ``tresc-prawna.ts`` — test pilnuje, żeby poczta i rejestr zgód nie rozjechały się ze stroną.
"""

from __future__ import annotations

import re
from pathlib import Path

from nexus.platnosci.kredyty import KWOTY_DOLADOWANIA_GR
from nexus.portal import korespondencja, zgody

PORTAL = Path(__file__).resolve().parents[2] / "frontend" / "src" / "portal"
PROJEKT = PORTAL / "tresc-prawna-projekt.ts"
TRESC_PRAWNA = PORTAL / "tresc-prawna.ts"


def _kwoty_w_tekscie(zdanie: str) -> list[int]:
    return [int(liczba) for liczba in re.findall(r"\d+", zdanie)]


def test_projekt_regulaminu_wymienia_kwoty_doladowania_z_serwera() -> None:
    zrodlo = PROJEKT.read_text(encoding="utf-8")
    trafienie = re.search(r"jedną z kwot podanych w Aplikacji \(obecnie ([^)]*) zł\)", zrodlo)
    assert trafienie, "Projekt regulaminu nie wymienia kwot doładowania (rozdz. 5 pkt 12)."
    assert _kwoty_w_tekscie(trafienie.group(1)) == [kwota // 100 for kwota in KWOTY_DOLADOWANIA_GR]


def _wersje_ze_strony() -> dict[str, tuple[str, str]]:
    zrodlo = TRESC_PRAWNA.read_text(encoding="utf-8")
    blok = re.search(r"export const WERSJE = \{(.*?)\} as const;", zrodlo, re.S)
    assert blok, "tresc-prawna.ts nie ma stałej WERSJE."
    wpisy = re.findall(r'(\w+): \{ wersja: "([^"]+)", obowiazujeOd: "([^"]+)" \}', blok.group(1))
    return {kod: (wersja, data) for kod, wersja, data in wpisy}


def test_serwer_zna_te_same_wersje_dokumentow_co_strona() -> None:
    strona = _wersje_ze_strony()
    assert set(strona) == {"regulamin", "prywatnosc", "cookies"}
    for kod, (wersja, data) in strona.items():
        assert korespondencja.DOKUMENTY_PRAWNE[kod]["wersja"] == wersja, kod
        assert korespondencja.DOKUMENTY_PRAWNE[kod]["obowiazujeOd"] == data, kod
        assert korespondencja.DOKUMENTY_PRAWNE[kod]["skrot"].startswith("sha256:"), kod


def test_poczta_i_rejestr_zgod_biora_wersje_z_jednego_zrodla() -> None:
    assert korespondencja.REGULAMIN_WERSJA == korespondencja.DOKUMENTY_PRAWNE["regulamin"]["wersja"]
    assert korespondencja.REGULAMIN_DATA == korespondencja.DOKUMENTY_PRAWNE["regulamin"]["obowiazujeOd"]
    assert zgody.POLITYKA_WERSJA == korespondencja.DOKUMENTY_PRAWNE["prywatnosc"]["wersja"]
    # Numer nie jest już wpisany w kodzie serwera (kryterium Z69; wzorzec zapisany tak, żeby sam
    # ten test nie był trafieniem `git grep` z kryterium).
    kod = Path(korespondencja.__file__).read_text(encoding="utf-8")
    assert re.search(r"REGULAMIN_WERSJA\s*=\s*\"", kod) is None

