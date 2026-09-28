"""Wysyłka poczty portalu (potwierdzenie adresu, odzyskiwanie hasła, zmiana hasła, usunięcie konta).

Domyślnie działa nadawca zapisujący w dzienniku aplikacji odbiorcę i temat – instalacja bez skonfigurowanej
poczty niczego nie wysyła, a treść z odsyłaczem (token odzyskania hasła albo potwierdzenia adresu) nie
trafia do dziennika, bo kto go czyta, przejąłby nim konto. Po ustawieniu ``NEXUS_PORTAL_MAIL_NADAWCA=smtp``
wiadomości idą przez konto SMTP (``nexus.mail``): konto systemowe ``NEXUS_PORTAL_MAIL_KONTO`` z osobnego
pliku albo – bez tego ustawienia – domyślną skrzynkę administratora. Szczegóły: ``docs/portal/README.md``.
"""

from __future__ import annotations

import logging
from email.message import EmailMessage
from email.utils import parseaddr
from pathlib import Path
from typing import Protocol

from nexus.config import Settings
from nexus.portal.ustawienia import NADAWCA_SMTP, PortalSettings

logger = logging.getLogger("nexus.portal.poczta")

#: Plik konta systemowego, gdy ``NEXUS_PORTAL_MAIL_KONTO_PLIK`` jest pusty: obok pliku skrzynek
#: administratora, ale osobno od nich — moduł Poczta go nie czyta i nie pokazuje.
PLIK_KONTA_SYSTEMOWEGO = "poczta-systemowa.json"


class BladWysylki(RuntimeError):
    """Wiadomości nie udało się wysłać."""


class NadawcaPoczty(Protocol):
    """Interfejs nadawcy wiadomości portalu."""

    def wyslij(self, odbiorca: str, temat: str, tresc: str) -> None:
        """Wysyła wiadomość tekstową do jednego odbiorcy."""


class NadawcaDoDziennika:
    """Nadawca zastępczy: zapisuje w dzienniku odbiorcę i temat zamiast wysyłać — bez treści."""

    def wyslij(self, odbiorca: str, temat: str, tresc: str) -> None:
        logger.info("Poczta portalu (tylko dziennik, bez treści) do %s: %s", odbiorca, temat)


def plik_konta(settings: Settings, portal: PortalSettings) -> Path | None:
    """Plik konta systemowego albo ``None``, gdy poczta portalu idzie skrzynką administratora.

    Konto systemowe (``noreply@danaco-nexus.pl``) nie trafia na listę skrzynek właściciela
    (``NEXUS_POCZTA_CONFIG_FILE``): tam stałoby się jego skrzynką w module Poczta, a jako domyślne
    zmieniłoby skrzynkę, z której pracują właściciel i jego agent. Ścieżka względna — w ``data_dir``.
    """
    if not portal.mail_konto:
        return None
    if portal.mail_konto_plik:
        plik = Path(portal.mail_konto_plik)
        return plik if plik.is_absolute() else settings.data_dir / plik
    from nexus import mail

    return mail.config_path(settings).parent / PLIK_KONTA_SYSTEMOWEGO


def konto_wysylki(settings: Settings, portal: PortalSettings) -> str:
    """Adres konta, którym wyśle nadawca SMTP, albo pusty napis, gdy takiego konta nie ma."""
    from nexus import mail

    try:
        return mail.load_config(settings, portal.mail_konto, path=plik_konta(settings, portal)).address
    except mail.MailError:
        return ""


def rozjazd_dmarc(portal: PortalSettings, adres_konta: str) -> str:
    """Opis rozjazdu domen nagłówka From i koperty albo pusty napis, gdy są zgodne.

    Kopertę wyznacza adres konta (``mail.send_message``), a nagłówek From —
    ``NEXUS_PORTAL_MAIL_FROM`` albo ten sam adres. W innej domenie SPF i podpis DKIM nie są
    zgodne z nagłówkiem, więc DMARC odbiorcy wiadomości nie przepuszcza.
    """
    naglowek = parseaddr(portal.mail_from)[1] or portal.mail_from
    if not naglowek or naglowek.rpartition("@")[2].lower() == adres_konta.rpartition("@")[2].lower():
        return ""
    return f"nagłówek From ({naglowek}) w innej domenie niż koperta ({adres_konta}) — DMARC nie przejdzie"


class NadawcaSmtp:
    """Nadawca korzystający z konta SMTP: systemowego z osobnego pliku albo skrzynki administratora.

    Kopertę wyznacza adres konta, nagłówek From — ``NEXUS_PORTAL_MAIL_FROM`` albo ten sam adres;
    dla DMARC oba muszą być w domenie konta (``rozjazd_dmarc``).
    """

    def __init__(
        self, settings: Settings, adres_nadawcy: str = "", konto: str = "", plik: Path | None = None
    ) -> None:
        self._settings = settings
        self._adres = adres_nadawcy
        self._konto = konto
        self._plik = plik

    def wyslij(self, odbiorca: str, temat: str, tresc: str) -> None:
        from nexus import mail

        try:
            konto = mail.load_config(self._settings, self._konto, path=self._plik)
        except mail.MailError as error:
            raise BladWysylki(f"Poczta portalu nie jest skonfigurowana: {error}") from error
        wiadomosc = EmailMessage()
        wiadomosc["From"] = self._adres or konto.address
        wiadomosc["To"] = odbiorca
        wiadomosc["Subject"] = temat
        wiadomosc.set_content(tresc)
        try:
            mail.send_message(konto, wiadomosc, timeout=self._settings.poczta_timeout_s)
        except mail.MailError as error:
            raise BladWysylki(str(error)) from error


