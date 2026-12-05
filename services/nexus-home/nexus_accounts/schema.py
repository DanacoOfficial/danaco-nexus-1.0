# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/schema.py
# Responsibility:   Implements schema.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Podział tabel między bazę programu kont (``nexus_accounts``) a bazę Nexus Home (``nexus_home``).

Modele leżą we wspólnym ``nexus_home.db.Base``; baza programu kont dostaje tabele z ``ACCOUNT_TABLES``,
baza Home tabele z ``HOME_TABLES``. ``administracja_czynnosci`` jest w obu: każdy program zapisuje własne
czynności administratora. Nowa tabela musi trafić do jednej z list (test ``test_accounts_database.py``).
"""

from __future__ import annotations

from sqlalchemy import MetaData

from nexus_home.db import Base
from nexus_home.models import extra_columns

ACCOUNT_TABLES = (
    "administracja_czynnosci",
    "dziennik_bezpieczenstwa",
    "oidc_kody",
    "oidc_urzadzenia",
    "poczta_kolejka",
    "portal_proby_logowania",
    "portal_users",
    "portal_wyzwania_logowania",
    "rezerwacje_nazw",
    "sso_powiazania",
    "sso_przebiegi",
    "sso_saml_organizacje",
    "sync_usuniecia_kont",
    "wylogowania_zaplecza",
    "zdarzenia_aplikacji",
    "oidc_rodziny",
    "portal_email_confirmations",
    "portal_klucze_dostepu",
    "portal_kody_zapasowe",
    "portal_password_resets",
    "portal_sessions",
    "portal_totp",
    "portal_zgody",
    "portal_zmiany_adresu",
    "portal_znane_urzadzenia",
    "oidc_refresh",
)
HOME_TABLES = (
    "administracja_czynnosci",
    "lejek_zdarzenia",
    "platnosci_faktury",
    "platnosci_kredyty",
    "platnosci_kredyty_ruchy",
    "platnosci_kupony",
    "platnosci_parametry_marzy",
    "platnosci_plany",
    "platnosci_subskrypcje",
    "platnosci_zdarzenia",
)


def accounts_metadata() -> MetaData:
    """Metadane tabel bazy programu kont (kopie tabel modeli, kolejność tworzenia z kluczami obcymi)."""
    extra_columns()
    metadane = MetaData()
    for nazwa in ACCOUNT_TABLES:
        Base.metadata.tables[nazwa].to_metadata(metadane)
    return metadane

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
