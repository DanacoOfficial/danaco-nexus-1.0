"""Wysyłka korespondencji stałej: wiadomości konta, płatności i grupy (``nexus.portal.korespondencja``).

Domyślnie działa nadawca zapisujący w dzienniku aplikacji odbiorcę (adres zamaskowany), kod i temat
– instalacja bez skonfigurowanej poczty niczego nie wysyła, a treść z odsyłaczem (token odzyskania
hasła albo potwierdzenia adresu) nie trafia do dziennika, bo kto go czyta, przejąłby nim konto. Po ustawieniu
``NEXUS_PORTAL_MAIL_NADAWCA=smtp`` wiadomości idą przez konto SMTP (``nexus.mail``): konto systemowe
``NEXUS_PORTAL_MAIL_KONTO`` z osobnego pliku albo – bez tego ustawienia – domyślną skrzynkę
administratora. Wiadomość to ``multipart/alternative`` (tekst i HTML) z Reply-To do pomocy
i nagłówkami poczty automatycznej. Wiadomość przyjęta przez serwer SMTP zostawia w dzienniku wpis
z kodem, zamaskowanym odbiorcą i Message-ID (bez treści). Szczegóły: ``docs/portal/README.md``.
"""

from __future__ import annotations

import asyncio
import logging
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid, parseaddr
from pathlib import Path
from typing import Any, Protocol

from nexus.config import Settings
from nexus.logging_setup import bez_adresow, maskuj_adres, slad_bez_adresow
from nexus.portal import korespondencja
from nexus.portal.korespondencja import Wiadomosc
from nexus.portal.ustawienia import NADAWCA_SMTP, PortalSettings

logger = logging.getLogger("nexus.portal.poczta")

#: Plik konta systemowego, gdy ``NEXUS_PORTAL_MAIL_KONTO_PLIK`` jest pusty: obok pliku skrzynek
#: administratora, ale osobno od nich — moduł Poczta go nie czyta i nie pokazuje.
PLIK_KONTA_SYSTEMOWEGO = "poczta-systemowa.json"
#: Nazwa w polu nadawcy, gdy ``NEXUS_PORTAL_MAIL_FROM`` podaje sam adres.
NAZWA_NADAWCY = "Danaco Nexus"
DOMENA_DOMYSLNA = "danaco-nexus.pl"


class BladWysylki(RuntimeError):
    """Wiadomości nie udało się wysłać."""


class NadawcaPoczty(Protocol):
    """Interfejs nadawcy wiadomości portalu."""

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc, odpowiedz_do: str = "") -> None:
        """Wysyła wiadomość do jednego odbiorcy; ``odpowiedz_do`` zastępuje Reply-To z konfiguracji."""


class NadawcaDoDziennika:
    """Nadawca zastępczy: zapisuje w dzienniku kod, temat i zamaskowanego odbiorcę — bez treści."""

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc, odpowiedz_do: str = "") -> None:
        do_kogo = maskuj_adres(odbiorca)
        logger.info(
            "Poczta portalu (tylko dziennik, bez treści) do %s: %s [%s]",
            do_kogo,
            wiadomosc.temat,
            wiadomosc.kod,
        )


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


def naglowek_nadawcy(adres: str) -> str:
    """Pole From z nazwą produktu; nazwa podana w ``NEXUS_PORTAL_MAIL_FROM`` ma pierwszeństwo."""
    nazwa, samo = parseaddr(adres)
    return formataddr((nazwa or NAZWA_NADAWCY, samo or adres))


def zloz_wiadomosc(wiadomosc: Wiadomosc, odbiorca: str, nadawca_naglowek: str, reply_to: str) -> EmailMessage:
    """Wiadomość ``multipart/alternative`` z nagłówkami korespondencji automatycznej.

    ``Auto-Submitted`` i ``X-Auto-Response-Suppress`` zatrzymują autoodpowiedzi („poza biurem”),
    Reply-To kieruje odpowiedź do pomocy, a Message-ID pochodzi z domeny nadawcy.
    """
    domena = parseaddr(nadawca_naglowek)[1].rpartition("@")[2] or DOMENA_DOMYSLNA
    wynik = EmailMessage()
    wynik["From"] = nadawca_naglowek
    if reply_to:
        wynik["Reply-To"] = reply_to
    wynik["To"] = odbiorca
    wynik["Subject"] = wiadomosc.temat
    wynik["Date"] = formatdate(localtime=True)
    wynik["Message-ID"] = make_msgid(domain=domena)
    wynik["Auto-Submitted"] = "auto-generated"
    wynik["X-Auto-Response-Suppress"] = "All"
    wynik.set_content(wiadomosc.tekst)
    wynik.add_alternative(wiadomosc.html, subtype="html")
    # Po treści: ``set_content`` czyści nagłówki „Content-*”, a ten dotyczy całej wiadomości.
    wynik["Content-Language"] = "pl"
    return wynik


