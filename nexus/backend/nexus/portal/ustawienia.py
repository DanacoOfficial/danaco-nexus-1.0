"""Konfiguracja portalu ze zmiennych środowiskowych ``NEXUS_PORTAL_*``.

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

PREFIX = "NEXUS_PORTAL_"
NADAWCA_DZIENNIK = "dziennik"
NADAWCA_SMTP = "smtp"
#: Odpowiedź na wiadomość automatyczną trafia do ludzi, a nie do skrzynki noreply@.
REPLY_TO_DOMYSLNY = "Pomoc Danaco Nexus <support@danaco-nexus.pl>"
POMOC_DOMYSLNA = "support@danaco-nexus.pl"
#: Firma usługodawcy — ta sama, którą podają dokumenty prawne (``frontend/src/portal/tresc-prawna.ts``).
FIRMA_DOMYSLNA = "Danaco Holding Group Sp. z o.o."


def _text(name: str, default: str = "") -> str:
    return os.environ.get(PREFIX + name, default).strip()


def _number(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = _text(name)
    if not raw.lstrip("-").isdigit():
        return default
    return max(minimum, min(maximum, int(raw)))


def _flag(name: str, default: bool) -> bool:
    raw = _text(name).lower()
    if raw in {"1", "tak", "true", "wlaczona", "włączona"}:
        return True
    if raw in {"0", "nie", "false", "wylaczona", "wyłączona"}:
        return False
    return default


@dataclass(frozen=True)
class PortalSettings:
    """Ustawienia portalu odczytane ze środowiska."""

    public_url: str
    mail_sender: str
    mail_from: str
    # Konto systemowe (np. noreply@danaco-nexus.pl) i jego plik; puste konto = domyślna skrzynka
    # administratora, jak przed własnym serwerem poczty (``nexus.portal.poczta_portalu``).
    mail_konto: str
    mail_konto_plik: str
    reset_ttl_minutes: int
    session_days: int
    registration_open: bool
    login_attempts: int
    reset_attempts: int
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
    # Po ilu dniach od odpowiedzi obsłużone zgłoszenie znika z bazy (okres CZ-4, decyzja D41);
    # 0 = zgłoszenia zostają (bez decyzji niczego nie kasujemy).
    kontakt_przechowanie_dni: int = 0
    # Wymóg akceptacji regulaminu przy rejestracji (``nexus.portal.zgody``). Domyślnie wyłączony:
    # brzmienie pola czeka na przegląd prawny (docs/zgodnosc/PROJEKT-1.4.md).
    zgoda_regulaminu: bool = False
    # Wiadomości aktywacyjne (``nexus.portal.cykl_zycia``): pierwszy krok w powitaniu, przypomnienia
    # po 24 i 72 godzinach bez zadania, bilans pracy przed końcem okresu próbnego. Domyślnie
    # wyłączone: treści czekają na akceptację właściciela.
    poczta_aktywacyjna: bool = False

    @property
    def base_url(self) -> str:
        """Adres bazowy bez ukośnika na końcu (mapa witryny, kanał Atom, odsyłacze w poczcie)."""
        return self.public_url.rstrip("/")

    @property
    def email_pomocy(self) -> str:
        """Adres pomocy podawany w treści wiadomości — ten sam, co w Reply-To."""
        return parseaddr(self.mail_reply_to)[1] or POMOC_DOMYSLNA

    @property
    def kontakt_zespol(self) -> str:
        """Adres, na który idzie powiadomienie o zgłoszeniu z formularza kontaktowego."""
        return parseaddr(self.kontakt_zespol_adres)[1] or self.email_pomocy


def portal_settings(settings: Settings) -> PortalSettings:
    """Ustawienia portalu; adres publiczny dziedziczony z ``NEXUS_PUBLIC_URL``, gdy brak własnego."""
    sender = _text("MAIL_NADAWCA", NADAWCA_DZIENNIK).lower()
    return PortalSettings(
        public_url=_text("PUBLIC_URL") or settings.public_url or "https://danaco-nexus.pl",
        mail_sender=sender if sender in {NADAWCA_DZIENNIK, NADAWCA_SMTP} else NADAWCA_DZIENNIK,
        mail_from=_text("MAIL_FROM"),
        mail_konto=_text("MAIL_KONTO").lower(),
        mail_konto_plik=_text("MAIL_KONTO_PLIK"),
        reset_ttl_minutes=_number("RESET_TTL_MINUTES", 30, 5, 240),
        session_days=_number("SESSION_DAYS", 14, 1, 90),
        registration_open=_flag("REJESTRACJA", True),
        login_attempts=_number("LOGIN_PROBY_15MIN", 8, 1, 100),
        reset_attempts=_number("RESET_PROBY_15MIN", 5, 1, 100),
        contact_attempts=_number("KONTAKT_PROBY_15MIN", 5, 1, 100),
        mail_reply_to=_text("MAIL_REPLY_TO", REPLY_TO_DOMYSLNY),
        firma_nazwa=_text("FIRMA_NAZWA") or FIRMA_DOMYSLNA,
        firma_adres=_text("FIRMA_ADRES"),
        firma_rejestr=_text("FIRMA_REJESTR"),
        kontakt_zespol_adres=_text("KONTAKT_ZESPOL"),
        kontakt_czas_odpowiedzi=_text("KONTAKT_CZAS_ODPOWIEDZI"),
        kontakt_przechowanie_dni=_number("KONTAKT_PRZECHOWANIE_DNI", 0, 0, 3650),
        zgoda_regulaminu=_flag("ZGODA_REGULAMINU", False),
        poczta_aktywacyjna=_flag("POCZTA_AKTYWACYJNA", False),
    )
