# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_office_mail.py
# Responsibility:   Implements test_office_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy poczty: parsowanie wiadomości, klient IMAP/SMTP (atrapy), narzędzia agenta i API modułu."""

from __future__ import annotations

import email
import json
import socket
import uuid
from email.message import EmailMessage
from email.policy import default as default_policy
from pathlib import Path
from typing import Any

import httpx
import pytest
from conftest import ToolHarness
from fastapi.testclient import TestClient
from office_help import HEADERS, MailServer, api, biuro_settings, mail_server, raw_message  # noqa: F401

from nexus.api.modules import mail as poczta_api
from nexus.config import Settings
from nexus.mail import (
    MailClient,
    MailError,
    MailNotConfigured,
    UnknownAccount,
    build_message,
    host_publiczny,
    html_to_text,
    load_accounts,
    load_config,
    parse_message,
    reply_headers,
    send_message,
    sprawdz_serwer,
    utf7_decode,
    utf7_encode,
)
from nexus.tools import registry
from nexus.tools.base import ToolError


def call(harness: ToolHarness, name: str, /, **arguments: object):  # type: ignore[no-untyped-def]
    tool = registry.get(name)
    return tool.handler(harness.context(), tool.parse(arguments))


@pytest.fixture
def tool_harness(harness: ToolHarness, biuro_settings: Settings) -> ToolHarness:  # noqa: F811
    harness.settings = biuro_settings
    return harness


# --- funkcje pomocnicze ---


@pytest.mark.parametrize("name", ["Wysłane", "Kosz & spam", "Zażółć/gęślą", "INBOX", "Ðá"])
def test_utf7_roundtrip(name: str) -> None:
    encoded = utf7_encode(name)
    assert encoded.isascii()
    assert utf7_decode(encoded) == name


def test_utf7_known_value() -> None:
    assert utf7_encode("Wysłane") == "Wys&AUI-ane"
    assert utf7_decode("Elementy wys&AUI-ane") == "Elementy wysłane"


def test_parse_message_text_html_and_attachments() -> None:
    raw = raw_message(
        "Oferta – zażółć",
        body="Dzień dobry,\nw załączniku oferta.",
        html="<p>Dzień <b>dobry</b></p><script>alert(1)</script>",
        attachment=("oferta.pdf", b"%PDF-1.4 test"),
    )
    parsed = parse_message(raw)
    assert parsed["subject"] == "Oferta – zażółć"
    assert parsed["from"] == [{"name": "Jan Kowalski", "email": "jan@example.pl"}]
    assert parsed["text"].startswith("Dzień dobry")
    assert "<b>dobry</b>" in parsed["html"]
    assert [(a["name"], a["mime"], a["size"]) for a in parsed["attachments"]] == [
        ("oferta.pdf", "application/pdf", 13)
    ]
    assert parsed["date"].startswith("2026-09-18")


def test_html_to_text_skips_scripts() -> None:
    text = html_to_text("<html><head><style>p{}</style></head><p>Raz</p><script>x()</script><p>Dwa</p>")
    assert text == "Raz\n\nDwa"


def test_reply_headers_and_build_message(tmp_path: Path) -> None:
    original = parse_message(raw_message("Pytanie o termin", message_id="<abc@example.pl>"))
    headers = reply_headers(original)
    assert headers["subject"] == "Re: Pytanie o termin"
    assert headers["to"] == "Jan Kowalski <jan@example.pl>"
    assert reply_headers({**original, "subject": "RE: x"})["subject"] == "RE: x"
    settings_file = {"login": "biuro@danaco-group.pl", "password": "x", "name": "Biuro"}
    config = load_config_from(settings_file, tmp_path)
    message = build_message(
        config, [headers["to"]], headers["subject"], "Odpowiedź", in_reply_to=headers["in_reply_to"]
    )
    assert message["In-Reply-To"] == "<abc@example.pl>"
    assert message["From"] == "Biuro <biuro@danaco-group.pl>"
    assert message["Message-ID"].endswith("@danaco-group.pl>")
    with pytest.raises(MailError, match="Nieprawidłowy adres"):
        build_message(config, ["to nie adres"], "x", "y")
    # Koniec wiersza w temacie albo w identyfikatorze odpowiedzi nie tworzy nowego nagłówka.
    wstrzykniety = build_message(
        config, [headers["to"]], "Temat\r\nBcc: obcy@example.com", "x", in_reply_to="<a@b>\r\nX-Inny: 1"
    )
    assert wstrzykniety["Subject"] == "Temat Bcc: obcy@example.com"
    assert wstrzykniety["Bcc"] is None and wstrzykniety["X-Inny"] is None
    assert wstrzykniety["In-Reply-To"] == "<a@b> X-Inny: 1"


def load_config_from(data: dict[str, object], tmp: Path) -> object:
    path = tmp / "poczta.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return load_config(Settings(poczta_config_file=path, database_url="sqlite+aiosqlite:///:memory:"))


def test_load_config_errors(tmp_path: Path) -> None:
    settings = Settings(
        poczta_config_file=tmp_path / "brak.json", database_url="sqlite+aiosqlite:///:memory:"
    )
    with pytest.raises(MailNotConfigured, match="Dodaj konto w module Poczta"):
        load_config(settings)
    with pytest.raises(MailNotConfigured, match="loginu i hasła"):
        load_config_from({"login": "a@b.pl"}, tmp_path)
    with pytest.raises(MailNotConfigured, match="smtp_security"):
        load_config_from({"login": "a@b.pl", "password": "x", "smtp_security": "brak"}, tmp_path)
    config = load_config_from({"login": "a@b.pl", "password": "x", "smtp_security": "starttls"}, tmp_path)
    assert (config.smtp_port, config.address, config.imap_port) == (587, "a@b.pl", 993)  # type: ignore[attr-defined]
    assert "x" not in repr(config)