def nadawca(settings: Settings, portal: PortalSettings) -> NadawcaPoczty:
    """Nadawca wskazany konfiguracją; przy braku poczty wraca do zapisu w dzienniku.

    Konto systemowe bez swojego pliku nie przechodzi na skrzynkę administratora — poczta
    systemowa nie wychodzi wtedy z prywatnej skrzynki właściciela, tylko trafia do dziennika.
    """
    if portal.mail_sender != NADAWCA_SMTP:
        return NadawcaDoDziennika()
    plik = plik_konta(settings, portal)
    if not konto_wysylki(settings, portal):
        brak = f"konta {portal.mail_konto} nie ma w pliku {plik}" if plik else "brak skrzynki administratora"
        logger.warning("Wybrano nadawcę SMTP, ale poczta aplikacji nie jest skonfigurowana (%s).", brak)
        return NadawcaDoDziennika()
    return NadawcaSmtp(settings, portal.mail_from, portal.mail_konto, plik)


def tresc_odzyskiwania(adres_resetu: str, minuty: int) -> tuple[str, str]:
    """Temat i treść wiadomości z odsyłaczem do ustawienia nowego hasła."""
    temat = "Danaco Nexus – ustawienie nowego hasła"
    tresc = (
        "Otrzymaliśmy prośbę o ustawienie nowego hasła do konta w portalu Danaco Nexus.\n\n"
        f"Odsyłacz jest ważny {minuty} minut i działa tylko raz:\n{adres_resetu}\n\n"
        "Jeżeli prośba nie pochodzi od Ciebie, zignoruj tę wiadomość – hasło pozostanie bez zmian."
    )
    return temat, tresc


def tresc_potwierdzenia_adresu(adres_potwierdzenia: str, godziny: int) -> tuple[str, str]:
    """Temat i treść wiadomości z odsyłaczem potwierdzającym adres konta."""
    temat = "Danaco Nexus – potwierdź adres e-mail"
    tresc = (
        "Dziękujemy za założenie konta w portalu Danaco Nexus. Konto działa od razu; potwierdź\n"
        "adres, abyśmy mieli pewność, że wiadomości o koncie trafiają do Ciebie.\n\n"
        f"Odsyłacz jest ważny {godziny} godzin i działa tylko raz:\n{adres_potwierdzenia}\n\n"
        "Jeżeli konta nie zakładałeś, zignoruj tę wiadomość."
    )
    return temat, tresc


def tresc_zmiany_hasla(adres_konta: str) -> tuple[str, str]:
    """Powiadomienie o zmianie hasła – klient widzi zmianę, której sam nie zlecił."""
    temat = "Danaco Nexus – hasło zostało zmienione"
    tresc = (
        "Hasło do konta w portalu Danaco Nexus zostało właśnie zmienione. Wszystkie sesje tego\n"
        "konta zostały zakończone – zaloguj się nowym hasłem.\n\n"
        f"Jeżeli zmiana nie pochodzi od Ciebie, natychmiast ustaw nowe hasło pod adresem:\n{adres_konta}"
    )
    return temat, tresc


def tresc_usuniecia_konta() -> tuple[str, str]:
    """Potwierdzenie usunięcia konta klienta."""
    temat = "Danaco Nexus – konto zostało usunięte"
    tresc = (
        "Konto w portalu Danaco Nexus zostało usunięte razem z danymi profilu i sesjami.\n"
        "Operacji nie da się cofnąć – aby wrócić, załóż konto od nowa.\n\n"
        "Jeżeli usunięcie nie pochodzi od Ciebie, napisz do nas przez formularz kontaktowy."
    )
    return temat, tresc


def wyslij(settings: Settings, portal: PortalSettings, odbiorca: str, temat: str, tresc: str) -> None:
    """Wysyła wiadomość portalu; przy błędzie wysyłki dziennik dostaje odbiorcę, temat i przyczynę.

    Treści nie zapisujemy także tu — niesie jednorazowy odsyłacz. Klient, do którego wiadomość
    nie doszła, prosi o nowy odsyłacz; ostrzeżenie mówi, komu i dlaczego go nie wysłano.
    """
    try:
        nadawca(settings, portal).wyslij(odbiorca, temat, tresc)
    except BladWysylki as error:
        logger.warning("Wysyłka poczty portalu nie powiodła się (%s).", error)
        NadawcaDoDziennika().wyslij(odbiorca, temat, tresc)
