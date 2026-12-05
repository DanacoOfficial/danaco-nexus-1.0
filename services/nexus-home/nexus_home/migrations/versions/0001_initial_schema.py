# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/migrations/versions/0001_initial_schema.py
# Responsibility:   Implements 0001_initial_schema.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Schemat początkowy Nexus Home: wszystkie tabele z chwili wprowadzenia migracji.

Rewizja przyjmuje obie bazy, które istnieją: pustą (zakłada tabele z indeksami) i założoną dawnym
``create_schema`` (``create_all`` z ``ALTER TABLE``): istniejących tabel nie rusza, dopisuje tylko
kolumny z dawnej listy ``COLUMNS`` modułów i indeksy z ``INDEXES``. Pusta baza i baza obecna dochodzą
do tej samej rewizji jednym poleceniem. Wycofanie usuwa wszystkie tabele z danymi — tylko dla baz
próbnych, po ustawieniu ``NEXUS_HOME_ZGODA_NA_USUNIECIE_TABEL=1``.

Rewizja: 0001
Poprzednia: brak
"""

from __future__ import annotations

import os

import sqlalchemy as sa
from alembic import context, op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

JSON = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
CZAS = sa.DateTime(timezone=True)
ZMIENNA_ZGODY_NA_USUNIECIE_TABEL = "NEXUS_HOME_ZGODA_NA_USUNIECIE_TABEL"
#: Kolumny dopisywane dawniej przez ``create_schema``: tabela, kolumna, typ PostgreSQL, typ SQLite.
KOLUMNY_DOPISYWANE = (
    ("portal_users", "nip", "VARCHAR(10) NOT NULL DEFAULT ''", "VARCHAR(10) NOT NULL DEFAULT ''"),
    ("portal_users", "adres_linia", "VARCHAR(200) NOT NULL DEFAULT ''", "VARCHAR(200) NOT NULL DEFAULT ''"),
    (
        "portal_users",
        "adres_kod_pocztowy",
        "VARCHAR(10) NOT NULL DEFAULT ''",
        "VARCHAR(10) NOT NULL DEFAULT ''",
    ),
    ("portal_users", "adres_miasto", "VARCHAR(100) NOT NULL DEFAULT ''", "VARCHAR(100) NOT NULL DEFAULT ''"),
    ("portal_users", "haslo_do_zmiany", "BOOLEAN NOT NULL DEFAULT FALSE", "BOOLEAN NOT NULL DEFAULT 0"),
    ("portal_users", "aktywowane_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
    (
        "portal_users",
        "adres_kontaktowy",
        "VARCHAR(320) NOT NULL DEFAULT ''",
        "VARCHAR(320) NOT NULL DEFAULT ''",
    ),
    ("portal_sessions", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
    ("oidc_kody", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
    ("oidc_rodziny", "amr", "VARCHAR(60) NOT NULL DEFAULT 'pwd'", "VARCHAR(60) NOT NULL DEFAULT 'pwd'"),
    ("oidc_kody", "sesja_hash", "VARCHAR(64) NOT NULL DEFAULT ''", "VARCHAR(64) NOT NULL DEFAULT ''"),
    ("oidc_rodziny", "sesja_hash", "VARCHAR(64) NOT NULL DEFAULT ''", "VARCHAR(64) NOT NULL DEFAULT ''"),
    ("platnosci_kredyty_ruchy", "klucz_aplikacji", "VARCHAR(160)", "VARCHAR(160)"),
    ("platnosci_plany", "stripe_cena_miesiac", "VARCHAR(64)", "VARCHAR(64)"),
    ("platnosci_plany", "stripe_cena_rok", "VARCHAR(64)", "VARCHAR(64)"),
    ("platnosci_subskrypcje", "wygasla_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
    ("platnosci_subskrypcje", "dane_usuniete_at", "TIMESTAMP WITH TIME ZONE", "DATETIME"),
    ("poczta_kolejka", "klucz", "VARCHAR(160)", "VARCHAR(160)"),
    ("zdarzenia_aplikacji", "odrzucone", "BOOLEAN NOT NULL DEFAULT FALSE", "BOOLEAN NOT NULL DEFAULT 0"),
)
INDEKSY_DODATKOWE = (
    "CREATE INDEX IF NOT EXISTS ix_oidc_rodziny_sesja_hash ON oidc_rodziny (sesja_hash)",
    "CREATE UNIQUE INDEX IF NOT EXISTS ux_poczta_kolejka_klucz ON poczta_kolejka (klucz) "
    "WHERE klucz IS NOT NULL",
)
TABELE = (
    "administracja_czynnosci",
    "dziennik_bezpieczenstwa",
    "lejek_zdarzenia",
    "oidc_kody",
    "oidc_urzadzenia",
    "platnosci_faktury",
    "platnosci_kredyty",
    "platnosci_kredyty_ruchy",
    "platnosci_kupony",
    "platnosci_parametry_marzy",
    "platnosci_plany",
    "platnosci_subskrypcje",
    "platnosci_zdarzenia",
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


def _tabele(polaczenie: sa.Connection) -> dict[str, set[str]]:
    """Istniejące tabele z kolumnami; tryb offline (``--sql``) opisuje pustą bazę."""
    if context.is_offline_mode():
        return {}
    inspektor = sa.inspect(polaczenie)
    return {
        tabela: {kolumna["name"] for kolumna in inspektor.get_columns(tabela)}
        for tabela in inspektor.get_table_names()
    }


def upgrade() -> None:
    polaczenie = op.get_bind()
    postgres = polaczenie.dialect.name == "postgresql"
    istniejace = _tabele(polaczenie)
    if "administracja_czynnosci" not in istniejace:
        op.create_table(
            "administracja_czynnosci",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("czynnosc", sa.String(length=40), nullable=False),
            sa.Column("wykonawca", sa.String(length=80), nullable=False),
            sa.Column("szczegoly", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_administracja_czynnosci_created_at"),
            "administracja_czynnosci",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_administracja_czynnosci_konto_id"), "administracja_czynnosci", ["konto_id"], unique=False
        )
    if "dziennik_bezpieczenstwa" not in istniejace:
        op.create_table(
            "dziennik_bezpieczenstwa",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("zdarzenie", sa.String(length=40), nullable=False),
            sa.Column("adres_ip", sa.String(length=64), nullable=False),
            sa.Column("urzadzenie", sa.String(length=120), nullable=False),
            sa.Column("szczegoly", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_dziennik_bezpieczenstwa_created_at"),
            "dziennik_bezpieczenstwa",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_dziennik_bezpieczenstwa_konto_id"), "dziennik_bezpieczenstwa", ["konto_id"], unique=False
        )
    if "lejek_zdarzenia" not in istniejace:
        op.create_table(
            "lejek_zdarzenia",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("czas", CZAS, nullable=False),
            sa.Column("rodzaj", sa.String(length=30), nullable=False),
            sa.Column("plan_z", sa.String(length=30), nullable=False),
            sa.Column("plan_do", sa.String(length=30), nullable=False),
            sa.Column("okres", sa.String(length=10), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_lejek_zdarzenia_czas"), "lejek_zdarzenia", ["czas"], unique=False)
        op.create_index(op.f("ix_lejek_zdarzenia_rodzaj"), "lejek_zdarzenia", ["rodzaj"], unique=False)
    if "oidc_kody" not in istniejace:
        op.create_table(
            "oidc_kody",
            sa.Column("kod_hash", sa.String(length=64), nullable=False),
            sa.Column("klient", sa.String(length=40), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("redirect_uri", sa.String(length=300), nullable=False),
            sa.Column("zakres", sa.String(length=300), nullable=False),
            sa.Column("nonce", sa.String(length=200), nullable=False),
            sa.Column("wyzwanie", sa.String(length=128), nullable=False),
            sa.Column("urzadzenie_identyfikator", sa.String(length=64), nullable=False),
            sa.Column("urzadzenie_nazwa", sa.String(length=100), nullable=False),
            sa.Column("auth_time", CZAS, nullable=False),
            sa.Column("amr", sa.String(length=60), nullable=False),
            sa.Column("utworzony_at", CZAS, nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=False),
            sa.Column("uzyty_at", CZAS, nullable=True),
            sa.Column("rodzina_id", sa.Uuid(), nullable=True),
            sa.Column("sesja_hash", sa.String(length=64), nullable=False),
            sa.PrimaryKeyConstraint("kod_hash"),
        )
        op.create_index(op.f("ix_oidc_kody_owner_id"), "oidc_kody", ["owner_id"], unique=False)
        op.create_index(op.f("ix_oidc_kody_wygasa_at"), "oidc_kody", ["wygasa_at"], unique=False)
    if "oidc_urzadzenia" not in istniejace:
        op.create_table(
            "oidc_urzadzenia",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("klient", sa.String(length=40), nullable=False),
            sa.Column("identyfikator", sa.String(length=64), nullable=False),
            sa.Column("nazwa", sa.String(length=100), nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("ostatnio_at", CZAS, nullable=False),
            sa.Column("cofniete_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_oidc_urzadzenia_owner_id"), "oidc_urzadzenia", ["owner_id"], unique=False)
    if "platnosci_faktury" not in istniejace:
        op.create_table(
            "platnosci_faktury",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("stripe_invoice_id", sa.String(length=64), nullable=False),
            sa.Column("uzytkownik", sa.String(length=100), nullable=False),
            sa.Column("numer", sa.String(length=60), nullable=False),
            sa.Column("kwota_gr", sa.Integer(), nullable=False),
            sa.Column("waluta", sa.String(length=3), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("pdf_url", sa.Text(), nullable=False),
            sa.Column("strona_url", sa.Text(), nullable=False),
            sa.Column("wystawiona_at", CZAS, nullable=True),
            sa.Column("oplacona_at", CZAS, nullable=True),
            sa.Column("created_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_platnosci_faktury_stripe_invoice_id"),
            "platnosci_faktury",
            ["stripe_invoice_id"],
            unique=True,
        )
        op.create_index(
            op.f("ix_platnosci_faktury_uzytkownik"), "platnosci_faktury", ["uzytkownik"], unique=False
        )
    if "platnosci_kredyty" not in istniejace:
        op.create_table(
            "platnosci_kredyty",
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("saldo", sa.BigInteger(), nullable=False),
            sa.Column("przydzielone", sa.BigInteger(), nullable=False),
            sa.Column("zuzyte", sa.BigInteger(), nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("owner_id"),
        )
    if "platnosci_kredyty_ruchy" not in istniejace:
        op.create_table(
            "platnosci_kredyty_ruchy",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("zmiana", sa.Integer(), nullable=False),
            sa.Column("saldo_po", sa.BigInteger(), nullable=False),
            sa.Column("powod", sa.String(length=40), nullable=False),
            sa.Column("opis", sa.String(length=200), nullable=False),
            sa.Column("run_id", sa.Uuid(), nullable=True),
            sa.Column("szczegoly", JSON, nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("klucz_stripe", sa.String(length=80), nullable=True),
            sa.Column("klucz_aplikacji", sa.String(length=160), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_platnosci_kredyty_ruchy_created_at"),
            "platnosci_kredyty_ruchy",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            "ix_platnosci_kredyty_ruchy_klucz_aplikacji",
            "platnosci_kredyty_ruchy",
            ["klucz_aplikacji"],
            unique=True,
            postgresql_where=sa.text("klucz_aplikacji IS NOT NULL"),
            sqlite_where=sa.text("klucz_aplikacji IS NOT NULL"),
        )
        op.create_index(
            "ix_platnosci_kredyty_ruchy_klucz_stripe",
            "platnosci_kredyty_ruchy",
            ["klucz_stripe"],
            unique=True,
            postgresql_where=sa.text("klucz_stripe IS NOT NULL"),
            sqlite_where=sa.text("klucz_stripe IS NOT NULL"),
        )
        op.create_index(
            op.f("ix_platnosci_kredyty_ruchy_owner_id"), "platnosci_kredyty_ruchy", ["owner_id"], unique=False
        )
        op.create_index(
            op.f("ix_platnosci_kredyty_ruchy_run_id"), "platnosci_kredyty_ruchy", ["run_id"], unique=False
        )
    if "platnosci_kupony" not in istniejace:
        op.create_table(
            "platnosci_kupony",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("kod", sa.String(length=64), nullable=False),
            sa.Column("stripe_promotion_id", sa.String(length=64), nullable=False),
            sa.Column("stripe_coupon_id", sa.String(length=64), nullable=False),
            sa.Column("rabat_procent", sa.Integer(), nullable=False),
            sa.Column("rabat_gr", sa.Integer(), nullable=False),
            sa.Column("waluta", sa.String(length=3), nullable=False),
            sa.Column("opis", sa.String(length=200), nullable=False),
            sa.Column("aktywny", sa.Boolean(), nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=True),
            sa.Column("sprawdzony_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_platnosci_kupony_kod"), "platnosci_kupony", ["kod"], unique=True)
    if "platnosci_parametry_marzy" not in istniejace:
        op.create_table(
            "platnosci_parametry_marzy",
            sa.Column("nazwa", sa.String(length=60), nullable=False),
            sa.Column("wartosc", sa.String(length=40), nullable=False),
            sa.Column("zmieniono_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("nazwa"),
        )
    if "platnosci_plany" not in istniejace:
        op.create_table(
            "platnosci_plany",
            sa.Column("kod", sa.String(length=30), nullable=False),
            sa.Column("nazwa", sa.String(length=60), nullable=False),
            sa.Column("opis", sa.Text(), nullable=False),
            sa.Column("cena_miesiac_gr", sa.Integer(), nullable=False),
            sa.Column("cena_rok_gr", sa.Integer(), nullable=False),
            sa.Column("limity", JSON, nullable=False),
            sa.Column("kolejnosc", sa.Integer(), nullable=False),
            sa.Column("aktywny", sa.Boolean(), nullable=False),
            sa.Column("stripe_cena_miesiac", sa.String(length=64), nullable=True),
            sa.Column("stripe_cena_rok", sa.String(length=64), nullable=True),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("kod"),
        )
    if "platnosci_subskrypcje" not in istniejace:
        op.create_table(
            "platnosci_subskrypcje",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("uzytkownik", sa.String(length=100), nullable=False),
            sa.Column("plan_kod", sa.String(length=30), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("okres", sa.String(length=10), nullable=False),
            sa.Column("stripe_customer_id", sa.String(length=64), nullable=False),
            sa.Column("stripe_subscription_id", sa.String(length=64), nullable=False),
            sa.Column("okres_od", CZAS, nullable=True),
            sa.Column("okres_do", CZAS, nullable=True),
            sa.Column("anuluj_na_koniec", sa.Boolean(), nullable=False),
            sa.Column("kupon", sa.String(length=64), nullable=False),
            sa.Column("zdarzenie_at", CZAS, nullable=True),
            sa.Column("wygasla_at", CZAS, nullable=True),
            sa.Column("dane_usuniete_at", CZAS, nullable=True),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_platnosci_subskrypcje_status"), "platnosci_subskrypcje", ["status"], unique=False
        )
        op.create_index(
            op.f("ix_platnosci_subskrypcje_stripe_customer_id"),
            "platnosci_subskrypcje",
            ["stripe_customer_id"],
            unique=False,
        )
        op.create_index(
            op.f("ix_platnosci_subskrypcje_stripe_subscription_id"),
            "platnosci_subskrypcje",
            ["stripe_subscription_id"],
            unique=False,
        )
        op.create_index(
            op.f("ix_platnosci_subskrypcje_uzytkownik"), "platnosci_subskrypcje", ["uzytkownik"], unique=True
        )
    if "platnosci_zdarzenia" not in istniejace:
        op.create_table(
            "platnosci_zdarzenia",
            sa.Column("id", sa.String(length=64), nullable=False),
            sa.Column("typ", sa.String(length=60), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("blad", sa.Text(), nullable=False),
            sa.Column("ladunek", JSON, nullable=False),
            sa.Column("otrzymane_at", CZAS, nullable=False),
            sa.Column("przetworzone_at", CZAS, nullable=True),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("podjete_at", CZAS, nullable=True),
            sa.Column("stan_przed", JSON, nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_platnosci_zdarzenia_status"), "platnosci_zdarzenia", ["status"], unique=False
        )
        op.create_index(op.f("ix_platnosci_zdarzenia_typ"), "platnosci_zdarzenia", ["typ"], unique=False)
    if "poczta_kolejka" not in istniejace:
        op.create_table(
            "poczta_kolejka",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("kod", sa.String(length=60), nullable=False),
            sa.Column("odbiorca", sa.String(length=320), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=True),
            sa.Column("zmienne", JSON, nullable=False),
            sa.Column("stan", sa.String(length=20), nullable=False),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.Column("nastepna_at", CZAS, nullable=False),
            sa.Column("wazna_do", CZAS, nullable=False),
            sa.Column("zakonczona_at", CZAS, nullable=True),
            sa.Column("klucz", sa.String(length=160), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_poczta_kolejka_konto_id"), "poczta_kolejka", ["konto_id"], unique=False)
        op.create_index(
            op.f("ix_poczta_kolejka_nastepna_at"), "poczta_kolejka", ["nastepna_at"], unique=False
        )
        op.create_index(op.f("ix_poczta_kolejka_stan"), "poczta_kolejka", ["stan"], unique=False)
        op.create_index(
            op.f("ix_poczta_kolejka_utworzona_at"), "poczta_kolejka", ["utworzona_at"], unique=False
        )
        op.create_index(
            op.f("ix_poczta_kolejka_zakonczona_at"), "poczta_kolejka", ["zakonczona_at"], unique=False
        )
    if "portal_proby_logowania" not in istniejace:
        op.create_table(
            "portal_proby_logowania",
            sa.Column(
                "id",
                sa.Integer().with_variant(sa.BigInteger(), "postgresql"),
                autoincrement=True,
                nullable=False,
            ),
            sa.Column("licznik", sa.String(length=40), nullable=False),
            sa.Column("klucz_hash", sa.String(length=64), nullable=False),
            sa.Column("czas", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_portal_proby_logowania_czas"), "portal_proby_logowania", ["czas"], unique=False
        )
        op.create_index(
            "ix_portal_proby_logowania_licznik",
            "portal_proby_logowania",
            ["licznik", "klucz_hash", "czas"],
            unique=False,
        )
    if "portal_users" not in istniejace:
        op.create_table(
            "portal_users",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("email", sa.String(length=320), nullable=False),
            sa.Column("password_hash", sa.Text(), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("company", sa.String(length=200), nullable=False),
            sa.Column("plan", sa.String(length=20), nullable=False),
            sa.Column("active", sa.Boolean(), nullable=False),
            sa.Column("email_confirmed_at", CZAS, nullable=True),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.Column("last_login_at", CZAS, nullable=True),
            sa.Column("nip", sa.String(length=10), nullable=False),
            sa.Column("adres_linia", sa.String(length=200), nullable=False),
            sa.Column("adres_kod_pocztowy", sa.String(length=10), nullable=False),
            sa.Column("adres_miasto", sa.String(length=100), nullable=False),
            sa.Column("adres_kontaktowy", sa.String(length=320), nullable=False),
            sa.Column("haslo_do_zmiany", sa.Boolean(), nullable=False),
            sa.Column("aktywowane_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_portal_users_email"), "portal_users", ["email"], unique=True)
    if "portal_wyzwania_logowania" not in istniejace:
        op.create_table(
            "portal_wyzwania_logowania",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=True),
            sa.Column("rodzaj", sa.String(length=24), nullable=False),
            sa.Column("wyzwanie", sa.String(length=128), nullable=False),
            sa.Column("next", sa.String(length=500), nullable=False),
            sa.Column("zrodlo", sa.String(length=10), nullable=False),
            sa.Column("pozostale_proby", sa.Integer(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(
            op.f("ix_portal_wyzwania_logowania_expires_at"),
            "portal_wyzwania_logowania",
            ["expires_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_portal_wyzwania_logowania_user_id"),
            "portal_wyzwania_logowania",
            ["user_id"],
            unique=False,
        )
    if "rezerwacje_nazw" not in istniejace:
        op.create_table(
            "rezerwacje_nazw",
            sa.Column("nazwa", sa.String(length=64), nullable=False),
            sa.Column("sub", sa.Uuid(), nullable=False),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("nazwa"),
        )
        op.create_index(op.f("ix_rezerwacje_nazw_wygasa_at"), "rezerwacje_nazw", ["wygasa_at"], unique=False)
    if "sso_powiazania" not in istniejace:
        op.create_table(
            "sso_powiazania",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("dostawca", sa.String(length=20), nullable=False),
            sa.Column("podmiot", sa.String(length=255), nullable=False),
            sa.Column("email", sa.String(length=320), nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("ostatnie_logowanie_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("dostawca", "podmiot", name="ux_sso_powiazania_podmiot"),
        )
        op.create_index(op.f("ix_sso_powiazania_user_id"), "sso_powiazania", ["user_id"], unique=False)
    if "sso_przebiegi" not in istniejace:
        op.create_table(
            "sso_przebiegi",
            sa.Column("stan_hash", sa.String(length=64), nullable=False),
            sa.Column("dostawca", sa.String(length=20), nullable=False),
            sa.Column("nonce", sa.String(length=64), nullable=False),
            sa.Column("weryfikator", sa.String(length=128), nullable=False),
            sa.Column("przegladarka_hash", sa.String(length=64), nullable=False),
            sa.Column("cel", sa.String(length=20), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=True),
            sa.Column("zgoda", sa.Boolean(), nullable=False),
            sa.Column("nastepny", sa.String(length=500), nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("stan_hash"),
        )
        op.create_index(op.f("ix_sso_przebiegi_wygasa_at"), "sso_przebiegi", ["wygasa_at"], unique=False)
    if "sso_saml_organizacje" not in istniejace:
        op.create_table(
            "sso_saml_organizacje",
            sa.Column("organizacja_id", sa.Uuid(), nullable=False),
            sa.Column("idp_entity_id", sa.String(length=500), nullable=False),
            sa.Column("idp_sso_url", sa.String(length=500), nullable=False),
            sa.Column("idp_certyfikaty", JSON, nullable=False),
            sa.Column("domeny", JSON, nullable=False),
            sa.Column("wlaczone", sa.Boolean(), nullable=False),
            sa.Column("zmienil_konto", sa.Uuid(), nullable=True),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("updated_at", CZAS, nullable=False),
            sa.PrimaryKeyConstraint("organizacja_id"),
        )
    if "sync_usuniecia_kont" not in istniejace:
        op.create_table(
            "sync_usuniecia_kont",
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("nastepna_at", CZAS, nullable=False),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.Column("wykonane_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("owner_id"),
        )
        op.create_index(
            op.f("ix_sync_usuniecia_kont_nastepna_at"), "sync_usuniecia_kont", ["nastepna_at"], unique=False
        )
        op.create_index(
            op.f("ix_sync_usuniecia_kont_utworzone_at"), "sync_usuniecia_kont", ["utworzone_at"], unique=False
        )
        op.create_index(
            op.f("ix_sync_usuniecia_kont_wykonane_at"), "sync_usuniecia_kont", ["wykonane_at"], unique=False
        )
    if "wylogowania_zaplecza" not in istniejace:
        op.create_table(
            "wylogowania_zaplecza",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("jti", sa.String(length=36), nullable=False),
            sa.Column("klient", sa.String(length=40), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("sesja_id", sa.Uuid(), nullable=True),
            sa.Column("powod", sa.String(length=30), nullable=False),
            sa.Column("zdarzenie_at", CZAS, nullable=False),
            sa.Column("stan", sa.String(length=20), nullable=False),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("nastepna_at", CZAS, nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.Column("zakonczona_at", CZAS, nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_wylogowania_zaplecza_konto_id"), "wylogowania_zaplecza", ["konto_id"], unique=False
        )
        op.create_index(
            op.f("ix_wylogowania_zaplecza_nastepna_at"), "wylogowania_zaplecza", ["nastepna_at"], unique=False
        )
        op.create_index(op.f("ix_wylogowania_zaplecza_stan"), "wylogowania_zaplecza", ["stan"], unique=False)
        op.create_index(
            op.f("ix_wylogowania_zaplecza_zakonczona_at"),
            "wylogowania_zaplecza",
            ["zakonczona_at"],
            unique=False,
        )
    if "zdarzenia_aplikacji" not in istniejace:
        op.create_table(
            "zdarzenia_aplikacji",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("klucz", sa.String(length=160), nullable=False),
            sa.Column("cel", sa.String(length=10), nullable=False),
            sa.Column("typ", sa.String(length=40), nullable=False),
            sa.Column("konto_id", sa.Uuid(), nullable=False),
            sa.Column("tresc", JSON, nullable=False),
            sa.Column("utworzone_at", CZAS, nullable=False),
            sa.Column("nastepna_at", CZAS, nullable=False),
            sa.Column("proby", sa.Integer(), nullable=False),
            sa.Column("ostatni_blad", sa.String(length=300), nullable=False),
            sa.Column("wykonane_at", CZAS, nullable=True),
            sa.Column("odrzucone", sa.Boolean(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("klucz"),
        )
        op.create_index(op.f("ix_zdarzenia_aplikacji_cel"), "zdarzenia_aplikacji", ["cel"], unique=False)
        op.create_index(
            op.f("ix_zdarzenia_aplikacji_konto_id"), "zdarzenia_aplikacji", ["konto_id"], unique=False
        )
        op.create_index(
            op.f("ix_zdarzenia_aplikacji_nastepna_at"), "zdarzenia_aplikacji", ["nastepna_at"], unique=False
        )
        op.create_index(
            op.f("ix_zdarzenia_aplikacji_utworzone_at"), "zdarzenia_aplikacji", ["utworzone_at"], unique=False
        )
        op.create_index(
            op.f("ix_zdarzenia_aplikacji_wykonane_at"), "zdarzenia_aplikacji", ["wykonane_at"], unique=False
        )
    if "oidc_rodziny" not in istniejace:
        op.create_table(
            "oidc_rodziny",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("urzadzenie_id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
            sa.Column("klient", sa.String(length=40), nullable=False),
            sa.Column("zakres", sa.String(length=300), nullable=False),
            sa.Column("auth_time", CZAS, nullable=False),
            sa.Column("amr", sa.String(length=60), nullable=False),
            sa.Column("utworzona_at", CZAS, nullable=False),
            sa.Column("uniewazniona_at", CZAS, nullable=True),
            sa.Column("powod", sa.String(length=30), nullable=False),
            sa.Column("sesja_hash", sa.String(length=64), nullable=False),
            sa.ForeignKeyConstraint(["urzadzenie_id"], ["oidc_urzadzenia.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_oidc_rodziny_owner_id"), "oidc_rodziny", ["owner_id"], unique=False)
        op.create_index(
            op.f("ix_oidc_rodziny_urzadzenie_id"), "oidc_rodziny", ["urzadzenie_id"], unique=False
        )
    if "portal_email_confirmations" not in istniejace:
        op.create_table(
            "portal_email_confirmations",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.Column("used_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(
            op.f("ix_portal_email_confirmations_user_id"),
            "portal_email_confirmations",
            ["user_id"],
            unique=False,
        )
    if "portal_klucze_dostepu" not in istniejace:
        op.create_table(
            "portal_klucze_dostepu",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("credential_id", sa.String(length=1024), nullable=False),
            sa.Column("klucz_publiczny", sa.Text(), nullable=False),
            sa.Column("licznik", sa.BigInteger(), nullable=False),
            sa.Column("nazwa", sa.String(length=80), nullable=False),
            sa.Column("synchronizowany", sa.Boolean(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("ostatnio_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("credential_id"),
        )
        op.create_index(
            op.f("ix_portal_klucze_dostepu_user_id"), "portal_klucze_dostepu", ["user_id"], unique=False
        )
    if "portal_kody_zapasowe" not in istniejace:
        op.create_table(
            "portal_kody_zapasowe",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("kod_hash", sa.String(length=64), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("uzyty_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_portal_kody_zapasowe_user_id"), "portal_kody_zapasowe", ["user_id"], unique=False
        )
    if "portal_password_resets" not in istniejace:
        op.create_table(
            "portal_password_resets",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.Column("used_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(
            op.f("ix_portal_password_resets_user_id"), "portal_password_resets", ["user_id"], unique=False
        )
    if "portal_sessions" not in istniejace:
        op.create_table(
            "portal_sessions",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.Column("last_seen_at", CZAS, nullable=False),
            sa.Column("ip_address", sa.String(length=64), nullable=False),
            sa.Column("user_agent", sa.String(length=300), nullable=False),
            sa.Column("amr", sa.String(length=60), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(op.f("ix_portal_sessions_user_id"), "portal_sessions", ["user_id"], unique=False)
    if "portal_totp" not in istniejace:
        op.create_table(
            "portal_totp",
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("sekret_szyfrogram", sa.Text(), nullable=False),
            sa.Column("potwierdzony_at", CZAS, nullable=True),
            sa.Column("ostatni_krok", sa.BigInteger(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("user_id"),
        )
    if "portal_zgody" not in istniejace:
        op.create_table(
            "portal_zgody",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("rodzaj", sa.String(length=40), nullable=False),
            sa.Column("regulamin_wersja", sa.String(length=20), nullable=False),
            sa.Column("polityka_wersja", sa.String(length=20), nullable=False),
            sa.Column("tresc", sa.Text(), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_portal_zgody_user_id"), "portal_zgody", ["user_id"], unique=False)
    if "portal_zmiany_adresu" not in istniejace:
        op.create_table(
            "portal_zmiany_adresu",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("nowy_email", sa.String(length=320), nullable=False),
            sa.Column("created_at", CZAS, nullable=False),
            sa.Column("expires_at", CZAS, nullable=False),
            sa.Column("used_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(
            op.f("ix_portal_zmiany_adresu_user_id"), "portal_zmiany_adresu", ["user_id"], unique=False
        )
    if "portal_znane_urzadzenia" not in istniejace:
        op.create_table(
            "portal_znane_urzadzenia",
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("odcisk", sa.String(length=64), nullable=False),
            sa.Column("pierwsze_at", CZAS, nullable=False),
            sa.Column("ostatnie_at", CZAS, nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["portal_users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "odcisk", name="uq_portal_znane_urzadzenia"),
        )
        op.create_index(
            op.f("ix_portal_znane_urzadzenia_user_id"), "portal_znane_urzadzenia", ["user_id"], unique=False
        )
    if "oidc_refresh" not in istniejace:
        op.create_table(
            "oidc_refresh",
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("rodzina_id", sa.Uuid(), nullable=False),
            sa.Column("utworzony_at", CZAS, nullable=False),
            sa.Column("wygasa_at", CZAS, nullable=False),
            sa.Column("uzyty_at", CZAS, nullable=True),
            sa.ForeignKeyConstraint(["rodzina_id"], ["oidc_rodziny.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token_hash"),
        )
        op.create_index(op.f("ix_oidc_refresh_rodzina_id"), "oidc_refresh", ["rodzina_id"], unique=False)
        op.create_index(op.f("ix_oidc_refresh_wygasa_at"), "oidc_refresh", ["wygasa_at"], unique=False)
    for tabela, kolumna, typ_postgres, typ_sqlite in KOLUMNY_DOPISYWANE:
        if tabela in istniejace and kolumna not in istniejace[tabela]:
            op.execute(
                f"ALTER TABLE {tabela} ADD COLUMN {kolumna} {typ_postgres if postgres else typ_sqlite}"
            )
    for instrukcja in INDEKSY_DODATKOWE:
        op.execute(instrukcja)


def downgrade() -> None:
    if os.environ.get(ZMIENNA_ZGODY_NA_USUNIECIE_TABEL) != "1":
        raise RuntimeError(
            "Wycofanie rewizji 0001 usuwa wszystkie tabele Nexus Home; "
            f"wymaga {ZMIENNA_ZGODY_NA_USUNIECIE_TABEL}=1."
        )
    for tabela in reversed(TABELE):
        op.drop_table(tabela)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