# --- klient IMAP na atrapie ---


def test_client_folders_list_read_search(mail_server: MailServer, biuro_settings: Settings) -> None:  # noqa: F811
    mail_server.add("INBOX", raw_message("Pierwsza"), {"\\Seen"})
    second = mail_server.add("INBOX", raw_message("Faktura żółta", body="Kwota 100 zł"))
    with MailClient(load_config(biuro_settings)) as client:
        folders = client.folders(with_counts=True)
        assert [(f["name"], f["role"], f["label"]) for f in folders] == [
            ("INBOX", "INBOX", "Odebrane"),
            ("Drafts", "\\Drafts", "Szkice"),
            ("Wysłane", "\\Sent", "Wysłane"),
        ]
        assert folders[0]["messages"] == 2 and folders[0]["unseen"] == 1
        listing = client.list_messages("INBOX", limit=1)
        assert listing["total"] == 2 and listing["more"] is True
        assert [m["subject"] for m in listing["messages"]] == ["Faktura żółta"]
        older = client.list_messages("INBOX", before_uid=second)
        assert [m["subject"] for m in older["messages"]] == ["Pierwsza"]
        found = client.search("INBOX", text="żółta")
        assert [m["uid"] for m in found["messages"]] == [second]
        assert client.list_messages("INBOX", unread_only=True)["total"] == 1
        message = client.read("INBOX", second, mark_seen=True)
        assert message["text"].strip() == "Kwota 100 zł"
    assert "\\Seen" in mail_server.boxes["INBOX"][1].flags
    with pytest.raises(MailError, match="Nie ma folderu"), MailClient(load_config(biuro_settings)) as client:
        client.list_messages("Brak")


def test_client_rejects_wrong_password(mail_server: MailServer, biuro_settings: Settings) -> None:  # noqa: F811
    mail_server.password = "inne"
    with pytest.raises(MailError, match="odrzucił login"), MailClient(load_config(biuro_settings)):
        pass


# --- narzędzia agenta ---


def test_mail_tools(mail_server: MailServer, tool_harness: ToolHarness, tmp_path: Path) -> None:  # noqa: F811
    uid = mail_server.add(
        "INBOX", raw_message("Zapytanie", body="Proszę o ofertę.", attachment=("plan.pdf", b"%PDF-1.4"))
    )
    listing = call(tool_harness, "mail_list")
    assert listing.data["messages"][0]["subject"] == "Zapytanie"
    assert {"name": "Drafts", "role": "\\Drafts"} in listing.data["folders"]
    read = call(tool_harness, "mail_read", uid=uid, import_attachments=True)
    assert read.data["text"].strip() == "Proszę o ofertę."
    assert [output.name for output in read.files] == ["plan.pdf"]
    assert read.files[0].path.read_bytes() == b"%PDF-1.4"
    assert mail_server.boxes["INBOX"][0].flags == set(), "agent czyta bez oznaczania jako przeczytane"

    draft = call(tool_harness, "mail_draft", reply_to_uid=uid, body="Dziękujemy, oferta w załączeniu.")
    assert draft.data["saved_in"] == "Drafts"
    saved = email.message_from_bytes(mail_server.boxes["Drafts"][0].raw, policy=default_policy)
    assert saved["Subject"] == "Re: Zapytanie" and saved["In-Reply-To"] == "<m1@example.pl>"
    assert "> Proszę o ofertę." in saved.get_body().get_content()
    assert mail_server.boxes["Drafts"][0].flags == {"\\Draft", "\\Seen"}

    attachment = tmp_path / "oferta.txt"
    attachment.write_text("Oferta", encoding="utf-8")
    file_id = tool_harness.add(attachment)
    pending = call(tool_harness, "mail_send", reply_to_uid=uid, body="Odpowiedź", file_ids=[file_id])
    assert mail_server.sent == [], "agent nie wysyła poczty"
    assert "Oczekujące" in pending.data["status"]
    uuid.UUID(pending.data["pending_id"])
    with pytest.raises(ToolError, match="adresata"):
        call(tool_harness, "mail_send", subject="Bez adresata", body="x")


def test_mail_tools_without_configuration(harness: ToolHarness, tmp_path: Path) -> None:
    harness.settings.poczta_config_file = tmp_path / "brak.json"
    with pytest.raises(ToolError, match="nie jest jeszcze podłączona"):
        call(harness, "mail_list")


# --- API modułu ---


def test_api_state_without_configuration(api: TestClient) -> None:  # noqa: F811
    assert api.get("/api/poczta/stan").json()["configured"] is False
    assert api.get("/api/poczta/foldery").status_code == 503


