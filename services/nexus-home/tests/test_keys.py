# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_keys.py
# Responsibility:   Implements test_keys.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucze podpisu przeniesione z Nexusa: tokeny wydane przez Nexusa są ważne w Nexus Home."""

from __future__ import annotations

import uuid
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa

from nexus_accounts.oidc import keys as klucze
from nexus_accounts.oidc import tokens as tokeny
from nexus_home import cli
from nexus_home.config import Settings, get_settings
from nexus_home.db import utcnow

WYSTAWCA = "https://danaco-nexus.pl"


@pytest.fixture
def settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "etap" / "dane"))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_PUBLIC_URL", WYSTAWCA)
    monkeypatch.setenv(
        "DANACO_NEXUS_1_HOME_DATABASE_URL", f"sqlite+aiosqlite:///{(tmp_path / 'home.db').as_posix()}"
    )
    get_settings.cache_clear()
    yield get_settings()
    get_settings.cache_clear()


@pytest.fixture
def katalog_nexusa(tmp_path: Path) -> Path:
    """Katalog kluczy jak w konfiguracji etapu Nexusa: jeden klucz po rotacji i jeden aktywny."""
    katalog = tmp_path / "nexus" / "oidc-klucze"
    magazyn = klucze.MagazynKluczy(katalog)
    magazyn.aktywny()
    magazyn.rotuj()
    return katalog


def _token_nexusa(katalog: Path) -> str:
    klucz = klucze.MagazynKluczy(katalog).aktywny()
    teraz = int(utcnow().timestamp())
    tresc = {
        "iss": WYSTAWCA,
        "sub": str(uuid.uuid4()),
        "aud": "nexus-one-sync",
        "scope": "openid nexus.sync",
        "sid": str(uuid.uuid4()),
        "iat": teraz,
        "exp": teraz + 600,
    }
    return jwt.encode(tresc, klucz.prywatny, algorithm="ES256", headers={"kid": klucz.kid, "typ": "at+jwt"})


def test_przeniesione_klucze_weryfikuja_tokeny_nexusa(settings: Settings, katalog_nexusa: Path) -> None:
    token = _token_nexusa(katalog_nexusa)
    with pytest.raises(tokeny.BladTokenu):
        tokeny.zweryfikuj(settings, token, tokeny.TYP_DOSTEPU, "nexus-one-sync")
    przyjete = klucze.magazyn(settings.oidc_klucze_dir).przyjmij(katalog_nexusa)
    assert sorted(przyjete) == sorted(plik.stem for plik in katalog_nexusa.glob("*.pem"))
    assert tokeny.zweryfikuj(settings, token, tokeny.TYP_DOSTEPU, "nexus-one-sync")["iss"] == WYSTAWCA
    magazyn = klucze.magazyn(settings.oidc_klucze_dir)
    assert magazyn.aktywny().kid == klucze.MagazynKluczy(katalog_nexusa).aktywny().kid
    assert settings.oidc_klucze_dir.stat().st_mode & 0o777 == 0o700
    for plik in settings.oidc_klucze_dir.glob("*.pem"):
        assert plik.stat().st_mode & 0o777 == 0o600
        assert plik.read_bytes() == (katalog_nexusa / plik.name).read_bytes()


def test_ponowne_przeniesienie_niczego_nie_zmienia(settings: Settings, katalog_nexusa: Path) -> None:
    magazyn = klucze.magazyn(settings.oidc_klucze_dir)
    assert len(magazyn.przyjmij(katalog_nexusa)) == 2
    assert magazyn.przyjmij(katalog_nexusa) == []


def test_inna_tresc_pod_tym_samym_kid_przerywa(settings: Settings, katalog_nexusa: Path) -> None:
    magazyn = klucze.magazyn(settings.oidc_klucze_dir)
    magazyn.przyjmij(katalog_nexusa)
    plik = sorted(katalog_nexusa.glob("*.pem"))[0]
    plik.write_bytes(
        ec.generate_private_key(ec.SECP256R1()).private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        )
    )
    with pytest.raises(ValueError, match="inną treścią"):
        magazyn.przyjmij(katalog_nexusa)


def test_klucz_spoza_es256_odrzucony_bez_zapisu(settings: Settings, tmp_path: Path) -> None:
    katalog = tmp_path / "obce"
    katalog.mkdir()
    (katalog / "20260101000000-0a0b0c0d.pem").write_bytes(
        rsa.generate_private_key(public_exponent=65537, key_size=2048).private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        )
    )
    (katalog / "inny-plik.pem").write_text("nie klucz")
    with pytest.raises(ValueError, match="ES256"):
        klucze.magazyn(settings.oidc_klucze_dir).przyjmij(katalog)
    assert not settings.oidc_klucze_dir.exists() or not list(settings.oidc_klucze_dir.glob("*.pem"))


def test_polecenie_przenies_nie_wypisuje_kluczy(
    settings: Settings, katalog_nexusa: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert cli.main(["oidc-klucze", "przenies", "--z", str(katalog_nexusa)]) == 0
    wyjscie = capsys.readouterr().out
    kidy = sorted(plik.stem for plik in katalog_nexusa.glob("*.pem"))
    assert all(kid in wyjscie for kid in kidy) and "BEGIN" not in wyjscie
    for plik in katalog_nexusa.glob("*.pem"):
        tresc = plik.read_text().splitlines()[1]
        assert tresc not in wyjscie
    assert cli.main(["oidc-klucze", "pokaz"]) == 0
    assert f"Aktywny: {kidy[-1]}" in capsys.readouterr().out


def test_polecenie_przenies_bez_katalogu(settings: Settings, tmp_path: Path) -> None:
    with pytest.raises(SystemExit, match="--z KATALOG"):
        cli.main(["oidc-klucze", "przenies", "--z", str(tmp_path / "brak")])


def test_przenies_konta_bez_adresu_zrodla(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv(cli.ZMIENNA_ZRODLA, raising=False)
    assert cli.main(["przenies-konta"]) == 2
    assert cli.ZMIENNA_ZRODLA in capsys.readouterr().err


def test_przenosi_tylko_brakujace_i_pomija_obce_pliki(settings: Settings, katalog_nexusa: Path) -> None:
    pierwszy, drugi = sorted(katalog_nexusa.glob("*.pem"))
    (katalog_nexusa / "0-notatka.pem").write_text("nie klucz")
    settings.oidc_klucze_dir.mkdir(mode=0o700, parents=True)
    (settings.oidc_klucze_dir / pierwszy.name).write_bytes(pierwszy.read_bytes())
    assert klucze.magazyn(settings.oidc_klucze_dir).przyjmij(katalog_nexusa) == [drugi.stem]
    assert not (settings.oidc_klucze_dir / "0-notatka.pem").exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
