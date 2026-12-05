# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola „ptrace”: ``kernel.yama.ptrace_scope`` co najmniej 1."""

from __future__ import annotations

from pathlib import Path

import pytest
from product_root import product_root

from nexus.config import KATALOG_PLATFORMY, Settings
from nexus.kontrole import LEKKA, odkryj, ptrace

KORZEN = product_root()


def _wartosc(tmp_path: Path, tresc: str) -> Path:
    plik = tmp_path / "ptrace_scope"
    plik.write_text(tresc, encoding="ascii")
    return plik


def test_zero_to_blad(tmp_path: Path) -> None:
    wynik = ptrace.sprawdz(Settings(), plik=_wartosc(tmp_path, "0\n"))
    assert not wynik.ok and "ptrace_scope = 0" in wynik.detail and "sysctl-danaco-nexus.conf" in wynik.detail


@pytest.mark.parametrize("wartosc", ["1\n", "2\n", "3\n"])
def test_jeden_i_wiecej_w_porzadku(tmp_path: Path, wartosc: str) -> None:
    wynik = ptrace.sprawdz(Settings(), plik=_wartosc(tmp_path, wartosc))
    assert wynik.ok and not wynik.ostrzezenie


def test_brak_yama_i_smieci_to_blad(tmp_path: Path) -> None:
    assert not ptrace.sprawdz(Settings(), plik=tmp_path / "brak").ok
    assert not ptrace.sprawdz(Settings(), plik=_wartosc(tmp_path, "x")).ok


def test_w_rejestrze_kontroli() -> None:
    kontrole, bledy = odkryj()
    assert not bledy
    [pozycja] = [k for k in kontrole if k.zrodlo == "nexus.kontrole.ptrace"]
    assert pozycja.rodzaj == LEKKA


def test_plik_wdrozenia_i_instalacja() -> None:
    """Plik sysctl ustawia 1 (nie 2 — to blokuje gdb, strace i rr), a instalacja go wdraża."""
    ustawienia = [
        w.split("=")
        for w in (KATALOG_PLATFORMY / "kontrole" / "sysctl-danaco-nexus.conf")
        .read_text(encoding="utf-8")
        .splitlines()
        if w.strip() and not w.startswith("#")
    ]
    assert [(k.strip(), v.strip()) for k, v in ustawienia] == [("kernel.yama.ptrace_scope", "1")]
    instalacja = (KORZEN / "deploy/instalacja.sh").read_text(encoding="utf-8")
    assert "$PLATFORMA/kontrole/sysctl-danaco-nexus.conf" in instalacja
    assert "/etc/sysctl.d/90-danaco-nexus.conf" in instalacja
