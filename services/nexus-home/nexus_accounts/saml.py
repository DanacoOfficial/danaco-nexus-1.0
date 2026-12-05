# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/saml.py
# Responsibility:   Implements saml.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja dostawcy tożsamości SAML 2.0 organizacji i metadane Home jako usługodawcy (SP).

Organizacja żyje w Nexusie; Home przechowuje jej dostawcę tożsamości pod identyfikatorem organizacji
(``models.sso.OrganizacjaSaml``), a zapis wolno administratorowi organizacji (rolę potwierdza Nexus).

Odbiór odpowiedzi SAML (``/saml/<organizacja>/acs``) jest wyłączony: wymaga weryfikacji podpisu XML
(kanonikalizacja i podpis), a Home nie ma do tego zatwierdzonej biblioteki. Konfiguracja i metadane są
gotowe, żeby administrator IT mógł skonfigurować dostawcę po swojej stronie.
Domeny organizacji nie są potwierdzane w DNS — to warunek włączenia logowania.
"""

from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any
from urllib.parse import urlsplit
from xml.sax.saxutils import quoteattr

from cryptography import x509
from cryptography.hazmat.primitives import serialization
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.sso import OrganizacjaSaml

MAX_DOMEN = 20
MAX_CERTYFIKATOW = 3
DOMENA = re.compile(r"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
ZWIAZANIE_POST = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
FORMAT_NAMEID = "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress"


class BladSaml(ValueError):
    """Niepoprawna konfiguracja dostawcy tożsamości."""


def adres_bazowy(settings: Settings) -> str:
    return settings.public_url.rstrip("/")


def entity_id(settings: Settings, organizacja: uuid.UUID) -> str:
    return f"{adres_bazowy(settings)}/saml/{organizacja}"


def adres_acs(settings: Settings, organizacja: uuid.UUID) -> str:
    return f"{entity_id(settings, organizacja)}/acs"


def adres_metadanych(settings: Settings, organizacja: uuid.UUID) -> str:
    return f"{entity_id(settings, organizacja)}/metadata"


def dane_uslugodawcy(settings: Settings, organizacja: uuid.UUID) -> dict[str, str]:
    """Wartości do wpisania po stronie dostawcy tożsamości organizacji."""
    return {
        "entity_id": entity_id(settings, organizacja),
        "adres_acs": adres_acs(settings, organizacja),
        "adres_metadanych": adres_metadanych(settings, organizacja),
        "format_nameid": FORMAT_NAMEID,
    }


def metadane_xml(settings: Settings, organizacja: uuid.UUID) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" '
        f"entityID={quoteattr(entity_id(settings, organizacja))}>"
        '<md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true" '
        'protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">'
        f"<md:NameIDFormat>{FORMAT_NAMEID}</md:NameIDFormat>"
        f'<md:AssertionConsumerService Binding="{ZWIAZANIE_POST}" '
        f'Location={quoteattr(adres_acs(settings, organizacja))} index="0" isDefault="true"/>'
        "</md:SPSSODescriptor></md:EntityDescriptor>"
    )


def _adres_https(wartosc: str, nazwa: str) -> str:
    adres = wartosc.strip()
    czesci = urlsplit(adres)
    if (
        len(adres) > 500
        or czesci.scheme != "https"
        or not czesci.hostname
        or czesci.username
        or czesci.fragment
    ):
        raise BladSaml(f"{nazwa}: podaj pełny adres zaczynający się od https://.")
    return adres


def normalizuj_certyfikat(pem: str) -> str:
    """Certyfikat podpisu dostawcy w PEM po sprawdzeniu, że się wczytuje i nie wygasł."""
    try:
        certyfikat = x509.load_pem_x509_certificate(pem.strip().encode("ascii"))
    except (ValueError, UnicodeEncodeError) as blad:
        raise BladSaml(
            "Certyfikat dostawcy jest nieczytelny. Wklej go w formacie PEM (-----BEGIN CERTIFICATE-----)."
        ) from blad
    if certyfikat.not_valid_after_utc < utcnow():
        raise BladSaml("Certyfikat dostawcy już wygasł. Wklej aktualny certyfikat podpisu.")
    return certyfikat.public_bytes(serialization.Encoding.PEM).decode("ascii")


def normalizuj_domeny(domeny: list[str]) -> list[str]:
    wynik = []
    for domena in domeny:
        oczyszczona = domena.strip().lower().lstrip("@")
        if not DOMENA.match(oczyszczona):
            raise BladSaml(f"„{domena.strip()}” nie jest poprawną domeną. Wpisz na przykład firma.pl.")
        if oczyszczona not in wynik:
            wynik.append(oczyszczona)
    if len(wynik) > MAX_DOMEN:
        raise BladSaml(f"Możesz podać najwyżej {MAX_DOMEN} domen.")
    return wynik


async def pobierz(session: AsyncSession, organizacja: uuid.UUID) -> OrganizacjaSaml | None:
    return await session.get(OrganizacjaSaml, organizacja)


async def zapisz(
    session: AsyncSession,
    organizacja: uuid.UUID,
    konto: uuid.UUID,
    *,
    idp_entity_id: str,
    idp_sso_url: str,
    certyfikaty: list[str],
    domeny: list[str],
    wlaczone: bool,
) -> OrganizacjaSaml:
    """Zapisuje dostawcę tożsamości organizacji po walidacji; domena należy najwyżej do jednej organizacji."""
    identyfikator = idp_entity_id.strip()
    if not identyfikator or len(identyfikator) > 500:
        raise BladSaml("Podaj identyfikator dostawcy tożsamości (Entity ID).")
    adres = _adres_https(idp_sso_url, "Adres logowania dostawcy")
    if not certyfikaty or len(certyfikaty) > MAX_CERTYFIKATOW:
        raise BladSaml(f"Podaj od 1 do {MAX_CERTYFIKATOW} certyfikatów podpisu dostawcy.")
    pem = [normalizuj_certyfikat(wartosc) for wartosc in certyfikaty]
    lista_domen = normalizuj_domeny(domeny)
    if wlaczone and not lista_domen:
        raise BladSaml("Aby włączyć logowanie, podaj co najmniej jedną domenę adresów e-mail organizacji.")
    for inna in (
        await session.scalars(select(OrganizacjaSaml).where(OrganizacjaSaml.organizacja_id != organizacja))
    ).all():
        zajete = sorted(set(lista_domen) & set(inna.domeny or []))
        if zajete:
            raise BladSaml(f"Domena {zajete[0]} jest już przypisana do innej organizacji.")
    teraz = utcnow()
    wpis = await session.get(OrganizacjaSaml, organizacja)
    if wpis is None:
        wpis = OrganizacjaSaml(organizacja_id=organizacja, created_at=teraz)
        session.add(wpis)
    wpis.idp_entity_id = identyfikator
    wpis.idp_sso_url = adres
    wpis.idp_certyfikaty = pem
    wpis.domeny = lista_domen
    wpis.wlaczone = wlaczone
    wpis.zmienil_konto = konto
    wpis.updated_at = teraz
    return wpis


async def usun(session: AsyncSession, organizacja: uuid.UUID) -> bool:
    wpis = await session.get(OrganizacjaSaml, organizacja)
    if wpis is None:
        return False
    await session.delete(wpis)
    return True


def opis(wpis: OrganizacjaSaml) -> dict[str, Any]:
    def koniec(pem: str) -> datetime:
        return x509.load_pem_x509_certificate(pem.encode("ascii")).not_valid_after_utc

    return {
        "idp_entity_id": wpis.idp_entity_id,
        "idp_sso_url": wpis.idp_sso_url,
        "certyfikaty": [
            {"pem": pem, "wygasa": koniec(pem).isoformat()} for pem in wpis.idp_certyfikaty or []
        ],
        "domeny": list(wpis.domeny or []),
        "wlaczone": wpis.wlaczone,
        "zmieniono": wpis.updated_at.isoformat(),
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