def test_api_read_and_attachment(api: TestClient, mail_server: MailServer) -> None:  # noqa: F811
    uid = mail_server.add(
        "INBOX",
        raw_message("Z obrazem", html='<p>Hej</p><img src="cid:logo">', attachment=("umowa.pdf", b"%PDF")),
    )
    state = api.get("/api/poczta/stan").json()
    assert state["configured"] is True
    assert (state["address"], state["name"]) == ("biuro@danaco-group.pl", "Biuro Danaco")
    assert [account["address"] for account in state["accounts"]] == ["biuro@danaco-group.pl"]
    folders = api.get("/api/poczta/foldery").json()
    assert folders[0]["unseen"] == 1
    listing = api.get("/api/poczta/wiadomosci", params={"folder": "INBOX"}).json()
    assert listing["messages"][0]["has_attachments"] is True
    message = api.get("/api/poczta/wiadomosc", params={"folder": "INBOX", "uid": uid}).json()
    assert message["html"].startswith("<p>Hej</p>")
    assert "\\Seen" in mail_server.boxes["INBOX"][0].flags
    index = message["attachments"][0]["index"]
    download = api.get("/api/poczta/zalacznik", params={"folder": "INBOX", "uid": uid, "index": index})
    assert download.content == b"%PDF"
    assert download.headers["content-type"] == "application/octet-stream"
    assert "umowa.pdf" in download.headers["content-disposition"]
    inline = api.get(
        "/api/poczta/zalacznik", params={"folder": "INBOX", "uid": uid, "index": index, "inline": 1}
    )
    assert inline.headers["content-type"] == "application/pdf"
    flag = api.post("/api/poczta/flaga", json={"folder": "INBOX", "uid": uid, "flag": "seen", "value": False})
    assert flag.status_code == 403, "zmiana stanu wymaga nagłówka CSRF"
    flag = api.post(
        "/api/poczta/flaga",
        json={"folder": "INBOX", "uid": uid, "flag": "seen", "value": False},
        headers=HEADERS,
    )
    assert flag.status_code == 200 and "\\Seen" not in mail_server.boxes["INBOX"][0].flags


def test_api_pending_send_flow(api: TestClient, mail_server: MailServer) -> None:  # noqa: F811
    uid = mail_server.add("INBOX", raw_message("Pytanie", message_id="<q@example.pl>"))
    created = api.post(
        "/api/poczta/oczekujace",
        json={
            "to": ["Jan <jan@example.pl>"],
            "subject": "Re: Pytanie",
            "body": "Szkic",
            "reply": {"folder": "INBOX", "uid": uid},
            "in_reply_to": "<q@example.pl>",
        },
        headers=HEADERS,
    )
    assert created.status_code == 201, created.text
    pending = created.json()
    assert pending["status"] == "pending" and pending["summary"].startswith("Do: Jan <jan@example.pl>")
    invalid = api.patch(f"/api/poczta/oczekujace/{pending['id']}", json={"to": ["zly"]}, headers=HEADERS)
    assert invalid.status_code == 422
    edited = api.patch(
        f"/api/poczta/oczekujace/{pending['id']}", json={"body": "Poprawiona treść"}, headers=HEADERS
    )
    assert edited.json()["payload"]["body"] == "Poprawiona treść"
    assert [item["id"] for item in api.get("/api/poczta/oczekujace").json()] == [pending["id"]]

    assert api.post(f"/api/poczta/wyslij/{pending['id']}").status_code == 403, "wysyłka wymaga CSRF"
    assert mail_server.sent == []
    mail_server.smtp_fail = True
    failed = api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS)
    assert failed.status_code == 502
    # Zerwane połączenie w trakcie wysyłania: wiadomość mogła wyjść, więc nie wraca do „pending”.
    niepewna = api.get("/api/poczta/oczekujace").json()[0]
    assert niepewna["status"] == "running" and niepewna["error"].startswith(poczta_api.WYSYLKA_NIEPEWNA)
    assert "Wysłanie nie powiodło się" in niepewna["error"]
    mail_server.smtp_fail = False
    bez_potwierdzenia = api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS)
    assert bez_potwierdzenia.status_code == 409 and "Wysłane" in bez_potwierdzenia.json()["detail"]
    assert mail_server.sent == []
    sent = api.post(
        f"/api/poczta/wyslij/{pending['id']}", params={"potwierdz_ponowienie": "true"}, headers=HEADERS
    )
    assert sent.status_code == 200, sent.text
    assert sent.json()["status"] == "done"
    assert len(mail_server.sent) == 1
    recipients, data = mail_server.sent[0]
    assert recipients == ["jan@example.pl"]
    message = email.message_from_bytes(data, policy=default_policy)
    assert message.get_body().get_content().strip() == "Poprawiona treść"
    assert message["In-Reply-To"] == "<q@example.pl>"
    assert len(mail_server.boxes["Wysłane"]) == 1, "kopia w folderze Wysłane"
    assert "\\Answered" in mail_server.boxes["INBOX"][0].flags
    again = api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS)
    assert again.status_code == 409 and len(mail_server.sent) == 1
    assert api.get("/api/poczta/oczekujace").json() == []
    history = api.get("/api/poczta/oczekujace", params={"all": 1}).json()
    assert history[0]["status"] == "done"


def test_api_pending_cancel_and_drafts(api: TestClient, mail_server: MailServer) -> None:  # noqa: F811
    pending = api.post(
        "/api/poczta/oczekujace", json={"to": ["a@example.pl"], "subject": "S", "body": "B"}, headers=HEADERS
    ).json()
    draft = api.post(f"/api/poczta/oczekujace/{pending['id']}/szkic", headers=HEADERS)
    assert draft.json() == {"ok": True, "folder": "Drafts"}
    assert len(mail_server.boxes["Drafts"]) == 1
    assert (
        api.delete(f"/api/poczta/oczekujace/{pending['id']}", headers=HEADERS).json()["status"] == "cancelled"
    )
    assert api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS).status_code == 409
    assert api.post(f"/api/poczta/wyslij/{uuid.uuid4()}", headers=HEADERS).status_code == 404
    assert mail_server.sent == []