class NadawcaSmtp:
    """Nadawca korzystający z konta SMTP: systemowego z osobnego pliku albo skrzynki administratora.

    Kopertę wyznacza adres konta, nagłówek From — ``NEXUS_PORTAL_MAIL_FROM`` albo ten sam adres;
    dla DMARC oba muszą być w domenie konta (``rozjazd_dmarc``).
    """

    def __init__(
        self,
        settings: Settings,
        adres_nadawcy: str = "",
        konto: str = "",
        plik: Path | None = None,
        reply_to: str = "",
    ) -> None:
        self._settings = settings
        self._adres = adres_nadawcy
        self._konto = konto
        self._plik = plik
        self._reply_to = reply_to

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc, odpowiedz_do: str = "") -> None:
        from nexus import mail

        try:
            konto = mail.load_config(self._settings, self._konto, path=self._plik)
        except mail.MailError as error:
            raise BladWysylki(f"Poczta portalu nie jest skonfigurowana: {error}") from error
        od = naglowek_nadawcy(self._adres or konto.address)
        gotowa = zloz_wiadomosc(wiadomosc, odbiorca, od, odpowiedz_do or self._reply_to)
        try:
            mail.send_message(konto, gotowa, timeout=self._settings.poczta_timeout_s)
        except mail.MailError as error:
            raise BladWysylki(str(error)) from error
        # Ślad wiadomości przyjętej przez serwer poczty. Bez niego dziennik aplikacji milczał o
        # poczcie, która wyszła, i pytanie „czy potwierdzenie rejestracji w ogóle poszło” wymagało
        # dziennika serwera poczty. Message-ID łączy wpis z nagłówkami wiadomości u odbiorcy.
        logger.info(
            "Poczta portalu przekazana serwerowi SMTP kontem %s — do %s [%s], %s",
            maskuj_adres(konto.address),
            maskuj_adres(odbiorca),
            wiadomosc.kod,
            gotowa["Message-ID"],
        )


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
    return NadawcaSmtp(settings, portal.mail_from, portal.mail_konto, plik, portal.mail_reply_to)


def wyslij(settings: Settings, portal: PortalSettings, odbiorca: str, wiadomosc: Wiadomosc) -> None:
    """Wysyła wiadomość portalu; przy błędzie wysyłki dziennik dostaje temat, przyczynę i odbiorcę.

    Treści nie zapisujemy także tu — niesie jednorazowy odsyłacz. Klient, do którego wiadomość
    nie doszła, prosi o nowy odsyłacz; ostrzeżenie mówi, komu i dlaczego go nie wysłano. Adres
    odbiorcy (także powtórzony w komunikacie serwera SMTP) jest w dzienniku zamaskowany.
    """
    try:
        nadawca(settings, portal).wyslij(odbiorca, wiadomosc)
    except BladWysylki as error:
        logger.warning("Wysyłka poczty portalu nie powiodła się (%s).", bez_adresow(error))
        NadawcaDoDziennika().wyslij(odbiorca, wiadomosc)


async def wyslij_teraz(
    settings: Settings, portal: PortalSettings, odbiorca: str, kod: str, **zmienne: Any
) -> None:
    """Wiadomość wywołana żądaniem użytkownika — od razu, w wątku (nadawca SMTP jest synchroniczny)."""
    try:
        wiadomosc = korespondencja.zbuduj(kod, portal, email=odbiorca, **zmienne)
    except Exception as blad:  # noqa: BLE001 - operacja na koncie już się udała; brak wiadomości trafia do dziennika
        # Ślad wyjątku z zamaskowanymi adresami zamiast ``logger.exception``: komunikat błędu
        # może powtarzać zmienne szablonu, a wśród nich adres odbiorcy.
        do_kogo = maskuj_adres(odbiorca)
        logger.error("Wiadomość %s do %s nie daje się złożyć.\n%s", kod, do_kogo, slad_bez_adresow(blad))
        return
    await asyncio.to_thread(wyslij, settings, portal, odbiorca, wiadomosc)
