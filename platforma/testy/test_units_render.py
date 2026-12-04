# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Renderer jednostek (platforma/jednostki/renderuj.py): wszystkie szablony,
nagłówek repozytorium konfiguracji."""

from __future__ import annotations

import importlib.util
from pathlib import Path

PLATFORMA = Path(__file__).resolve().parents[1]
WARTOSCI = PLATFORMA / "kontrole" / "wartosci-ns341156.env"

_spec = importlib.util.spec_from_file_location("renderuj", PLATFORMA / "jednostki" / "renderuj.py")
assert _spec is not None and _spec.loader is not None
renderuj = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(renderuj)


def _jednostki() -> dict[str, str]:
    return renderuj.renderuj_katalog(renderuj.SZABLONY, renderuj.wczytaj_wartosci(WARTOSCI), WARTOSCI.name)


def test_kazdy_szablon_renderuje_sie_z_wartosciami_serwera() -> None:
    jednostki = _jednostki()
    szablony = list(renderuj.SZABLONY.glob("*.szablon")) + list(renderuj.SZABLONY.glob("*.d/*.szablon"))
    assert len(jednostki) == len(szablony)


def test_pierwszy_wiersz_wskazuje_plik_repozytorium_konfiguracji() -> None:
    for nazwa, tekst in _jednostki().items():
        wiersze = tekst.splitlines()
        assert wiersze[0].startswith(
            f"# Wygenerowane z danaco-config: danaco-server-config/systemd/nexus/danaco-nexus/{nazwa} — "
        ), nazwa
        assert wiersze[1].startswith("# Wygenerowano z szablonu platforma/jednostki/szablony/"), nazwa


def test_sprawdz_zwraca_zero_po_zapisie_i_jeden_po_zmianie(tmp_path: Path) -> None:
    argumenty = ["--wartosci", str(WARTOSCI), "--do", str(tmp_path)]
    assert renderuj.main(argumenty) == 0
    assert renderuj.main([*argumenty, "--sprawdz"]) == 0
    plik = next(p for p in tmp_path.iterdir() if p.is_file())
    plik.write_text(plik.read_text(encoding="utf-8") + "# zmiana\n", encoding="utf-8")
    assert renderuj.main([*argumenty, "--sprawdz"]) == 1


def test_nazwy_szablonow_zgodne_z_nazwami_zainstalowanymi() -> None:
    nazwy = {p.name.removesuffix(".szablon") for p in renderuj.SZABLONY.glob("*.szablon")}
    assert {"danaco-nexus-monitor.service", "danaco-nexus-margin-report.service"} <= nazwy
    dawne = {"danaco-nexus-kontrola.service", "danaco-nexus-raport-marzy.service", "danaco-powiadom@.service"}
    assert not dawne & nazwy


def test_drop_ins_render_into_unit_directories(tmp_path: Path) -> None:
    jednostki = _jednostki()
    assert "danaco-nexus-api.service.d/api-gateway.conf" in jednostki
    assert "danaco-nexus-worker.service.d/notify.conf" in jednostki
    assert renderuj.main(["--wartosci", str(WARTOSCI), "--do", str(tmp_path)]) == 0
    assert (tmp_path / "danaco-nexus-api.service.d" / "logs.conf").is_file()
    for nazwa, tekst in jednostki.items():
        if ".service.d/" in nazwa:
            assert "\n[Service]\n" in tekst or "\n[Unit]\n" in tekst, nazwa
