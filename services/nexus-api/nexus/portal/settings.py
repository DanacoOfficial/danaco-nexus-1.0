# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/settings.py
# Responsibility:   Implements settings.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja portalu ze zmiennych środowiskowych ``DANACO_NEXUS_1_PORTAL_*``.

Ustawienia aplikacji (``nexus.config.Settings``) są wspólne dla API i procesu roboczego; portal
czyta własne zmienne bezpośrednio ze środowiska, żeby nie zmieniać tamtej klasy. Wartości są
odczytywane przy każdym wywołaniu – restart procesu nie jest potrzebny po zmianie środowiska
tylko wtedy, gdy zmienną ustawia menedżer usług przed startem.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from email.utils import parseaddr

from nexus.config import Settings

PREFIX = "DANACO_NEXUS_1_PORTAL_"
NADAWCA_DZIENNIK = "dziennik"
NADAWCA_SMTP = "smtp"
#: Odpowiedź na wiadomość automatyczną trafia do ludzi, a nie do skrzynki noreply@.
REPLY_TO_DOMYSLNY = "Pomoc Danaco Nexus <support@danaco-nexus.pl>"
POMOC_DOMYSLNA = "support@danaco-nexus.pl"
#: Adres kanoniczny strony produktu i portalu (umowa planów platformy); host ``app.`` jest poza indeksem.
ADRES_STRONY = "https://nexus.danaco-nexus.pl"
#: Adres aplikacji (ekrany za logowaniem, moduły); odsyłacze do nich w wiadomościach portalu idą na ten host.
ADRES_APLIKACJI = "https://app.danaco-nexus.pl"
#: Firma usługodawcy — ta sama, którą podają dokumenty prawne platformy w Nexus Home.
FIRMA_DOMYSLNA = "Danaco Holding Group Sp. z o.o."


def _text(name: str, default: str = "") -> str:
    return os.environ.get(PREFIX + name, default).strip()


def _number(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = _text(name)
    if not raw.lstrip("-").isdigit():
        return default
    return max(minimum, min(maximum, int(raw)))


@dataclass(frozen=True)
class PortalSettings:
    """Ustawienia portalu odczytane ze środowiska."""

    public_url: str
    mail_sender: str
    mail_from: str
    # Konto systemowe (na przykład noreply@danaco-nexus.pl) i jego plik; puste konto = domyślna skrzynka
    # administratora, jak przed własnym serwerem poczty (``nexus.portal.mail_portal``).
    mail_konto: str
    mail_konto_plik: str
    contact_attempts: int
    # Nagłówek Reply-To wiadomości portalu; pusty = bez nagłówka.
    mail_reply_to: str = REPLY_TO_DOMYSLNY
    # Dane spółki do stopki wiadomości (art. 206 KSH). Pusty adres albo rejestr = wiersz pominięty.
    firma_nazwa: str = FIRMA_DOMYSLNA
    firma_adres: str = ""
    firma_rejestr: str = ""
    # Formularz kontaktowy: adres zespołu dla powiadomień (pusty = adres pomocy) i deklarowany
    # czas odpowiedzi w potwierdzeniu dla nadawcy (pusty = bez obietnicy terminu).
    kontakt_zespol_adres: str = ""
    kontakt_czas_odpowiedzi: str = ""
    # Po ilu dniach od odpowiedzi obsłużone zgłoszenie znika z bazy (okres z rejestru czynności);
    # 0 = zgłoszenia zostają (bez decyzji niczego nie kasujemy).
    kontakt_przechowanie_dni: int = 0
    # Adres aplikacji (``DANACO_NEXUS_1_PUBLIC_URL``); odsyłacze do modułów i panelu w wiadomościach.
    app_url: str = ADRES_APLIKACJI

    @property
    def base_url(self) -> str:
        """Adres bazowy bez ukośnika na końcu (mapa witryny, kanał Atom, odsyłacze w poczcie)."""
        return self.public_url.rstrip("/")

    @property
    def adres_aplikacji(self) -> str:
        """Adres aplikacji bez ukośnika na końcu (odsyłacze do modułów i panelu administratora)."""
        return self.app_url.rstrip("/")

    @property
    def email_pomocy(self) -> str:
        """Adres pomocy podawany w treści wiadomości — ten sam, co w Reply-To."""
        return parseaddr(self.mail_reply_to)[1] or POMOC_DOMYSLNA

    @property
    def kontakt_zespol(self) -> str:
        """Adres, na który idzie powiadomienie o zgłoszeniu z formularza kontaktowego."""
        return parseaddr(self.kontakt_zespol_adres)[1] or self.email_pomocy


def portal_settings(settings: Settings) -> PortalSettings:
    """Ustawienia portalu; adres publiczny z ``DANACO_NEXUS_1_PORTAL_PUBLIC_URL``, domyślnie ``ADRES_STRONY``.

    ``DANACO_NEXUS_1_PUBLIC_URL`` to adres aplikacji (``app.``), więc strona i portal go nie dziedziczą.
    """
    sender = _text("MAIL_SENDER", NADAWCA_DZIENNIK).lower()
    return PortalSettings(
        public_url=_text("PUBLIC_URL") or ADRES_STRONY,
        mail_sender=sender if sender in {NADAWCA_DZIENNIK, NADAWCA_SMTP} else NADAWCA_DZIENNIK,
        mail_from=_text("MAIL_FROM"),
        mail_konto=_text("MAIL_ACCOUNT").lower(),
        mail_konto_plik=_text("MAIL_ACCOUNT_FILE"),
        contact_attempts=_number("CONTACT_ATTEMPTS_15MIN", 5, 1, 100),
        mail_reply_to=_text("MAIL_REPLY_TO", REPLY_TO_DOMYSLNY),
        firma_nazwa=_text("COMPANY_NAME") or FIRMA_DOMYSLNA,
        firma_adres=_text("COMPANY_ADDRESS"),
        firma_rejestr=_text("COMPANY_REGISTRY"),
        kontakt_zespol_adres=_text("CONTACT_TEAM"),
        kontakt_czas_odpowiedzi=_text("CONTACT_TIME_REPLIES"),
        kontakt_przechowanie_dni=_number("CONTACT_RETENTION_DAYS", 0, 0, 3650),
        app_url=settings.public_url.strip().rstrip("/") or ADRES_APLIKACJI,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
