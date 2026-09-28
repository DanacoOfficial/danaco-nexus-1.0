"""Wiadomość powitalna w nowej skrzynce — z wyraźną informacją, że adres kończy się na domenie Nexusa.

Obca firma ma domenę ``nexus.pl`` z działającą pocztą. Kto poda znajomym „jan@nexus.pl”,
zamiast „jan@nexus.mail.pl”, straci korespondencję na rzecz obcej skrzynki — dlatego pierwsza
wiadomość mówi o tym wprost. Wiadomość trafia do Odebranych przez IMAP (``APPEND``) hasłem
skrzynki: nie przechodzi przez SMTP, więc nie zależy od dostarczalności ani od poczty portalu.
"""

from __future__ import annotations

from email.message import EmailMessage
from email.utils import formatdate, make_msgid
from html import escape

from nexus.config import Settings
from nexus.mail import MailClient, MailConfig
from nexus.skrzynki.adresy import DOMENA_OBCA

NADAWCA = "Danaco Nexus <noreply@danaco-nexus.pl>"


def tresc_powitania(
    adres: str, serwer: str, imap_port: int, smtp_port: int, karencja_dni: int
) -> EmailMessage:
    """Wiadomość powitalna dla skrzynki ``adres`` (tekst i HTML)."""
    nazwa, _, domena = adres.partition("@")
    pomylka = f"{nazwa}@{DOMENA_OBCA}"
    akapity = [
        "Dzień dobry,",
        f"Twoja skrzynka w Nexusie działa. Jej adres to:\n\n    {adres}",
        f"Zwróć uwagę na końcówkę: adres kończy się na @{domena} — nie na @{DOMENA_OBCA}. "
        f"Domena {DOMENA_OBCA} należy do innej firmy: wiadomości wysłane na {pomylka} "
        "nie trafią do Ciebie. Podając adres, kopiuj go w całości "
        "(Poczta → Skrzynki i ustawienia → „Kopiuj”).",
        "Skrzynka jest już podłączona w module Poczta. Aby czytać ją w programie pocztowym albo "
        "w telefonie, utwórz w tym samym miejscu hasło aplikacji i wpisz: "
        f"serwer {serwer}, IMAP port {imap_port} (SSL/TLS), SMTP port {smtp_port} (SSL/TLS), "
        "login — pełny adres skrzynki.",
        "Skrzynka działa, dopóki trwa opłacony plan. Po jego zakończeniu przestaje przyjmować "
        f"i wysyłać pocztę, a treść jest dostępna do odczytu i eksportu przez {karencja_dni} dni; "
        "potem zostaje usunięta, a adres nie wraca do użytku.",
        "Zespół Danaco Nexus",
    ]
    wiadomosc = EmailMessage()
    wiadomosc["From"] = NADAWCA
    wiadomosc["To"] = adres
    wiadomosc["Subject"] = f"Twój adres: {adres} (kończy się na @{domena})"
    wiadomosc["Date"] = formatdate(localtime=False)
    wiadomosc["Message-ID"] = make_msgid(domain="danaco-nexus.pl")
    wiadomosc.set_content("\n\n".join(akapity) + "\n")
    html = "".join(f"<p>{escape(akapit)}</p>" for akapit in akapity[:1])
    html += (
        f"<p>Twoja skrzynka w Nexusie działa. Jej adres to:</p>"
        f'<p style="font-size:20px;font-family:monospace"><strong>{escape(adres)}</strong></p>'
    )
    html += "".join(f"<p>{escape(akapit)}</p>" for akapit in akapity[2:])
    wiadomosc.add_alternative(html, subtype="html")
    return wiadomosc


def dostarcz_powitanie(settings: Settings, konto: MailConfig, karencja_dni: int = 30) -> None:
    """Wkłada wiadomość powitalną do Odebranych nowej skrzynki (IMAP ``APPEND``)."""
    wiadomosc = tresc_powitania(
        konto.address, konto.imap_host, konto.imap_port, konto.smtp_port, karencja_dni
    )
    with MailClient(konto, settings.poczta_timeout_s) as klient:
        klient.append("INBOX", wiadomosc, "")
