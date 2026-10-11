"""Kontrola „szyfrowanie dysku” (NX-052): dm-crypt w łańcuchu urządzeń katalogu danych."""

from __future__ import annotations

import os
from pathlib import Path

from nexus.config import Settings
from nexus.kontrole import LEKKA, odkryj, szyfrowanie_dysku


def _urzadzenie(korzen: Path, numer: str, *, crypt: bool = False, dzieci: tuple[str, ...] = ()) -> None:
    katalog = korzen / "urzadzenia" / numer.replace(":", "_")
    katalog.mkdir(parents=True)
    (katalog / "dev").write_text(f"{numer}\n", encoding="ascii")
    if crypt:
        (katalog / "dm").mkdir()
        (katalog / "dm" / "uuid").write_text("CRYPT-LUKS2-abcdef-dane\n", encoding="ascii")
    if dzieci:
        (katalog / "slaves").mkdir()
        for dziecko in dzieci:
            (katalog / "slaves" / dziecko.replace(":", "_")).symlink_to(
                korzen / "urzadzenia" / dziecko.replace(":", "_")
            )
    blok = korzen / "dev-block"
    blok.mkdir(exist_ok=True)
    (blok / numer).symlink_to(katalog)


def _numer_katalogu(katalog: Path) -> str:
    stan = os.stat(katalog)
    return f"{os.major(stan.st_dev)}:{os.minor(stan.st_dev)}"


def test_wolumen_dm_crypt_pod_systemem_plikow_to_szyfrowanie(tmp_path: Path) -> None:
    dane = tmp_path / "dane"
    dane.mkdir()
    numer = _numer_katalogu(dane)
    _urzadzenie(tmp_path, "9:1")
    _urzadzenie(tmp_path, numer, crypt=True, dzieci=("9:1",))
    wynik = szyfrowanie_dysku.sprawdz(Settings(data_dir=dane), korzen=tmp_path / "dev-block")
    assert wynik.ok and not wynik.ostrzezenie and "dm-crypt" in wynik.detail


def test_dm_crypt_nizej_w_lancuchu_tez_sie_liczy(tmp_path: Path) -> None:
    dane = tmp_path / "dane"
    dane.mkdir()
    numer = _numer_katalogu(dane)
    _urzadzenie(tmp_path, "9:2", crypt=True)
    _urzadzenie(tmp_path, numer, dzieci=("9:2",))
    assert szyfrowanie_dysku.sprawdz(Settings(data_dir=dane), korzen=tmp_path / "dev-block").ok


def test_brak_szyfrowania_to_ostrzezenie_a_przy_wymaganiu_blad(tmp_path: Path) -> None:
    dane = tmp_path / "dane"
    dane.mkdir()
    _urzadzenie(tmp_path, _numer_katalogu(dane))
    luzny = szyfrowanie_dysku.sprawdz(Settings(data_dir=dane), korzen=tmp_path / "dev-block")
    assert luzny.ok and luzny.ostrzezenie
    surowy = szyfrowanie_dysku.sprawdz(
        Settings(data_dir=dane, szyfrowanie_dysku_wymagane=True), korzen=tmp_path / "dev-block"
    )
    assert not surowy.ok and "NEXUS_SZYFROWANIE_DYSKU_WYMAGANE" in surowy.detail


def test_nieistniejacy_katalog_danych_bada_najblizszy_istniejacy_nadrzedny(tmp_path: Path) -> None:
    _urzadzenie(tmp_path, _numer_katalogu(tmp_path))
    wynik = szyfrowanie_dysku.sprawdz(
        Settings(data_dir=tmp_path / "jeszcze" / "nie-ma"), korzen=tmp_path / "dev-block"
    )
    assert wynik.ok and wynik.ostrzezenie


def test_w_rejestrze_kontroli() -> None:
    kontrole, bledy = odkryj()
    assert not bledy
    [pozycja] = [k for k in kontrole if k.zrodlo == "nexus.kontrole.szyfrowanie_dysku"]
    assert pozycja.rodzaj == LEKKA
