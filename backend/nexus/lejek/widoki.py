"""Widoki SQL zestawień lejka — jedna definicja dla PostgreSQL (produkcja) i SQLite (testy).

* ``lejek_konta`` — konta portalu: rodzaj (próbne / zarejestrowane), plan, daty, znacznik testowego;
* ``konta_bez_testowych`` — to samo bez kont testowych i wewnętrznych: podstawa każdego zestawienia;
* ``lejek_zdarzenia_wszystkie`` — zdarzenia zapisane (``lejek_zdarzenia``) i wyliczone z danych;
* ``lejek_zdarzenia_klientow`` — zdarzenia wyłącznie kont klientów (bez testowych);
* ``lejek_zrodla_klientow`` — źródła pierwszego wejścia kont klientów.

Widoki nie mają kolumny z adresem e-mail ani treścią — rola analityczna (plan lejka S27) czyta
tylko je. Konto to identyfikator w postaci 32 znaków szesnastkowych bez kresek: tak samo
w obu bazach i niezależnie od tego, czy tabela trzyma go jako UUID, czy jako tekst.

Widoki zakłada polecenie ``nexus-cli lejek widoki`` (idempotentne), a nie start usługi:
widok zależny od tabel blokowałby ``drop_all`` w testach na PostgreSQL. Zmiana definicji
w PostgreSQL może tylko dopisywać kolumny na końcu (``CREATE OR REPLACE VIEW``).

W PostgreSQL dochodzą zestawienia pulpitu (``WIDOKI_POSTGRES``: dni, kohorty, aktywacja,
przychód, subskrypcje, marża planów — ``nexus.lejek.marza``) i rola ``lejek_analityka``
z odczytem wyłącznie widoków klientów (plan lejka S27).
``python -m nexus.lejek.widoki`` wypisuje deploy/lejek/widoki.sql.
"""

from __future__ import annotations

import re
import sys

from sqlalchemy import text

from nexus.api.auth import GOSC_DOMENA
from nexus.db import Database
from nexus.lejek import marza
from nexus.lejek.zdarzenia import ZDARZENIA
from nexus.platnosci.kredyty import PROG_ZLECENIA
from nexus.platnosci.model import STATUS_ANULOWANA

#: Ułamek zakresu, po którego wykorzystaniu zachodzi „zakres_85_procent” (zostaje ≤ 15%).
PROG_85_PROCENT = 15


def klucz(kolumna: str) -> str:
    """Identyfikator konta jako 32 znaki szesnastkowe — z UUID albo z tekstu z kreskami."""
    return f"replace(lower(cast({kolumna} AS VARCHAR(36))), '-', '')"


GOSC = f"'%@{GOSC_DOMENA}'"
RUCHY = "platnosci_kredyty_ruchy"

