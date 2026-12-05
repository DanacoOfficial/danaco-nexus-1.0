# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0001_schema_initial.py
# Responsibility:   Implements 0001_schema_initial.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Schemat początkowy: wszystkie tabele usługi z chwili wprowadzenia migracji.

Rewizja przyjmuje obie bazy, które dziś istnieją: pustą (zakłada wszystkie tabele z indeksami)
i założoną dawnym ``create_all`` z ``ALTER TABLE`` przy starcie (nie rusza istniejących tabel,
dopisuje tylko kolumny, których w nich brakuje). Dzięki temu pusta baza i kopia produkcyjna
dochodzą do tej samej rewizji jednym poleceniem, bez ręcznego ustawiania rewizji.

Indeksów istniejących tabel rewizja nie dotyka: brakujące zakłada osobno ``nexus-cli schemat
--indeksy`` (``CONCURRENTLY``, bez blokady zapisu). Kolumny dopisywane do starych tabel mają
wartości domyślne po stronie bazy (jak dawny ``ALTER TABLE``); tabele zakładane od zera ich nie
mają, bo wartości domyślne ustawia aplikacja.

Wycofanie tej rewizji usuwa wszystkie tabele usługi razem z danymi — wyłącznie dla baz próbnych;
``downgrade()`` odmawia, dopóki nie ustawiono ``NEXUS_ZGODA_NA_USUNIECIE_TABEL=1``.
"""

from __future__ import annotations

import os
from typing import Any

import sqlalchemy as sa
from alembic import context, op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

JSON = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
ID = sa.BigInteger().with_variant(sa.Integer(), "sqlite")
CZAS = sa.DateTime(timezone=True)
WLASCICIEL_ADMINISTRATORA = "00000000-0000-0000-0000-0000000000a1"
ZMIENNA_ZGODY_NA_USUNIECIE_TABEL = "NEXUS_ZGODA_NA_USUNIECIE_TABEL"


def _wlasciciel() -> sa.Column[Any]:
    # Rozmowy, pliki i klucze sprzed podziału na konta należą do administratora serwera.
    return sa.Column(
        "owner_id", sa.Uuid(), nullable=False, server_default=sa.text(f"'{WLASCICIEL_ADMINISTRATORA}'")
    )


def _kolumny_dopisane() -> list[tuple[str, sa.Column[Any]]]:
    """Kolumny, które dawny ``create_schema`` dopisywał do już istniejących tabel."""
    pusty_tekst = sa.text("''")
    return [
        ("conversations", sa.Column("meta", JSON, nullable=False, server_default=sa.text("'{}'"))),
        *((tabela, _wlasciciel()) for tabela in ("conversations", "files", "sessions", "device_tokens")),
        *((tabela, _wlasciciel()) for tabela in ("push_subscriptions", "biuro_oczekujace")),
        ("research_collections", _wlasciciel()),
        ("device_tokens", sa.Column("sesja_hash", sa.String(length=64), nullable=True)),
        ("runs", sa.Column("powod_konca", sa.String(length=30), nullable=True)),
        ("runs", sa.Column("wznowienia", sa.Integer(), nullable=False, server_default=sa.text("0"))),
        ("conversations", sa.Column("incognito", sa.Boolean(), nullable=False, server_default=sa.false())),
        ("sessions", sa.Column("home_refresh", sa.Text(), nullable=False, server_default=pusty_tekst)),
        ("sessions", sa.Column("home_id_token", sa.Text(), nullable=False, server_default=pusty_tekst)),
        ("sessions", sa.Column("home_sprawdzono_at", CZAS, nullable=True)),
        ("sessions", sa.Column("home_odswiezanie_at", CZAS, nullable=True)),
        ("konta_home", sa.Column("uslugi", JSON, nullable=True)),
        ("konta_home", sa.Column("krotnosc_agenta", sa.Integer(), nullable=True)),
        ("oidc_hasla_chmury", sa.Column("widziane_at", CZAS, nullable=True)),
        ("portal_messages", sa.Column("odpowiedziano_at", CZAS, nullable=True)),
        (
            "portal_messages",
            sa.Column("kategoria", sa.String(length=40), nullable=False, server_default=pusty_tekst),
        ),
        ("files", sa.Column("katalog_id", sa.Uuid(), nullable=True)),
        ("files", sa.Column("tytul", sa.String(length=300), nullable=False, server_default=pusty_tekst)),
    ]


def _dopisz_brakujace_kolumny(istniejace: set[str]) -> None:
    if not istniejace:
        return
    inspektor = sa.inspect(op.get_bind())
    for tabela, kolumna in _kolumny_dopisane():
        if tabela in istniejace and kolumna.name not in {k["name"] for k in inspektor.get_columns(tabela)}:
            op.add_column(tabela, kolumna)


def upgrade() -> None:
    # Tryb offline (``--sql``) nie ma bazy do obejrzenia: wypisuje instrukcje dla pustej bazy.
    istniejace = set() if context.is_offline_mode() else set(sa.inspect(op.get_bind()).get_table_names())
    if "agenci_uzytkownika" not in istniejace:
        op.create_table(
            "agenci_uzytkownika",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("nazwa", sa.String(length=80), nullable=False),
            sa.Column("opis", sa.String(length=300), nullable=False),
            sa.Column("instrukcja", sa.Text(), nullable=False),
            sa.Column("tryb", sa.String(length=20), nullable=False),
            sa.Column("projekt", sa.String(length=120), nullable=False),
            sa.Column("ikona", sa.String(length=40), nullable=False),
            sa.Column("uruchomienia", sa.Integer(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_agenci_uzytkownika_owner_id"), "agenci_uzytkownika", ["owner_id"], unique=False
        )
    if "biuro_oczekujace" not in istniejace:
        op.create_table(
            "biuro_oczekujace",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("kind", sa.String(length=30), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("summary", sa.String(length=300), nullable=False),
            sa.Column("payload", JSON, nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=True),
            sa.Column("error", sa.Text(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_biuro_oczekujace_kind"), "biuro_oczekujace", ["kind"], unique=False)
        op.create_index(op.f("ix_biuro_oczekujace_owner_id"), "biuro_oczekujace", ["owner_id"], unique=False)
        op.create_index(op.f("ix_biuro_oczekujace_status"), "biuro_oczekujace", ["status"], unique=False)
    if "conversations" not in istniejace:
        op.create_table(
            "conversations",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("claude_session_id", sa.String(length=64), nullable=True),
            sa.Column("meta", JSON, nullable=False),
            sa.Column("incognito", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_conversations_owner_id"), "conversations", ["owner_id"], unique=False)
    if "device_tokens" not in istniejace:
        op.create_table(
            "device_tokens",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("kind", sa.String(length=20), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("last_used_at", CZAS, nullable=True),
            sa.Column("revoked", sa.Boolean(), nullable=False),
            sa.Column("sesja_hash", sa.String(length=64), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_device_tokens_owner_id"), "device_tokens", ["owner_id"], unique=False)
        op.create_index(op.f("ix_device_tokens_token_hash"), "device_tokens", ["token_hash"], unique=True)
    if "konta_home" not in istniejace:
        op.create_table(
            "konta_home",
            sa.Column("sub", sa.Uuid(), nullable=False),
            sa.Column("email", sa.String(length=320), nullable=False),
            sa.Column("nazwa", sa.String(length=200), nullable=False),
            sa.Column("plan", sa.String(length=40), nullable=False),
            sa.Column("aktywne", sa.Boolean(), nullable=False),
            sa.Column("grupa_id", sa.Uuid(), nullable=True),
            sa.Column("rola", sa.String(length=20), nullable=False),
            sa.Column("uslugi", JSON, nullable=True),
            sa.Column("krotnosc_agenta", sa.Integer(), nullable=True),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("sprawdzono_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("sub"),
        )
        op.create_index(op.f("ix_konta_home_grupa_id"), "konta_home", ["grupa_id"], unique=False)
        op.create_index(op.f("ix_konta_home_utworzone_at"), "konta_home", ["utworzone_at"], unique=False)
    if "lejek_zdarzenia" not in istniejace:
        op.create_table(
            "lejek_zdarzenia",
            sa.Column("id", ID, autoincrement=True, nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("zdarzenie", sa.String(length=40), nullable=False),
            sa.Column("chwila", CZAS, nullable=False),
            sa.Column("szczegoly", JSON, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_lejek_zdarzenia_chwila"), "lejek_zdarzenia", ["chwila"], unique=False)
        op.create_index(
            "ix_lejek_zdarzenia_konto_zdarzenie", "lejek_zdarzenia", ["konto_id", "zdarzenie"], unique=False
        )
    if "lejek_zrodla_wejscia" not in istniejace:
        op.create_table(
            "lejek_zrodla_wejscia",
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("utm_source", sa.String(length=100), nullable=False),
            sa.Column("utm_medium", sa.String(length=100), nullable=False),
            sa.Column("utm_campaign", sa.String(length=100), nullable=False),
            sa.Column("utm_content", sa.String(length=100), nullable=False),
            sa.Column("utm_term", sa.String(length=100), nullable=False),
            sa.Column("strona_wejscia", sa.String(length=200), nullable=False),
            sa.Column("domena_odsylajaca", sa.String(length=253), nullable=False),
            sa.Column("wezwanie", sa.String(length=60), nullable=False),
            sa.Column("zapisane_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("konto_id"),
        )
    if "logowania_home" not in istniejace:
        op.create_table(
            "logowania_home",
            sa.Column("stan_hash", sa.String(length=64), nullable=False),
            sa.Column("weryfikator", sa.Text(), nullable=False),
            sa.Column("nonce", sa.String(length=100), nullable=False),
            sa.Column("dalej", sa.String(length=500), nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("stan_hash"),
        )
        op.create_index(op.f("ix_logowania_home_wygasa_at"), "logowania_home", ["wygasa_at"], unique=False)
    if "obciazenia_home" not in istniejace:
        op.create_table(
            "obciazenia_home",
            sa.Column("klucz", sa.String(length=120), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("kredyty", sa.Integer(), nullable=False),
            sa.Column("opis", sa.String(length=200), nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=True),
            sa.Column("narzedzia_do", sa.Integer(), nullable=True),
            sa.Column("szczegoly", JSON, nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("zaksiegowane_at", CZAS, nullable=True),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("nastepna_at", CZAS, nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.PrimaryKeyConstraint("klucz"),
        )
        op.create_index(op.f("ix_obciazenia_home_owner_id"), "obciazenia_home", ["owner_id"], unique=False)
        op.create_index(op.f("ix_obciazenia_home_run_id"), "obciazenia_home", ["run_id"], unique=False)
        op.create_index(
            op.f("ix_obciazenia_home_zaksiegowane_at"), "obciazenia_home", ["zaksiegowane_at"], unique=False
        )
    if "oidc_hasla_chmury" not in istniejace:
        op.create_table(
            "oidc_hasla_chmury",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("urzadzenie_id", sa.Uuid(), nullable=False),
            sa.Column("rodzina_id", sa.Uuid(), nullable=False),
            sa.Column("uid", sa.String(length=80), nullable=False),
            sa.Column("token_id", sa.Integer(), nullable=True),
            sa.Column("nazwa", sa.String(length=120), nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("widziane_at", CZAS, nullable=True),
            sa.Column("cofniecie_at", CZAS, nullable=True),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_oidc_hasla_chmury_cofniecie_at"), "oidc_hasla_chmury", ["cofniecie_at"], unique=False
        )
        op.create_index(
            op.f("ix_oidc_hasla_chmury_owner_id"), "oidc_hasla_chmury", ["owner_id"], unique=False
        )
        op.create_index(
            op.f("ix_oidc_hasla_chmury_rodzina_id"), "oidc_hasla_chmury", ["rodzina_id"], unique=False
        )
        op.create_index(
            op.f("ix_oidc_hasla_chmury_urzadzenie_id"), "oidc_hasla_chmury", ["urzadzenie_id"], unique=False
        )
    if "pliki_katalogi" not in istniejace:
        op.create_table(
            "pliki_katalogi",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("parent_id", sa.Uuid(), nullable=True),
            sa.Column("nazwa", sa.String(length=160), nullable=False),
            sa.Column("opis", sa.Text(), nullable=False),
            sa.Column("rodzaj", sa.String(length=20), nullable=False),
            sa.Column("kolor", sa.String(length=20), nullable=False),
            sa.Column("przypiety", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["parent_id"], ["pliki_katalogi.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_pliki_katalogi_owner_id"), "pliki_katalogi", ["owner_id"], unique=False)
        op.create_index(op.f("ix_pliki_katalogi_parent_id"), "pliki_katalogi", ["parent_id"], unique=False)
    if "poczta_kolejka" not in istniejace:
        op.create_table(
            "poczta_kolejka",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("klucz", sa.String(length=200), nullable=False),
            sa.Column("kod", sa.String(length=60), nullable=False),
            sa.Column("odbiorca", sa.String(length=320), nullable=False),
            sa.Column("konto", sa.Uuid(), nullable=True),
            sa.Column("zmienne", JSON, nullable=False),
            sa.Column("stan", sa.String(length=20), nullable=False),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("nastepna_proba_at", CZAS, nullable=False),
            sa.Column("podjeta_at", CZAS, nullable=True),
            sa.Column("wyslana_at", CZAS, nullable=True),
            sa.Column("blad", sa.Text(), nullable=False),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("klucz"),
        )
        op.create_index(op.f("ix_poczta_kolejka_konto"), "poczta_kolejka", ["konto"], unique=False)
        op.create_index(
            "ix_poczta_kolejka_stan_termin", "poczta_kolejka", ["stan", "nastepna_proba_at"], unique=False
        )
        op.create_index(
            op.f("ix_poczta_kolejka_utworzona_at"), "poczta_kolejka", ["utworzona_at"], unique=False
        )
    if "poczta_skrzynki" not in istniejace:
        op.create_table(
            "poczta_skrzynki",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("adres", sa.String(length=320), nullable=False),
            sa.Column("stan", sa.String(length=20), nullable=False),
            sa.Column("stalwart_id", sa.String(length=64), nullable=False),
            sa.Column("limit_bajtow", sa.BigInteger(), nullable=False),
            sa.Column("uzyte_bajty", sa.BigInteger(), nullable=False),
            sa.Column("pomiar_at", CZAS, nullable=True),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.Column("aktywna_od", CZAS, nullable=True),
            sa.Column("wstrzymana_at", CZAS, nullable=True),
            sa.Column("na_liscie_nowych", sa.Boolean(), nullable=False),
            sa.Column("eksport_zlecony_at", CZAS, nullable=True),
            sa.Column("eksport_at", CZAS, nullable=True),
            sa.Column("eksport_plik_id", sa.Uuid(), nullable=True),
            sa.Column("blad", sa.Text(), nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_poczta_skrzynki_adres"), "poczta_skrzynki", ["adres"], unique=True)
        op.create_index(op.f("ix_poczta_skrzynki_owner_id"), "poczta_skrzynki", ["owner_id"], unique=False)
        op.create_index(op.f("ix_poczta_skrzynki_stan"), "poczta_skrzynki", ["stan"], unique=False)
    if "poczta_skrzynki_hasla" not in istniejace:
        op.create_table(
            "poczta_skrzynki_hasla",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("skrzynka_id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("stalwart_id", sa.String(length=64), nullable=False),
            sa.Column("etykieta", sa.String(length=100), nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_poczta_skrzynki_hasla_owner_id"), "poczta_skrzynki_hasla", ["owner_id"], unique=False
        )
        op.create_index(
            op.f("ix_poczta_skrzynki_hasla_skrzynka_id"),
            "poczta_skrzynki_hasla",
            ["skrzynka_id"],
            unique=False,
        )
    if "poczta_skrzynki_nagrobki" not in istniejace:
        op.create_table(
            "poczta_skrzynki_nagrobki",
            sa.Column("skrot", sa.String(length=64), nullable=False),
            sa.Column("usunieta_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("skrot"),
        )
    if "portal_content" not in istniejace:
        op.create_table(
            "portal_content",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("kind", sa.String(length=20), nullable=False),
            sa.Column("slug", sa.String(length=120), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("excerpt", sa.Text(), nullable=False),
            sa.Column("body", sa.Text(), nullable=False),
            sa.Column("author", sa.String(length=120), nullable=False),
            sa.Column("tags", JSON, nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("seo", JSON, nullable=False),
            sa.Column("position", sa.Integer(), nullable=False),
            sa.Column("search_text", sa.Text(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.Column("published_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("kind", "slug", name="uq_portal_content_kind_slug"),
        )
        op.create_index(op.f("ix_portal_content_kind"), "portal_content", ["kind"], unique=False)
        op.create_index("ix_portal_content_kind_status", "portal_content", ["kind", "status"], unique=False)
        op.create_index(
            "ix_portal_content_published", "portal_content", ["status", "published_at"], unique=False
        )
        op.create_index(op.f("ix_portal_content_slug"), "portal_content", ["slug"], unique=False)
        op.create_index(op.f("ix_portal_content_status"), "portal_content", ["status"], unique=False)
    if "portal_messages" not in istniejace:
        op.create_table(
            "portal_messages",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("email", sa.String(length=320), nullable=False),
            sa.Column("subject", sa.String(length=200), nullable=False),
            sa.Column("body", sa.Text(), nullable=False),
            sa.Column("handled", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("odpowiedziano_at", CZAS, nullable=True),
            sa.Column("kategoria", sa.String(length=40), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_portal_messages_created_at"), "portal_messages", ["created_at"], unique=False
        )
    if "push_subscriptions" not in istniejace:
        op.create_table(
            "push_subscriptions",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("endpoint_hash", sa.String(length=64), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("endpoint", sa.Text(), nullable=False),
            sa.Column("p256dh", sa.String(length=200), nullable=False),
            sa.Column("auth", sa.String(length=100), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("user_agent", sa.String(length=300), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("last_sent_at", CZAS, nullable=True),
            sa.Column("failures", sa.Integer(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_push_subscriptions_endpoint_hash"), "push_subscriptions", ["endpoint_hash"], unique=True
        )
        op.create_index(
            op.f("ix_push_subscriptions_owner_id"), "push_subscriptions", ["owner_id"], unique=False
        )
    if "research_collections" not in istniejace:
        op.create_table(
            "research_collections",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_research_collections_owner_id"), "research_collections", ["owner_id"], unique=False
        )
    if "sessions" not in istniejace:
        op.create_table(
            "sessions",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.Column("last_seen_at", CZAS, nullable=False),
            sa.Column("ip_address", sa.String(length=64), nullable=False),
            sa.Column("user_agent", sa.String(length=300), nullable=False),
            sa.Column("home_refresh", sa.Text(), nullable=False),
            sa.Column("home_id_token", sa.Text(), nullable=False),
            sa.Column("home_sprawdzono_at", CZAS, nullable=True),
            sa.Column("home_odswiezanie_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(op.f("ix_sessions_owner_id"), "sessions", ["owner_id"], unique=False)
    if "settings" not in istniejace:
        op.create_table(
            "settings",
            sa.Column("key", sa.String(length=100), nullable=False),
            sa.Column("value", sa.Text(), nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("key"),
        )
    if "ustawienia_konta" not in istniejace:
        op.create_table(
            "ustawienia_konta",
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("dane", JSON, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("owner_id"),
        )
    if "files" not in istniejace:
        op.create_table(
            "files",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("conversation_id", sa.Uuid(), nullable=True),
            sa.Column("run_id", sa.Uuid(), nullable=True),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("origin", sa.String(length=20), nullable=False),
            sa.Column("name", sa.String(length=300), nullable=False),
            sa.Column("mime", sa.String(length=150), nullable=False),
            sa.Column("size", sa.BigInteger(), nullable=False),
            sa.Column("sha256", sa.String(length=64), nullable=False),
            sa.Column("storage_path", sa.String(length=300), nullable=False),
            sa.Column("katalog_id", sa.Uuid(), nullable=True),
            sa.Column("tytul", sa.String(length=300), nullable=False),
            sa.Column("meta", JSON, nullable=False),
            sa.Column("indexed", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_files_conversation_id"), "files", ["conversation_id"], unique=False)
        op.create_index(op.f("ix_files_katalog_id"), "files", ["katalog_id"], unique=False)
        op.create_index(op.f("ix_files_owner_id"), "files", ["owner_id"], unique=False)
        op.create_index(op.f("ix_files_run_id"), "files", ["run_id"], unique=False)
    if "messages" not in istniejace:
        op.create_table(
            "messages",
            sa.Column("id", ID, autoincrement=True, nullable=False),
            sa.Column("conversation_id", sa.Uuid(), nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=True),
            sa.Column("role", sa.String(length=20), nullable=False),
            sa.Column("kind", sa.String(length=20), nullable=False),
            sa.Column("content", JSON, nullable=False),
            sa.Column("meta", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_messages_conversation_id"), "messages", ["conversation_id"], unique=False)
    if "research_reports" not in istniejace:
        op.create_table(
            "research_reports",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("conversation_id", sa.Uuid(), nullable=False),
            sa.Column("kind", sa.String(length=20), nullable=False),
            sa.Column("question", sa.Text(), nullable=False),
            sa.Column("depth", sa.String(length=20), nullable=False),
            sa.Column("collection_id", sa.Uuid(), nullable=True),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["collection_id"], ["research_collections.id"], ondelete="SET NULL"),
            sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_research_reports_conversation_id"), "research_reports", ["conversation_id"], unique=False
        )
    if "runs" not in istniejace:
        op.create_table(
            "runs",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("conversation_id", sa.Uuid(), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("cancel_requested", sa.Boolean(), nullable=False),
            sa.Column("worker_id", sa.String(length=100), nullable=False),
            sa.Column("error", sa.Text(), nullable=False),
            sa.Column("usage", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("started_at", CZAS, nullable=True),
            sa.Column("heartbeat_at", CZAS, nullable=True),
            sa.Column("finished_at", CZAS, nullable=True),
            sa.Column("powod_konca", sa.String(length=30), nullable=True),
            sa.Column("wznowienia", sa.Integer(), nullable=False),
            sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_runs_conversation_id"), "runs", ["conversation_id"], unique=False)
        op.create_index(op.f("ix_runs_status"), "runs", ["status"], unique=False)
    if "research_sources" not in istniejace:
        op.create_table(
            "research_sources",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("collection_id", sa.Uuid(), nullable=False),
            sa.Column("kind", sa.String(length=20), nullable=False),
            sa.Column("url", sa.String(length=2000), nullable=False),
            sa.Column("title", sa.String(length=500), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("meta", JSON, nullable=False),
            sa.Column("file_id", sa.Uuid(), nullable=True),
            sa.Column("indexed", sa.Boolean(), nullable=False),
            sa.Column("index_error", sa.Text(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["collection_id"], ["research_collections.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["file_id"], ["files.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_research_sources_collection_id"), "research_sources", ["collection_id"], unique=False
        )
    if "run_events" not in istniejace:
        op.create_table(
            "run_events",
            sa.Column("id", ID, autoincrement=True, nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=False),
            sa.Column("type", sa.String(length=40), nullable=False),
            sa.Column("data", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["run_id"], ["runs.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_run_events_run_seq", "run_events", ["run_id", "id"], unique=False)
    if "tool_calls" not in istniejace:
        op.create_table(
            "tool_calls",
            sa.Column("id", ID, autoincrement=True, nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=False),
            sa.Column("tool_use_id", sa.String(length=100), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("input", JSON, nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("summary", sa.Text(), nullable=False),
            sa.Column("output_file_ids", JSON, nullable=False),
            sa.Column("started_at", CZAS, nullable=False),
            sa.Column("duration_ms", sa.Integer(), nullable=False),
            sa.ForeignKeyConstraint(["run_id"], ["runs.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_tool_calls_run_id"), "tool_calls", ["run_id"], unique=False)
        op.create_index(op.f("ix_tool_calls_tool_use_id"), "tool_calls", ["tool_use_id"], unique=False)
    if "research_notes" not in istniejace:
        op.create_table(
            "research_notes",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("collection_id", sa.Uuid(), nullable=False),
            sa.Column("source_id", sa.Uuid(), nullable=True),
            sa.Column("title", sa.String(length=300), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("indexed", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["collection_id"], ["research_collections.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["source_id"], ["research_sources.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_research_notes_collection_id"), "research_notes", ["collection_id"], unique=False
        )
    _dopisz_brakujace_kolumny(istniejace)


def downgrade() -> None:
    if os.environ.get(ZMIENNA_ZGODY_NA_USUNIECIE_TABEL) != "1":
        raise RuntimeError(
            "Wycofanie rewizji 0001 usuwa wszystkie tabele usługi razem z danymi. "
            f"Dla bazy próbnej ustaw {ZMIENNA_ZGODY_NA_USUNIECIE_TABEL}=1."
        )
    op.drop_table("research_notes")
    op.drop_table("tool_calls")
    op.drop_table("run_events")
    op.drop_table("research_sources")
    op.drop_table("runs")
    op.drop_table("research_reports")
    op.drop_table("messages")
    op.drop_table("files")
    op.drop_table("ustawienia_konta")
    op.drop_table("settings")
    op.drop_table("sessions")
    op.drop_table("research_collections")
    op.drop_table("push_subscriptions")
    op.drop_table("portal_messages")
    op.drop_table("portal_content")
    op.drop_table("poczta_skrzynki_nagrobki")
    op.drop_table("poczta_skrzynki_hasla")
    op.drop_table("poczta_skrzynki")
    op.drop_table("poczta_kolejka")
    op.drop_table("pliki_katalogi")
    op.drop_table("oidc_hasla_chmury")
    op.drop_table("obciazenia_home")
    op.drop_table("logowania_home")
    op.drop_table("lejek_zrodla_wejscia")
    op.drop_table("lejek_zdarzenia")
    op.drop_table("konta_home")
    op.drop_table("device_tokens")
    op.drop_table("conversations")
    op.drop_table("biuro_oczekujace")
    op.drop_table("agenci_uzytkownika")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