def test_api_wysylka_odrzucona_przed_data_wraca_do_pending(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Błąd logowania SMTP to pewne niewysłanie — ponowienie nie wymaga potwierdzenia."""
    import smtplib

    pending = api.post(
        "/api/poczta/oczekujace", json={"to": ["a@example.pl"], "subject": "S", "body": "B"}, headers=HEADERS
    ).json()

    def odrzuc(*_args: Any, **_kwargs: Any) -> None:
        try:
            raise smtplib.SMTPAuthenticationError(535, b"zle haslo")
        except smtplib.SMTPAuthenticationError as error:
            raise MailError("Serwer SMTP odrzucił login lub hasło.") from error

    monkeypatch.setattr(poczta_api, "send_message", odrzuc)
    assert api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS).status_code == 502
    zapisana = api.get("/api/poczta/oczekujace").json()[0]
    assert zapisana["status"] == "pending" and "odrzucił login" in zapisana["error"]


def test_api_niepewna_wysylka_mozna_zamknac_bez_ponowienia(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
) -> None:
    pending = api.post(
        "/api/poczta/oczekujace", json={"to": ["a@example.pl"], "subject": "S", "body": "B"}, headers=HEADERS
    ).json()
    mail_server.smtp_fail = True
    assert api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS).status_code == 502
    zamknieta = api.delete(f"/api/poczta/oczekujace/{pending['id']}", headers=HEADERS)
    assert zamknieta.status_code == 200 and zamknieta.json()["status"] == "cancelled"
    assert api.get("/api/poczta/oczekujace").json() == []


def test_anulowana_wysylka_nie_wraca_do_pending(
    biuro_settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Wątek SMTP nie daje się przerwać — anulowanie żądania nie może zachęcić do ponownej wysyłki."""
    import asyncio
    import threading
    from types import SimpleNamespace

    from nexus import pending as oczekujace
    from nexus.db import ADMIN_OWNER, Database

    wystartowal = threading.Event()
    zwolnij = threading.Event()

    def blokujaca_wysylka(*_args: Any, **_kwargs: Any) -> None:
        wystartowal.set()
        zwolnij.wait(10)

    async def wlasciciel(_request: Any) -> uuid.UUID:
        return ADMIN_OWNER

    monkeypatch.setattr(poczta_api, "send_message", blokujaca_wysylka)
    monkeypatch.setattr(poczta_api, "_message", lambda *_args: (None, None))
    monkeypatch.setattr(poczta_api, "_wlasciciel", wlasciciel)

    async def scenariusz() -> tuple[str, str]:
        baza = Database(biuro_settings.database_url)
        try:
            stan_aplikacji = SimpleNamespace(database=baza, settings=biuro_settings)
            request = SimpleNamespace(app=SimpleNamespace(state=stan_aplikacji))
            dane = {"to": ["a@example.pl"], "subject": "S", "body": "B"}
            rekord = await oczekujace.create(baza, "mail", "S", dane, owner=ADMIN_OWNER)
            zadanie = asyncio.create_task(poczta_api.send(rekord.id, request, ADMIN_OWNER))  # type: ignore[arg-type]
            assert await asyncio.to_thread(wystartowal.wait, 10)
            zadanie.cancel()
            with pytest.raises(asyncio.CancelledError):
                await zadanie
            po = await oczekujace.get(baza, rekord.id, "mail", ADMIN_OWNER)
            assert po is not None
            return po.status, po.error
        finally:
            zwolnij.set()
            await baza.close()

    stan, blad = asyncio.run(scenariusz())
    assert stan == "running" and stan != "pending"
    assert blad.startswith(poczta_api.WYSYLKA_NIEPEWNA)


def test_api_reply_with_nexus_creates_conversation(api: TestClient, mail_server: MailServer) -> None:  # noqa: F811
    uid = mail_server.add("INBOX", raw_message("Rezerwacja pokoju"))
    response = api.post(
        "/api/poczta/odpowiedz-z-nexusem",
        json={"folder": "INBOX", "uid": uid, "instruction": "Potwierdź termin"},
        headers=HEADERS,
    )
    assert response.status_code == 200, response.text
    conversation = api.get(f"/api/conversations/{response.json()['conversation_id']}").json()
    assert conversation["title"] == "Odpowiedź: Rezerwacja pokoju"
    text = conversation["turns"][0]["text"]
    assert f"UID {uid}" in text and "mail_send" in text and "Potwierdź termin" in text


def test_remote_image_proxy(api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: F811
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/przekierowanie":
            return httpx.Response(302, headers={"location": "/logo.png"})
        if request.url.path == "/logo.png":
            return httpx.Response(200, content=b"\x89PNG", headers={"content-type": "image/png"})
        return httpx.Response(200, content=b"<html>", headers={"content-type": "text/html"})

    api.app.state.mail_image_transport = httpx.MockTransport(handler)
    assert api.get("/api/poczta/obraz", params={"url": "http://127.0.0.1/logo.png"}).status_code == 400
    assert api.get("/api/poczta/obraz", params={"url": "file:///etc/passwd"}).status_code == 400
    monkeypatch.setattr(poczta_api, "_public_host", lambda host, port: host == "obrazy.example.pl")
    assert (
        api.get("/api/poczta/obraz", params={"url": "https://obrazy.example.pl:8443/x.png"}).status_code
        == 400
    )
    image = api.get("/api/poczta/obraz", params={"url": "https://obrazy.example.pl/przekierowanie"})
    assert image.status_code == 200 and image.content == b"\x89PNG"
    assert image.headers["content-type"] == "image/png"
    page = api.get("/api/poczta/obraz", params={"url": "https://obrazy.example.pl/strona"})
    assert page.status_code == 404


def test_remote_image_laczy_sie_z_adresem_sprawdzonym_przy_polaczeniu(
    api: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """DNS rebinding: pierwsze sprawdzenie nazwy daje adres publiczny, połączenie – 127.0.0.1."""
    from nexus.research import web

    monkeypatch.setattr(poczta_api, "_public_host", lambda host, port: True)
    api.app.state.mail_image_transport = None
    zapytania: list[str] = []

    def rebinding(host: str, _port: int) -> list[str]:
        zapytania.append(host)
        return ["127.0.0.1"]

    api.app.state.mail_image_resolver = rebinding
    odp = api.get("/api/poczta/obraz", params={"url": "https://rebind.example.pl/logo.png"})
    assert odp.status_code == 400
    assert zapytania == ["rebind.example.pl"]

    # Nazwa, której resolver nie zna, to błąd pobierania (502), nie połączenie z czymkolwiek.
    def nieznana(host: str, _port: int) -> list[str]:
        raise web.FetchError(f"Nie można odnaleźć serwera {host}.")

    api.app.state.mail_image_resolver = nieznana
    odp = api.get("/api/poczta/obraz", params={"url": "https://brak.example.pl/logo.png"})
    assert odp.status_code == 502


def test_public_host_blocks_private_addresses() -> None:
    assert poczta_api._public_host("127.0.0.1", 80) is False
    assert poczta_api._public_host("10.1.2.3", 443) is False
    assert poczta_api._public_host("169.254.169.254", 80) is False
    assert poczta_api._public_host("nie-istnieje.invalid", 80) is False
    assert poczta_api._public_host("localhost", 993) is False
    assert poczta_api._public_host("10.0.0.1", 465) is False
    # Obrazy zdalne i serwery skrzynek sprawdza ta sama funkcja, co połączenia w nexus.mail.
    assert poczta_api._public_host is host_publiczny


# --- wiele kont i podpisy ---

SIGNATURE = "<table><tr><td><b>Dariusz Naharnowicz</b><br>Danaco Group</td></tr></table>"


def write_accounts(settings: Settings, password: str) -> None:
    """Plik z dwoma kontami (drugie domyślne, pierwsze z podpisem)."""
    common = {"password": password, "imap_host": "mail.test", "smtp_host": "mail.test"}
    Path(settings.poczta_config_file).write_text(
        json.dumps(
            {
                "default": "support@danaco-group.pl",
                "accounts": [
                    {"login": "dn@danaco-group.pl", "name": "Dariusz", "signature_html": SIGNATURE, **common},
                    {"login": "support@danaco-group.pl", "name": "Wsparcie", **common},
                ],
            }
        ),
        encoding="utf-8",
    )


def test_load_accounts_default_and_lookup(biuro_settings: Settings) -> None:  # noqa: F811
    write_accounts(biuro_settings, "x")
    accounts = load_accounts(biuro_settings)
    assert [a.address for a in accounts] == ["support@danaco-group.pl", "dn@danaco-group.pl"]
    assert load_config(biuro_settings).address == "support@danaco-group.pl"
    assert load_config(biuro_settings, "DN@danaco-group.pl").name == "Dariusz"
    with pytest.raises(UnknownAccount, match="Dostępne konta"):
        load_config(biuro_settings, "nieznane@danaco-group.pl")
    assert SIGNATURE not in repr(accounts[1])


def test_signature_goes_before_quote(biuro_settings: Settings) -> None:  # noqa: F811
    write_accounts(biuro_settings, "x")
    config = load_config(biuro_settings, "dn@danaco-group.pl")
    body = "Dzień dobry,\ndziękuję.\n\n2026-09-19 Jan napisał(a):\n> Pytanie"
    message = build_message(config, ["jan@example.pl"], "Re: Pytanie", body)
    text = message.get_body(preferencelist=("plain",)).get_content()
    html = message.get_body(preferencelist=("html",)).get_content()
    assert text.index("-- \nDariusz Naharnowicz") < text.index("> Pytanie")
    assert html.index(SIGNATURE) < html.index("&gt; Pytanie")
    assert "Dzień dobry,<br>" in html
    plain = build_message(config, ["jan@example.pl"], "S", "Treść", signature=False)
    assert plain.get_content_type() == "text/plain"


def test_mail_tools_multiple_accounts(
    mail_server: MailServer,  # noqa: F811
    tool_harness: ToolHarness,
    biuro_settings: Settings,  # noqa: F811
) -> None:
    write_accounts(biuro_settings, mail_server.password)
    uid = mail_server.add("INBOX", raw_message("Zapytanie"))
    everything = call(tool_harness, "mail_list", account="wszystkie")
    assert [box["account"] for box in everything.data["accounts"]] == [
        "support@danaco-group.pl",
        "dn@danaco-group.pl",
    ]
    single = call(tool_harness, "mail_list", account="dn@danaco-group.pl")
    assert single.data["account"] == "dn@danaco-group.pl"
    assert [a["account"] for a in single.data["accounts"]][0] == "support@danaco-group.pl"
    mail_server.logins.clear()
    pending = call(
        tool_harness, "mail_send", account="dn@danaco-group.pl", reply_to_uid=uid, body="Odpowiedź"
    )
    assert pending.data["account"] == "dn@danaco-group.pl"
    assert mail_server.logins == ["imap:dn@danaco-group.pl"]
    with pytest.raises(ToolError, match="Nie ma konta"):
        call(tool_harness, "mail_list", account="obce@example.pl")


def test_api_multiple_accounts_send_with_signature(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    write_accounts(biuro_settings, mail_server.password)
    state = api.get("/api/poczta/stan").json()
    assert [(a["address"], a["signature"]) for a in state["accounts"]] == [
        ("support@danaco-group.pl", False),
        ("dn@danaco-group.pl", True),
    ]
    assert api.get("/api/poczta/podpis", params={"konto": "dn@danaco-group.pl"}).text == SIGNATURE
    assert api.get("/api/poczta/foldery", params={"konto": "obce@example.pl"}).status_code == 404
    mail_server.logins.clear()
    api.get("/api/poczta/wiadomosci", params={"konto": "dn@danaco-group.pl"})
    assert mail_server.logins == ["imap:dn@danaco-group.pl"]
    pending = api.post(
        "/api/poczta/oczekujace",
        json={"account": "dn@danaco-group.pl", "to": ["a@example.pl"], "subject": "S", "body": "Treść"},
        headers=HEADERS,
    ).json()
    assert pending["summary"].startswith("Od: dn@danaco-group.pl")
    sent = api.post(f"/api/poczta/wyslij/{pending['id']}", headers=HEADERS)
    assert sent.status_code == 200, sent.text
    assert "smtp:dn@danaco-group.pl" in mail_server.logins
    message = email.message_from_bytes(mail_server.sent[0][1], policy=default_policy)
    assert message["From"] == "Dariusz <dn@danaco-group.pl>"
    assert SIGNATURE in message.get_body(preferencelist=("html",)).get_content()


# --- podłączanie skrzynki z poziomu aplikacji ---


KONTO = {
    "login": "biuro@danaco-group.pl",
    "haslo": "",
    "adres": "biuro@danaco-group.pl",
    "nazwa": "Biuro Danaco",
    "imap_host": "mail.test",
    "imap_port": 993,
    "smtp_host": "mail.test",
    "smtp_port": 465,
    "smtp_security": "ssl",
}


def test_api_podlacza_skrzynke_z_aplikacji(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    """Konto dodane przez moduł ma trafić do pliku z prawami 600 i od razu działać."""
    plik = Path(biuro_settings.poczta_config_file)
    plik.write_text("{}", encoding="utf-8")
    assert api.get("/api/poczta/stan").json()["configured"] is False

    dane = {**KONTO, "haslo": mail_server.password}
    zapis = api.post("/api/poczta/konta", json=dane, headers=HEADERS)
    assert zapis.status_code == 200, zapis.text
    assert zapis.json()["id"] == "biuro@danaco-group.pl"
    assert plik.stat().st_mode & 0o777 == 0o600, "plik z hasłem skrzynki nie może być czytelny dla innych"

    stan = api.get("/api/poczta/stan").json()
    assert stan["configured"] is True
    assert stan["address"] == "biuro@danaco-group.pl"


def test_api_odrzuca_bledne_haslo_i_nic_nie_zapisuje(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    plik = Path(biuro_settings.poczta_config_file)
    plik.write_text("{}", encoding="utf-8")
    odpowiedz = api.post("/api/poczta/konta", json={**KONTO, "haslo": "nie-to-haslo"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    assert "login" in odpowiedz.json()["detail"].lower() or "hasło" in odpowiedz.json()["detail"].lower()
    assert plik.read_text(encoding="utf-8") == "{}", "nieudane logowanie nie może nadpisać konfiguracji"


def test_api_sprawdza_polaczenie_bez_zapisu(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    plik = Path(biuro_settings.poczta_config_file)
    plik.write_text("{}", encoding="utf-8")
    wynik = api.post(
        "/api/poczta/konta/sprawdz", json={**KONTO, "haslo": mail_server.password}, headers=HEADERS
    )
    assert wynik.status_code == 200, wynik.text
    assert wynik.json()["imap"] is True and wynik.json()["smtp"] is True
    assert plik.read_text(encoding="utf-8") == "{}", "samo sprawdzenie niczego nie zapisuje"


def test_api_odlacza_skrzynke(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    assert api.get("/api/poczta/stan").json()["configured"] is True
    usuniecie = api.delete("/api/poczta/konta/biuro@danaco-group.pl", headers=HEADERS)
    assert usuniecie.status_code == 200, usuniecie.text
    assert usuniecie.json()["konta"] == 0
    assert api.get("/api/poczta/stan").json()["configured"] is False


def test_api_konta_wymagaja_naglowka_csrf(api: TestClient, mail_server: MailServer) -> None:  # noqa: F811
    assert api.post("/api/poczta/konta", json=KONTO).status_code == 403
    assert api.delete("/api/poczta/konta/biuro@danaco-group.pl").status_code == 403


# --- serwery skrzynek wyłącznie pod adresami publicznymi (plan W3c pkt 3) ---

ADRESY_NIEPUBLICZNE = ("127.0.0.1", "localhost", "10.0.0.1")
TRASY_KONT = ("/api/poczta/konta/sprawdz", "/api/poczta/konta")


@pytest.mark.parametrize("trasa", TRASY_KONT)
@pytest.mark.parametrize("host", ADRESY_NIEPUBLICZNE)
def test_konto_z_serwerem_niepublicznym_odrzucone_na_obu_trasach(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    trasa: str,
    host: str,
) -> None:
    """Atrapa serwera przyjęłaby każde połączenie, więc 400 bierze się wyłącznie z kontroli adresu."""
    plik = Path(biuro_settings.poczta_config_file)
    plik.write_text("{}", encoding="utf-8")
    for pola in ({"imap_host": host}, {"smtp_host": host}):
        odpowiedz = api.post(trasa, json={**KONTO, "haslo": mail_server.password, **pola}, headers=HEADERS)
        assert odpowiedz.status_code == 400, odpowiedz.text
        assert "publicznego adresu" in odpowiedz.json()["detail"]
    assert mail_server.logins == [], "z serwerem spoza internetu Nexus nie próbuje się nawet łączyć"
    assert plik.read_text(encoding="utf-8") == "{}"


@pytest.mark.parametrize("trasa", TRASY_KONT)
def test_konto_na_porcie_spoza_poczty_odrzucone(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    trasa: str,
) -> None:
    for pola in ({"imap_port": 8080}, {"smtp_port": 22}, {"imap_port": 6379}):
        odpowiedz = api.post(trasa, json={**KONTO, "haslo": mail_server.password, **pola}, headers=HEADERS)
        assert odpowiedz.status_code == 400, odpowiedz.text
        assert "nie jest portem poczty" in odpowiedz.json()["detail"]
    assert mail_server.logins == []


def test_zapisany_serwer_sprawdzany_przy_kazdym_polaczeniu(
    api: TestClient,  # noqa: F811
    mail_server: MailServer,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Nazwa sprawdzona przy zapisie może później wskazać sieć wewnętrzną — połączenie wtedy odpada."""
    assert api.get("/api/poczta/foldery").status_code == 200
    przed = list(mail_server.logins)
    atrapa_dns = socket.getaddrinfo

    def dns_po_zmianie(host: Any, port: Any, *args: Any, **kwargs: Any) -> Any:
        if host == "mail.test":
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.5", port))]
        return atrapa_dns(host, port, *args, **kwargs)

    monkeypatch.setattr(socket, "getaddrinfo", dns_po_zmianie)

    odpowiedz = api.get("/api/poczta/foldery")
    assert odpowiedz.status_code == 502
    assert "publicznego adresu" in odpowiedz.json()["detail"]
    wiadomosc = EmailMessage()
    wiadomosc["To"] = "klient@example.pl"
    wiadomosc.set_content("Treść")
    with pytest.raises(MailError, match="publicznego adresu"):
        send_message(load_config(biuro_settings), wiadomosc)
    assert mail_server.logins == przed and mail_server.sent == []


def test_skrzynki_nexusa_lacza_sie_z_publicznym_serwerem_poczty(monkeypatch: pytest.MonkeyPatch) -> None:
    """Skrzynki @nexus.mail.pl i konto noreply@ łączą się z mail.danaco-nexus.pl — adresem publicznym."""
    prawdziwe = socket.getaddrinfo

    def dns(host: Any, port: Any, *args: Any, **kwargs: Any) -> Any:
        if host == "mail.danaco-nexus.pl":
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", port))]
        return prawdziwe(host, port, *args, **kwargs)

    monkeypatch.setattr(socket, "getaddrinfo", dns)
    for port in (993, 143, 465, 587, 25):
        sprawdz_serwer("mail.danaco-nexus.pl", port)
    with pytest.raises(MailError, match="nie jest portem poczty"):
        sprawdz_serwer("mail.danaco-nexus.pl", 8080)
    with pytest.raises(MailError, match="publicznego adresu"):
        sprawdz_serwer("127.0.0.1", 465)


def test_polaczenie_z_poczta_idzie_na_adres_sprawdzony_w_dns(monkeypatch: pytest.MonkeyPatch) -> None:
    """Kolejna odpowiedź DNS (inny adres przy krótkim czasie życia) nie zmienia celu połączenia."""
    from nexus import mail

    for zmienna in ("HTTPS_PROXY", "https_proxy"):
        monkeypatch.delenv(zmienna, raising=False)
    odpowiedzi = iter(["93.184.216.34", "127.0.0.1", "127.0.0.1", "127.0.0.1"])

    def dns(host: Any, port: Any, *args: Any, **kwargs: Any) -> Any:
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (next(odpowiedzi), port))]

    polaczenia: list[str] = []

    def polacz(adres: tuple[str, int], *args: Any, **kwargs: Any) -> Any:
        polaczenia.append(adres[0])
        raise OSError("próba zakończona przed połączeniem")

    monkeypatch.setattr(socket, "getaddrinfo", dns)
    monkeypatch.setattr(socket, "create_connection", polacz)
    konfiguracja = mail.MailConfig(
        login="konto", password="haslo", address="konto@example.com", imap_host="poczta.example.com"
    )
    with pytest.raises(MailError), MailClient(konfiguracja):
        pass
    assert polaczenia == ["93.184.216.34"]

    odpowiedzi = iter(["93.184.216.34", "127.0.0.1", "127.0.0.1"])
    konfiguracja.smtp_host = "poczta.example.com"
    with pytest.raises(OSError):
        mail._polacz_smtp(konfiguracja, 5)
    assert polaczenia == ["93.184.216.34", "93.184.216.34"]

    odpowiedzi = iter(["93.184.216.34", "127.0.0.1", "127.0.0.1"])
    konfiguracja.smtp_security = "starttls"
    konfiguracja.smtp_port = 587
    with pytest.raises(OSError):
        mail._polacz_smtp(konfiguracja, 5)
    assert polaczenia == ["93.184.216.34", "93.184.216.34", "93.184.216.34"]


def _proxy_proby(odpowiedz: bytes) -> tuple[int, list[bytes]]:
    """Proxy na 127.0.0.1 przyjmujące jedno połączenie: zapisuje nagłówek żądania i odsyła ``odpowiedz``."""
    import threading

    serwer = socket.create_server(("127.0.0.1", 0))
    zadania: list[bytes] = []

    def obsluz() -> None:
        polaczenie, _ = serwer.accept()
        with polaczenie, serwer:
            naglowek = b""
            while not naglowek.endswith(b"\r\n\r\n"):
                naglowek += polaczenie.recv(1)
            zadania.append(naglowek)
            polaczenie.sendall(odpowiedz)

    threading.Thread(target=obsluz, daemon=True).start()
    return serwer.getsockname()[1], zadania


def test_smtp_idzie_przez_proxy_tylko_na_portach_grupy_smtp(monkeypatch: pytest.MonkeyPatch) -> None:
    """D18: ``HTTPS_PROXY`` obejmuje SMTP 465 i 587; ``NO_PROXY`` i port 25 idą bezpośrednio."""
    from nexus import mail

    for zmienna in ("HTTPS_PROXY", "https_proxy", "NO_PROXY", "no_proxy"):
        monkeypatch.delenv(zmienna, raising=False)
    assert mail.smtp_proxy("smtp.example.com", 587) is None

    monkeypatch.setenv("HTTPS_PROXY", "http://127.0.0.1:18482")
    monkeypatch.setenv("NO_PROXY", "localhost,127.0.0.1,danaco-nexus.pl,.danaco-nexus.pl")
    assert mail.smtp_proxy("smtp.example.com", 587) == ("127.0.0.1", 18482)
    assert mail.smtp_proxy("smtp.example.com", 465) == ("127.0.0.1", 18482)
    assert mail.smtp_proxy("smtp.example.com", 25) is None
    assert mail.smtp_proxy("mail.danaco-nexus.pl", 465) is None

    monkeypatch.setenv("HTTPS_PROXY", "socks5://127.0.0.1:1080")
    with pytest.raises(MailError, match="nie jest proxy HTTP"):
        mail.smtp_proxy("smtp.example.com", 587)


def test_tunel_connect_oddaje_powitanie_serwera_przyslane_razem_z_odpowiedzia_proxy(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from nexus import mail

    port, zadania = _proxy_proby(b"HTTP/1.1 200 Connection established\r\n\r\n220 smtp.example.com ESMTP\r\n")
    monkeypatch.setenv("HTTPS_PROXY", f"http://127.0.0.1:{port}")
    monkeypatch.delenv("NO_PROXY", raising=False)
    monkeypatch.delenv("no_proxy", raising=False)

    with mail._smtp_socket("smtp.example.com", ("93.184.216.34",), 587, 5, None) as gniazdo:
        assert gniazdo.recv(100).startswith(b"220 smtp.example.com")
    assert zadania == [b"CONNECT smtp.example.com:587 HTTP/1.1\r\nHost: smtp.example.com:587\r\n\r\n"]


def test_odmowa_proxy_konczy_wysylke_bez_polaczenia_bezposredniego(monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus import mail

    port, zadania = _proxy_proby(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n")
    monkeypatch.setenv("HTTPS_PROXY", f"http://127.0.0.1:{port}")
    monkeypatch.delenv("NO_PROXY", raising=False)
    monkeypatch.delenv("no_proxy", raising=False)
    prawdziwy_dns = socket.getaddrinfo

    def dns(host: Any, port: Any, *args: Any, **kwargs: Any) -> Any:
        if host != "smtp.example.com":
            return prawdziwy_dns(host, port, *args, **kwargs)
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", port))]

    monkeypatch.setattr(socket, "getaddrinfo", dns)
    konfiguracja = mail.MailConfig(
        login="konto", password="haslo", address="konto@example.com", smtp_host="smtp.example.com"
    )
    wiadomosc = EmailMessage()
    wiadomosc["To"] = "odbiorca@example.com"

    with pytest.raises(MailError, match="403 Forbidden"):
        mail.send_message(konfiguracja, wiadomosc, timeout=5)
    assert zadania == [b"CONNECT smtp.example.com:465 HTTP/1.1\r\nHost: smtp.example.com:465\r\n\r\n"]


def test_imap_na_porcie_143_podnosi_polaczenie_do_tls(monkeypatch: pytest.MonkeyPatch) -> None:
    """Port 143 to IMAP jawny z STARTTLS przed logowaniem; nieudane STARTTLS zamyka gniazdo."""
    import imaplib
    import ssl

    from nexus import mail

    zdarzenia: list[str] = []
    blad_imap = imaplib.IMAP4.error

    class Imap:
        error = blad_imap

        def __init__(self, host: str, port: int, timeout: float | None = None) -> None:
            self.host, self.port = host, port
            zdarzenia.append(f"polacz {host}:{port}")

        def starttls(self, ssl_context: ssl.SSLContext | None = None) -> None:
            zdarzenia.append("starttls")
            if self.host == "bez-tls.example.com":
                raise blad_imap("STARTTLS niedostępne")

        def shutdown(self) -> None:
            zdarzenia.append("zamknij")

    monkeypatch.setattr(imaplib, "IMAP4", Imap)
    kontekst = ssl.create_default_context()
    mail._imap_na_adres("poczta.example.com", ("93.184.216.34",), 143, kontekst, 5)
    assert zdarzenia == ["polacz poczta.example.com:143", "starttls"]
    with pytest.raises(blad_imap):
        mail._imap_na_adres("bez-tls.example.com", ("93.184.216.34",), 143, kontekst, 5)
    assert zdarzenia[-2:] == ["starttls", "zamknij"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