ZDARZENIA_Z_DANYCH_SQL: dict[str, str] = {
    "wejscie_konto_probne": f"SELECT {klucz('u.id')}, 'wejscie_konto_probne', u.created_at "
    f"FROM portal_users u WHERE u.email LIKE {GOSC}",
    "rejestracja": f"SELECT {klucz('u.id')}, 'rejestracja', u.created_at "
    f"FROM portal_users u WHERE u.email NOT LIKE {GOSC}",
    "adres_potwierdzony": f"SELECT {klucz('u.id')}, 'adres_potwierdzony', u.email_confirmed_at "
    f"FROM portal_users u WHERE u.email_confirmed_at IS NOT NULL AND u.email NOT LIKE {GOSC}",
    # Pierwsze zadanie wynika z księgi: pierwsze obciążenie za przebieg agenta.
    "pierwsze_zadanie": f"SELECT {klucz('r.owner_id')}, 'pierwsze_zadanie', MIN(r.created_at) "
    f"FROM {RUCHY} r WHERE r.powod = 'przebieg' GROUP BY r.owner_id",
    "okres_probny_rozpoczety": f"SELECT {klucz('r.owner_id')}, 'okres_probny_rozpoczety', MIN(r.created_at) "
    f"FROM {RUCHY} r WHERE r.powod = 'okres-probny' GROUP BY r.owner_id",
    "platnosc_udana": f"SELECT {klucz('f.uzytkownik')}, 'platnosc_udana', f.oplacona_at "
    "FROM platnosci_faktury f WHERE f.status = 'paid' AND f.kwota_gr > 0 AND f.oplacona_at IS NOT NULL "
    "AND f.uzytkownik <> ''",
    # Chwila rezygnacji to ostatnia zmiana subskrypcji — dokładny moment niesie tylko zdarzenie Stripe.
    "rezygnacja_zlozona": f"SELECT {klucz('s.uzytkownik')}, 'rezygnacja_zlozona', s.updated_at "
    f"FROM platnosci_subskrypcje s WHERE (s.anuluj_na_koniec = TRUE OR s.status = '{STATUS_ANULOWANA}') "
    "AND s.uzytkownik <> ''",
    # Przejście przez próg: saldo przed obciążeniem powyżej 15% ostatniego przydziału, po nim — nie.
    "zakres_85_procent": f"SELECT {klucz('x.owner_id')}, 'zakres_85_procent', x.chwila FROM ("
    "SELECT r.owner_id, r.created_at AS chwila, r.saldo_po AS po, r.saldo_po - r.zmiana AS przed, "
    f"(SELECT p.saldo_po FROM {RUCHY} p WHERE p.owner_id = r.owner_id AND p.zmiana > 0 "
    "AND p.created_at <= r.created_at ORDER BY p.created_at DESC LIMIT 1) AS przydzial "
    f"FROM {RUCHY} r WHERE r.zmiana < 0) x WHERE x.przydzial > 0 "
    f"AND x.po * 100 <= {PROG_85_PROCENT} * x.przydzial AND x.przed * 100 > {PROG_85_PROCENT} * x.przydzial",
    "zakres_wyczerpany": f"SELECT {klucz('r.owner_id')}, 'zakres_wyczerpany', r.created_at FROM {RUCHY} r "
    f"WHERE r.zmiana < 0 AND r.saldo_po < {PROG_ZLECENIA} AND r.saldo_po - r.zmiana >= {PROG_ZLECENIA}",
    "doladowanie": f"SELECT {klucz('r.owner_id')}, 'doladowanie', r.created_at FROM {RUCHY} r "
    "WHERE r.powod = 'zakup' AND r.zmiana > 0",
    "zaproszenie_wyslane": f"SELECT {klucz('z.zaprosil_id')}, 'zaproszenie_wyslane', z.created_at "
    "FROM grupy_zaproszenia z",
    "zaproszenie_przyjete": f"SELECT {klucz('z.zaprosil_id')}, 'zaproszenie_przyjete', z.przyjete_at "
    "FROM grupy_zaproszenia z WHERE z.przyjete_at IS NOT NULL",
}

#: Widoki w kolejności zakładania (późniejsze korzystają z wcześniejszych).
WIDOKI: tuple[tuple[str, str], ...] = (
    (
        "lejek_konta",
        f"SELECT {klucz('u.id')} AS konto, "
        f"CASE WHEN u.email LIKE {GOSC} THEN 'probne' ELSE 'zarejestrowane' END AS rodzaj, "
        "u.plan AS plan, u.created_at AS zalozone_at, u.email_confirmed_at AS potwierdzone_at, "
        "CASE WHEN EXISTS (SELECT 1 FROM lejek_konta_testowe t WHERE t.konto_id = u.id) "
        f"OR EXISTS (SELECT 1 FROM {RUCHY} r WHERE r.owner_id = u.id AND r.powod = 'konto-testowe') "
        "THEN 1 ELSE 0 END AS testowe "
        "FROM portal_users u",
    ),
    (
        "konta_bez_testowych",
        "SELECT konto, rodzaj, plan, zalozone_at, potwierdzone_at FROM lejek_konta WHERE testowe = 0",
    ),
    (
        "lejek_zdarzenia_wszystkie",
        f"SELECT {klucz('e.konto_id')} AS konto, e.zdarzenie AS zdarzenie, e.chwila AS chwila "
        "FROM lejek_zdarzenia e UNION ALL " + " UNION ALL ".join(ZDARZENIA_Z_DANYCH_SQL.values()),
    ),
    (
        "lejek_zdarzenia_klientow",
        "SELECT z.konto, z.zdarzenie, z.chwila, k.rodzaj FROM lejek_zdarzenia_wszystkie z "
        "JOIN konta_bez_testowych k ON k.konto = z.konto",
    ),
    (
        "lejek_zrodla_klientow",
        "SELECT k.konto, k.rodzaj, s.utm_source, s.utm_medium, s.utm_campaign, s.utm_content, s.utm_term, "
        "s.strona_wejscia, s.domena_odsylajaca, s.wezwanie, s.zapisane_at "
        f"FROM lejek_zrodla_wejscia s JOIN konta_bez_testowych k ON k.konto = {klucz('s.konto_id')}",
    ),
)
NAZWY_WIDOKOW: tuple[str, ...] = tuple(nazwa for nazwa, _ in WIDOKI)

