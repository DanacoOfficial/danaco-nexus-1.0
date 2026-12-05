# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/reauthentication.py
# Responsibility:   Implements reauthentication.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Znacznik wymuszonego ponownego logowania w adresie ``/oauth/authorize``.

``prompt=login``, ``max_age`` i ``acr_values`` kierują użytkownika na ``/login`` z adresem powrotu do
``/oauth/authorize``. Powrót nie może znów wymusić logowania w pętli, więc zapytanie wznawiane niesie
znacznik ``wymus_od`` z chwilą żądania: sesja założona od tej chwili spełnia ponowne logowanie. Znacznik jest
podpisany kluczem wystawcy, bo inaczej użytkownik zdjąłby wymóg klienta, wpisując dowolną dawną datę.
"""

from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timedelta

from cryptography.hazmat.primitives import serialization

from nexus_accounts.oidc.keys import magazyn
from nexus_home.config import Settings

PARAMETR = "wymus_od"
WAZNOSC = timedelta(minutes=30)


def _klucz_podpisu(settings: Settings) -> bytes:
    prywatny = magazyn(settings.oidc_klucze_dir).aktywny().prywatny
    der = prywatny.private_bytes(
        serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )
    return hashlib.sha256(b"oidc-wymus-od|" + der).digest()


def _podpis(settings: Settings, chwila: int) -> str:
    return hmac.new(_klucz_podpisu(settings), str(chwila).encode("ascii"), hashlib.sha256).hexdigest()[:32]


def znacznik(settings: Settings, teraz: datetime) -> str:
    chwila = int(teraz.timestamp())
    return f"{chwila}.{_podpis(settings, chwila)}"


def chwila_z_znacznika(settings: Settings, wartosc: str, teraz: datetime) -> datetime | None:
    """Chwila z poprawnego, niewygasłego znacznika; ``None`` dla braku, zmienionego albo przeterminowanego."""
    liczba, kropka, podpis = wartosc.partition(".")
    if not kropka or not liczba.isascii() or not liczba.isdigit() or len(liczba) > 12:
        return None
    chwila = int(liczba)
    if not hmac.compare_digest(podpis, _podpis(settings, chwila)):
        return None
    moment = datetime.fromtimestamp(chwila, tz=teraz.tzinfo)
    return moment if teraz - WAZNOSC <= moment <= teraz + timedelta(minutes=1) else None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
