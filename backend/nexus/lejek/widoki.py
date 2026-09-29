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
"""

from __future__ import annotations

from sqlalchemy import text

from nexus.api.auth import GOSC_DOMENA
from nexus.db import Database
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


def polecenia_sql(postgres: bool) -> list[str]:
    """Polecenia zakładające widoki: w PostgreSQL ``CREATE OR REPLACE`` (zachowuje uprawnienia
    roli analitycznej), w SQLite — usunięcie i utworzenie od nowa."""
    if postgres:
        return [f"CREATE OR REPLACE VIEW {nazwa} AS {zapytanie}" for nazwa, zapytanie in WIDOKI]
    return [f"DROP VIEW IF EXISTS {nazwa}" for nazwa in reversed(NAZWY_WIDOKOW)] + [
        f"CREATE VIEW {nazwa} AS {zapytanie}" for nazwa, zapytanie in WIDOKI
    ]


async def utworz_widoki(database: Database) -> tuple[str, ...]:
    """Zakłada albo odświeża widoki lejka (tabele muszą już istnieć — ``create_schema``)."""
    async with database.engine.begin() as polaczenie:
        postgres = polaczenie.dialect.name == "postgresql"
        for polecenie in polecenia_sql(postgres):
            await polaczenie.execute(text(polecenie))
    return NAZWY_WIDOKOW


async def usun_widoki(database: Database) -> None:
    """Usuwa widoki lejka (np. przed ``drop_all`` na PostgreSQL albo przy wycofaniu)."""
    async with database.engine.begin() as polaczenie:
        for nazwa in reversed(NAZWY_WIDOKOW):
            await polaczenie.execute(text(f"DROP VIEW IF EXISTS {nazwa}"))
