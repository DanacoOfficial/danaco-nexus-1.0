# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_saml.py
# Responsibility:   Implements test_saml.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""SAML organizacji: konfiguracja dostawcy tożsamości przez administratora i metadane usługodawcy."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from xml.etree import ElementTree

import httpx
import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient

from nexus_accounts import saml
from nexus_home.api.app import create_app
from nexus_home.config import Settings

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
NEXUS = "http://nexus.test"
ORGANIZACJA = str(uuid.uuid4())
ADRES_STRONY = "https://test.danaco-nexus.pl"
ADRES_SSO = "https://idp.firma.example/saml/sso"


def certyfikat(dni_waznosci: int = 365) -> str:
    klucz = ec.generate_private_key(ec.SECP256R1())
    nazwa = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "idp.firma.example")])
    teraz = datetime.now(UTC)
    certyfikat_x509 = (
        x509.CertificateBuilder()
        .subject_name(nazwa)
        .issuer_name(nazwa)
        .public_key(klucz.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(teraz - timedelta(days=400))
        .not_valid_after(teraz + timedelta(days=dni_waznosci))
        .sign(klucz, hashes.SHA256())
    )
    return certyfikat_x509.public_bytes(serialization.Encoding.PEM).decode("ascii")


class AtrapaNexusa:
    def __init__(self) -> None:
        self.organizacja: dict[str, Any] | None = {
            "id": ORGANIZACJA,
            "nazwa": "Firma",
            "moja_rola": "administrator",
        }

    def __call__(self, zadanie: httpx.Request) -> httpx.Response:
        assert zadanie.url.path.endswith("/organization")
        return httpx.Response(200, json={"organizacja": self.organizacja})


@pytest.fixture
def nexus() -> AtrapaNexusa:
    return AtrapaNexusa()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    (tmp_path / "sekret").write_text("sekret-nexusa-testowy-0123456789abcdef\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=ADRES_STRONY,
        nexus_url=NEXUS,
        nexus_sekret_plik=tmp_path / "sekret",
    )


@pytest.fixture
def client(settings: Settings, nexus: AtrapaNexusa) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url=ADRES_STRONY) as klient:
        klient.app.state.nexus_transport = httpx.MockTransport(nexus)
        klient.post(
            "/api/account/registration",
            json={"email": "admin@firma.example", "password": HASLO, "zgoda": True},
            headers=HEADERS,
        )
        yield klient


def konfiguracja(**zmiany: Any) -> dict[str, Any]:
    return {
        "idp_entity_id": "https://idp.firma.example/entity",
        "idp_sso_url": ADRES_SSO,
        "certyfikaty": [certyfikat()],
        "domeny": ["Firma.example"],
        "wlaczone": True,
        **zmiany,
    }


def zapisz(client: TestClient, **zmiany: Any) -> httpx.Response:
    return client.put("/api/account/organization/sso-saml", json=konfiguracja(**zmiany), headers=HEADERS)


def test_konfiguracja_wymaga_sesji(settings: Settings) -> None:
    with TestClient(create_app(settings, dzienniki=False)) as bez_sesji:
        assert bez_sesji.get("/api/account/organization/sso-saml").status_code == 401


def test_pusta_konfiguracja_pokazuje_dane_uslugodawcy(client: TestClient) -> None:
    dane = client.get("/api/account/organization/sso-saml").json()
    assert dane["konfiguracja"] is None
    assert dane["uslugodawca"]["entity_id"] == f"{ADRES_STRONY}/saml/{ORGANIZACJA}"
    assert dane["uslugodawca"]["adres_acs"].endswith("/acs")


def test_administrator_zapisuje_odczytuje_i_usuwa_konfiguracje(client: TestClient) -> None:
    odpowiedz = zapisz(client)
    assert odpowiedz.status_code == 200, odpowiedz.text
    zapisana = client.get("/api/account/organization/sso-saml").json()["konfiguracja"]
    assert zapisana["domeny"] == ["firma.example"] and zapisana["wlaczone"] is True
    assert zapisana["idp_sso_url"] == ADRES_SSO and len(zapisana["certyfikaty"]) == 1

    assert client.delete("/api/account/organization/sso-saml", headers=HEADERS).status_code == 200
    assert client.get("/api/account/organization/sso-saml").json()["konfiguracja"] is None
    assert client.delete("/api/account/organization/sso-saml", headers=HEADERS).status_code == 404


def test_ponowny_zapis_zastepuje_konfiguracje(client: TestClient) -> None:
    zapisz(client)
    zapisz(client, domeny=["inna.example"], wlaczone=False)
    zapisana = client.get("/api/account/organization/sso-saml").json()["konfiguracja"]
    assert zapisana["domeny"] == ["inna.example"] and zapisana["wlaczone"] is False


