"""Skrypt ``deploy/zapisz-stripe.sh``: konto, prawa i atomowy zapis klucza Stripe oraz wpisów środowiska."""

from __future__ import annotations

import getpass
import os
import stat
import subprocess
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
SKRYPT = KORZEN / "deploy" / "zapisz-stripe.sh"
KLUCZ = "sk_test_" + "a1B2" * 12
CENY = "osobisty:miesiac=price_A1;osobisty:rok=price_B2"
KWOTY = "osobisty:miesiac=2900;osobisty:rok=29000"


def _atrapa(katalog: Path, nazwa: str, tresc: str) -> None:
    plik = katalog / nazwa
    plik.write_text("#!/usr/bin/env bash\n" + tresc, encoding="utf-8")
    plik.chmod(0o755)


@pytest.fixture
def srodowisko(tmp_path: Path) -> dict[str, str]:
    """Konfiguracja w katalogu tymczasowym; systemctl, sudo, curl i sleep to atrapy bez skutków."""
    atrapy = tmp_path / "bin"
    atrapy.mkdir()
    _atrapa(atrapy, "systemctl", 'echo "systemctl $*" >> "$DZIENNIK_ATRAP"\n')
    _atrapa(atrapy, "sudo", 'echo "sudo $*" >> "$DZIENNIK_ATRAP"\nexit 1\n')
    _atrapa(atrapy, "curl", "echo '{\"sprzedaz_aktywna\":true}'\n")
    _atrapa(atrapy, "sleep", "exit 0\n")
    konfiguracja = tmp_path / "konfiguracja"
    konfiguracja.mkdir(mode=0o700)
    env_plik = konfiguracja / "nexus.env"
    env_plik.write_text("NEXUS_PUBLIC_URL=https://example.invalid\n", encoding="utf-8")
    env_plik.chmod(0o600)
    return {
        **os.environ,
        "PATH": f"{atrapy}:{os.environ['PATH']}",
        "DZIENNIK_ATRAP": str(tmp_path / "atrapy.log"),
        "NEXUS_USLUGA_UZYTKOWNIK": getpass.getuser(),
        "NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK": str(konfiguracja / "stripe-klucz"),
        "NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK": str(konfiguracja / "stripe-webhook"),
        "NEXUS_ENV_PLIK": str(env_plik),
        "NEXUS_PUBLIC_URL": "http://127.0.0.1:1",
    }


def _uruchom(
    srodowisko: dict[str, str], ceny: str = CENY, kwoty: str = KWOTY
) -> subprocess.CompletedProcess[str]:
    wejscie = f"{KLUCZ}\nwhsec_proba\n{ceny}\n{kwoty}\n"
    # umask 002 jak w sesji konta z grupą roboczą: plik zapisany bez własnej maski dostałby 664.
    return subprocess.run(
        ["bash", "-c", 'umask 002; exec bash "$0"', str(SKRYPT)],
        input=wejscie,
        env=srodowisko,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )


def test_zapis_klucza_i_srodowiska_z_prawami_600(srodowisko: dict[str, str]) -> None:
    wynik = _uruchom(srodowisko)

    assert wynik.returncode == 0, wynik.stderr
    klucz = Path(srodowisko["NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK"])
    env_plik = Path(srodowisko["NEXUS_ENV_PLIK"])
    assert klucz.read_text(encoding="utf-8") == KLUCZ
    for plik in (klucz, Path(srodowisko["NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK"]), env_plik):
        assert stat.S_IMODE(plik.stat().st_mode) == 0o600, plik
    wpisy = env_plik.read_text(encoding="utf-8").splitlines()
    assert f'NEXUS_PLATNOSCI_CENY="{CENY}"' in wpisy
    assert f'NEXUS_PLATNOSCI_KWOTY="{KWOTY}"' in wpisy
    assert "NEXUS_PUBLIC_URL=https://example.invalid" in wpisy
    # Po zapisie w katalogu nie zostają pliki tymczasowe.
    zostalo = sorted(p.name for p in env_plik.parent.iterdir())
    assert zostalo == ["nexus.env", "stripe-klucz", "stripe-webhook"]
    assert KLUCZ not in wynik.stdout + wynik.stderr


def test_dowiazanie_w_miejscu_klucza_jest_zastepowane_a_nie_zapisywane(
    srodowisko: dict[str, str], tmp_path: Path
) -> None:
    """Zapis przez ``>`` szedłby za dowiązaniem do cudzego pliku; zapis atomowy podmienia samo dowiązanie."""
    obcy = tmp_path / "obcy-plik"
    obcy.write_text("nie ruszać\n", encoding="utf-8")
    klucz = Path(srodowisko["NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK"])
    klucz.symlink_to(obcy)

    wynik = _uruchom(srodowisko)

    assert wynik.returncode == 0, wynik.stderr
    assert obcy.read_text(encoding="utf-8") == "nie ruszać\n"
    assert not klucz.is_symlink() and klucz.read_text(encoding="utf-8") == KLUCZ


@pytest.mark.parametrize(
    "ceny",
    [
        "osobisty:miesiac=price_A;$(id)",
        'osobisty:miesiac=price_A";X="1',
        "osobisty:miesiac=price_`id`",
        "osobisty:miesiac=price_A\\",
    ],
)
def test_wartosci_rozwijane_przez_powloke_sa_odrzucane(srodowisko: dict[str, str], ceny: str) -> None:
    """``deploy/nexus-cli.sh`` wczytuje nexus.env poleceniem ``.``; w cudzysłowie rozwija się $, ` i \\."""
    env_plik = Path(srodowisko["NEXUS_ENV_PLIK"])
    przed = env_plik.read_text(encoding="utf-8")

    wynik = _uruchom(srodowisko, ceny=ceny)

    assert wynik.returncode != 0 and "niedozwolone znaki" in wynik.stderr
    assert env_plik.read_text(encoding="utf-8") == przed
    assert not Path(srodowisko["NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK"]).exists()


@pytest.mark.skipif(os.geteuid() == 0, reason="root może pisać pliki konta usług i zmienić ich właściciela")
def test_inne_konto_niz_root_i_konto_uslug_jest_odrzucane(srodowisko: dict[str, str]) -> None:
    wynik = _uruchom({**srodowisko, "NEXUS_USLUGA_UZYTKOWNIK": "konto-uslug-ktorego-nie-ma"})

    assert wynik.returncode == 1 and "Uruchom jako root" in wynik.stderr
    assert not Path(srodowisko["NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK"]).exists()
    assert not Path(srodowisko["DZIENNIK_ATRAP"]).exists(), "restart API mimo odmowy"