# Zestawienia pulpitu (plan lejka S27) — tylko PostgreSQL: daty w polskiej strefie czasowej
# i agregaty z FILTER. Każde stoi na widokach bez kont testowych.
STREFA = "Europe/Warsaw"
WIDOKI_POSTGRES: tuple[tuple[str, str], ...] = (
    (
        "lejek_etapy_dzienne",
        f"SELECT CAST(z.chwila AT TIME ZONE '{STREFA}' AS DATE) AS dzien, z.zdarzenie, z.rodzaj, "
        "count(DISTINCT z.konto) AS konta, count(*) AS zdarzenia "
        "FROM lejek_zdarzenia_klientow z GROUP BY 1, 2, 3",
    ),
    (
        "lejek_kohorty_tygodniowe",
        f"SELECT CAST(date_trunc('week', k.zalozone_at AT TIME ZONE '{STREFA}') AS DATE) AS tydzien, "
        "k.rodzaj, count(DISTINCT k.konto) AS konta, "
        + ", ".join(
            f"count(DISTINCT z.konto) FILTER (WHERE z.zdarzenie = '{nazwa}') AS {nazwa}"
            for nazwa in ZDARZENIA
        )
        + " FROM konta_bez_testowych k LEFT JOIN lejek_zdarzenia_klientow z ON z.konto = k.konto "
        "GROUP BY 1, 2",
    ),
    (
        "lejek_aktywacja",
        "SELECT k.konto, k.rodzaj, k.zalozone_at, "
        "min(z.chwila) FILTER (WHERE z.zdarzenie = 'pierwsze_zadanie') AS pierwsze_zadanie_at, "
        "min(z.chwila) FILTER (WHERE z.zdarzenie = 'plik_wynikowy_pobrany') AS pierwszy_plik_at, "
        "min(z.chwila) FILTER (WHERE z.zdarzenie = 'platnosc_udana') AS pierwsza_platnosc_at "
        "FROM konta_bez_testowych k LEFT JOIN lejek_zdarzenia_klientow z ON z.konto = k.konto "
        "GROUP BY k.konto, k.rodzaj, k.zalozone_at",
    ),
    (
        "lejek_przychod_dzienny",
        f"SELECT CAST(f.oplacona_at AT TIME ZONE '{STREFA}' AS DATE) AS dzien, count(*) AS faktury, "
        "sum(f.kwota_gr) AS kwota_gr FROM platnosci_faktury f "
        f"JOIN konta_bez_testowych k ON k.konto = {klucz('f.uzytkownik')} "
        "WHERE f.status = 'paid' AND f.kwota_gr > 0 AND f.oplacona_at IS NOT NULL GROUP BY 1",
    ),
    (
        "lejek_subskrypcje",
        "SELECT s.plan_kod AS plan, s.status, s.okres, count(*) AS subskrypcje, "
        "count(*) FILTER (WHERE s.anuluj_na_koniec) AS z_rezygnacja FROM platnosci_subskrypcje s "
        f"JOIN konta_bez_testowych k ON k.konto = {klucz('s.uzytkownik')} GROUP BY 1, 2, 3",
    ),
    # Marża planów tygodniowo (plan lejka S36): przychód z faktur, praca i koszt z księgi kredytów.
    (marza.WIDOK, marza.widok_sql()),
)
#: Rola pulpitu (Metabase): czyta wyłącznie widoki kont klientów. ``lejek_konta`` i
#: ``lejek_zdarzenia_wszystkie`` niosą też konta testowe, więc zostają poza nią.
ROLA_ANALITYCZNA = "lejek_analityka"
WIDOKI_ANALITYKI: tuple[str, ...] = (
    "konta_bez_testowych",
    "lejek_zdarzenia_klientow",
    "lejek_zrodla_klientow",
    *(nazwa for nazwa, _ in WIDOKI_POSTGRES),
)


