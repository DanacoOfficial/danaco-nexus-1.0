# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/captcha.py
# Responsibility:   Implements captcha.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola captcha Cloudflare Turnstile przy zakładaniu konta (i skrzynek w Nexus Mail).

Kontrola jest wyłączona, dopóki ``DANACO_NEXUS_1_HOME_TURNSTILE_KEY_SITES`` jest pusty. Po włączeniu brak
pliku
sekretu albo niedostępność usługi weryfikacji odrzuca żądanie (nie przepuszcza go): bez odpowiedzi Cloudflare
nie wiadomo, czy to człowiek.
"""

from __future__ import annotations

import logging
from pathlib import Path

import httpx

from nexus_home.config import Settings

ADRES_WERYFIKACJI = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
LIMIT_CZASU_S = 10.0
MAKS_ODPOWIEDZ = 2048

logger = logging.getLogger(__name__)


class BladCaptcha(ValueError):
    """Captcha niezaliczona albo niedostępna; komunikat jest przeznaczony dla klienta."""


def wlaczona(settings: Settings) -> bool:
    return bool(settings.turnstile_klucz_witryny.strip())


def _sekret(plik: Path) -> str:
    try:
        return plik.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


async def sprawdz(
    settings: Settings, odpowiedz: str, adres_ip: str, klient: httpx.AsyncClient | None = None
) -> None:
    """Rzuca ``BladCaptcha``, gdy kontrola jest włączona, a odpowiedź nie przeszła weryfikacji Cloudflare."""
    if not wlaczona(settings):
        return
    tekst = odpowiedz.strip()
    if not tekst or len(tekst) > MAKS_ODPOWIEDZ:
        raise BladCaptcha("Potwierdź, że nie jesteś robotem, i spróbuj ponownie.")
    sekret = _sekret(settings.turnstile_sekret_plik)
    if not sekret:
        logger.error("Turnstile: brak sekretu w %s — rejestracja odrzucana.", settings.turnstile_sekret_plik)
        raise BladCaptcha("Weryfikacja chwilowo nie działa. Spróbuj za kilka minut.")
    dane = {"secret": sekret, "response": tekst}
    if adres_ip and adres_ip != "?":
        dane["remoteip"] = adres_ip
    try:
        if klient is None:
            async with httpx.AsyncClient(timeout=LIMIT_CZASU_S) as wlasny:
                wynik = await wlasny.post(ADRES_WERYFIKACJI, data=dane)
        else:
            wynik = await klient.post(ADRES_WERYFIKACJI, data=dane)
        wynik.raise_for_status()
        zaliczona = wynik.json().get("success") is True
    except (httpx.HTTPError, ValueError) as blad:
        logger.error("Turnstile: weryfikacja nieudana (%s) — rejestracja odrzucana.", type(blad).__name__)
        raise BladCaptcha("Weryfikacja chwilowo nie działa. Spróbuj za kilka minut.") from blad
    if not zaliczona:
        raise BladCaptcha("Weryfikacja nie powiodła się. Odśwież stronę i spróbuj ponownie.")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