def test_czlonek_bez_roli_administratora_i_konto_bez_organizacji_nie_zapisuja(
    client: TestClient, nexus: AtrapaNexusa
) -> None:
    nexus.organizacja = {"id": ORGANIZACJA, "nazwa": "Firma", "moja_rola": "czlonek"}
    assert zapisz(client).status_code == 403
    nexus.organizacja = None
    assert zapisz(client).status_code == 404
    assert client.delete("/api/account/organization/sso-saml", headers=HEADERS).status_code == 404


def test_odczyt_bez_organizacji_albo_roli_administratora_mowi_niedostepne(
    client: TestClient, nexus: AtrapaNexusa
) -> None:
    """Panel konta czyta sekcję przy każdym wejściu: zwykłe konto dostaje 200 bez błędu w konsoli."""
    nexus.organizacja = {"id": ORGANIZACJA, "nazwa": "Firma", "moja_rola": "czlonek"}
    czlonek = client.get("/api/account/organization/sso-saml")
    assert czlonek.status_code == 200 and czlonek.json()["dostepne"] is False
    assert "uslugodawca" not in czlonek.json()
    nexus.organizacja = None
    bez_organizacji = client.get("/api/account/organization/sso-saml")
    assert bez_organizacji.status_code == 200 and bez_organizacji.json()["dostepne"] is False
    assert bez_organizacji.headers["cache-control"] == "no-store"


def test_bez_skonfigurowanego_nexusa_odczyt_mowi_wylaczone_a_zapis_daje_503(tmp_path: Path) -> None:
    """Etap bez Nexusa: panel dostaje 200 z ``wylaczone`` i ukrywa sekcję; zapis nadal odmawia kodem 503."""
    ustawienia = Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=ADRES_STRONY,
        nexus_url="",
    )
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=ADRES_STRONY) as klient:
        klient.post(
            "/api/account/registration",
            json={"email": "admin@firma.example", "password": HASLO, "zgoda": True},
            headers=HEADERS,
        )
        odczyt = klient.get("/api/account/organization/sso-saml")
        assert odczyt.status_code == 200 and odczyt.json()["wylaczone"] is True
        assert zapisz(klient).status_code == 503


@pytest.mark.parametrize(
    ("zmiana", "fragment"),
    [
        ({"idp_sso_url": "http://idp.firma.example/sso"}, "https://"),
        ({"idp_sso_url": "https://uzytkownik@idp.firma.example/sso"}, "https://"),
        ({"idp_entity_id": "  "}, "Entity ID"),
        ({"certyfikaty": ["to nie jest certyfikat"]}, "nieczytelny"),
        ({"certyfikaty": []}, "certyfikat"),
        ({"domeny": ["nie domena"]}, "domen"),
        ({"domeny": []}, "co najmniej jedną domenę"),
    ],
)
def test_niepoprawna_konfiguracja_jest_odrzucana(
    zmiana: dict[str, Any], fragment: str, client: TestClient
) -> None:
    odpowiedz = zapisz(client, **zmiana)
    assert odpowiedz.status_code == 422 and fragment in str(odpowiedz.json()), odpowiedz.text


def test_wygasly_certyfikat_jest_odrzucany(client: TestClient) -> None:
    odpowiedz = zapisz(client, certyfikaty=[certyfikat(dni_waznosci=-1)])
    assert odpowiedz.status_code == 422 and "wygasł" in odpowiedz.json()["detail"]


def test_domena_nalezy_do_jednej_organizacji(
    client: TestClient, nexus: AtrapaNexusa, settings: Settings
) -> None:
    assert zapisz(client).status_code == 200
    inna = TestClient(client.app, base_url=ADRES_STRONY)
    inna.post(
        "/api/account/registration",
        json={"email": "druga@inna.example", "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    nexus.organizacja = {"id": str(uuid.uuid4()), "nazwa": "Inna", "moja_rola": "administrator"}
    odpowiedz = inna.put("/api/account/organization/sso-saml", json=konfiguracja(), headers=HEADERS)
    assert odpowiedz.status_code == 422 and "firma.example" in odpowiedz.json()["detail"]


def test_metadane_uslugodawcy_sa_poprawnym_xml_z_adresami_etapu(client: TestClient) -> None:
    odpowiedz = client.get(f"/saml/{ORGANIZACJA}/metadata")
    assert odpowiedz.status_code == 200 and "xml" in odpowiedz.headers["content-type"]
    korzen = ElementTree.fromstring(odpowiedz.text)
    assert korzen.attrib["entityID"] == f"{ADRES_STRONY}/saml/{ORGANIZACJA}"
    acs = next(element for element in korzen.iter() if element.tag.endswith("AssertionConsumerService"))
    assert acs.attrib["Location"] == f"{ADRES_STRONY}/saml/{ORGANIZACJA}/acs"
    assert acs.attrib["Binding"] == saml.ZWIAZANIE_POST


def test_odbior_odpowiedzi_saml_jest_wylaczony(client: TestClient) -> None:
    odpowiedz = client.post(f"/saml/{ORGANIZACJA}/acs", data={"SAMLResponse": "x"})
    assert odpowiedz.status_code == 503

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