def polecenia_sql(postgres: bool) -> list[str]:
    """Polecenia zakładające widoki: w PostgreSQL ``CREATE OR REPLACE`` (zachowuje uprawnienia
    roli analitycznej) razem z zestawieniami pulpitu, w SQLite — usunięcie i utworzenie od nowa."""
    if postgres:
        return [
            f"CREATE OR REPLACE VIEW {nazwa} AS {zapytanie}" for nazwa, zapytanie in WIDOKI + WIDOKI_POSTGRES
        ]
    return [f"DROP VIEW IF EXISTS {nazwa}" for nazwa in reversed(NAZWY_WIDOKOW)] + [
        f"CREATE VIEW {nazwa} AS {zapytanie}" for nazwa, zapytanie in WIDOKI
    ]


def polecenia_roli(rola: str = ROLA_ANALITYCZNA) -> list[str]:
    """Rola tylko do odczytu z dostępem wyłącznie do widoków klientów (wykonuje superużytkownik).

    Widok w PostgreSQL czyta tabele uprawnieniami właściciela widoku, więc rola nie dostaje
    żadnej tabeli: ``SELECT`` na ``portal_users`` kończy się odmową. Hasło ustawia operator
    osobno (``\\password``), nigdy w pliku.
    """
    if not re.fullmatch(r"[a-z_][a-z0-9_]{0,62}", rola):
        raise ValueError(f"Niepoprawna nazwa roli: {rola}")
    return [
        f"DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '{rola}') THEN "
        f"CREATE ROLE {rola} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT CONNECTION LIMIT 5; "
        "END IF; END $$",
        f"ALTER ROLE {rola} SET default_transaction_read_only = on",
        f"ALTER ROLE {rola} SET statement_timeout = '60s'",
        f"DO $$ BEGIN EXECUTE format('GRANT CONNECT ON DATABASE %I TO {rola}', current_database()); END $$",
        f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {rola}",
        f"GRANT USAGE ON SCHEMA public TO {rola}",
        f"GRANT SELECT ON {', '.join(WIDOKI_ANALITYKI)} TO {rola}",
    ]


def plik_sql(rola: str = ROLA_ANALITYCZNA) -> str:
    """Treść deploy/lejek/widoki.sql: widoki i rola pulpitu w jednej transakcji."""
    naglowek = (
        "-- Widoki zestawień lejka i rola pulpitu tylko do odczytu (plany lejka S17 i S27).\n"
        "-- Plik generowany: python -m nexus.lejek.widoki > deploy/lejek/widoki.sql — nie edytować\n"
        "-- ręcznie, zgodność z kodem sprawdza backend/tests/test_lejek.py.\n"
        "-- Wykonuje superużytkownik w bazie etapu, np.:\n"
        "--   psql -d nexus -v ON_ERROR_STOP=1 -f deploy/lejek/widoki.sql\n"
        "-- Hasło roli osobno: \\password " + rola + "; dostęp w pg_hba — tor serwera.\n"
    )
    polecenia = ["BEGIN", *polecenia_sql(postgres=True), *polecenia_roli(rola), "COMMIT"]
    return naglowek + "".join(f"{polecenie};\n" for polecenie in polecenia)


async def utworz_widoki(database: Database) -> tuple[str, ...]:
    """Zakłada albo odświeża widoki lejka (tabele muszą już istnieć — ``create_schema``)."""
    async with database.engine.begin() as polaczenie:
        postgres = polaczenie.dialect.name == "postgresql"
        for polecenie in polecenia_sql(postgres):
            await polaczenie.execute(text(polecenie))
    return NAZWY_WIDOKOW + (tuple(nazwa for nazwa, _ in WIDOKI_POSTGRES) if postgres else ())


async def usun_widoki(database: Database) -> None:
    """Usuwa widoki lejka (np. przed ``drop_all`` na PostgreSQL albo przy wycofaniu)."""
    async with database.engine.begin() as polaczenie:
        for nazwa in reversed(NAZWY_WIDOKOW + tuple(nazwa for nazwa, _ in WIDOKI_POSTGRES)):
            await polaczenie.execute(text(f"DROP VIEW IF EXISTS {nazwa}"))


if __name__ == "__main__":
    sys.stdout.write(plik_sql())
