#!/usr/bin/env python3
"""Pulpit lejka w Metabase (plan lejka S27): pytania SQL na widokach bez kont testowych.

Skrypt zakłada (albo aktualizuje — można go powtarzać) w działającej instancji Metabase:
połączenie z bazą etapu przez rolę tylko do odczytu ``lejek_analityka``, kolekcję „Lejek”,
pytania SQL i pulpit „Lejek sprzedażowy”. Każde pytanie czyta wyłącznie widoki z
deploy/lejek/widoki.sql, więc liczby pulpitu to z definicji wynik ręcznego SELECT — ``--sql``
wypisuje te same zapytania do sprawdzenia w psql.

  python narzedzia/lejek/metabase_pulpit.py --sql
  METABASE_HASLO=… LEJEK_ANALITYKA_HASLO=… python narzedzia/lejek/metabase_pulpit.py \\
      --adres http://127.0.0.1:3000 --email admin@danaco-group.pl --pg-baza nexus

Hasła wyłącznie ze zmiennych środowiska albo z pytania; skrypt ich nie zapisuje ani nie wypisuje.
Kolejność kroków i uruchomienie Metabase: deploy/lejek/README.md.
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys
from dataclasses import dataclass
from typing import Any

import httpx

KOLEKCJA = "Lejek"
PULPIT = "Lejek sprzedażowy"
BAZA = "Nexus — lejek (tylko odczyt)"
#: Kolejność etapów lejka — jak taksonomia w backend/nexus/lejek/zdarzenia.py.
ETAPY = (
    "wejscie_konto_probne",
    "pierwsze_zadanie",
    "plik_wynikowy_pobrany",
    "rejestracja",
    "adres_potwierdzony",
    "plany_obejrzane",
    "kasa_otwarta",
    "okres_probny_rozpoczety",
    "platnosc_udana",
    "platnosc_nieudana",
    "rezygnacja_zlozona",
    "zakres_85_procent",
    "zakres_wyczerpany",
    "doladowanie",
    "zaproszenie_wyslane",
    "zaproszenie_przyjete",
)
_KOLEJNOSC = "ARRAY[" + ", ".join(f"'{etap}'" for etap in ETAPY) + "]::text[]"
_W_24H = "pierwszy_plik_at <= zalozone_at + interval '24 hours'"


@dataclass(frozen=True)
class Pytanie:
    nazwa: str
    sql: str
    wykres: str
    #: Położenie na pulpicie (siatka 24 kolumn): kolumna, wiersz, szerokość, wysokość.
    miejsce: tuple[int, int, int, int]


PYTANIA: tuple[Pytanie, ...] = (
    Pytanie(
        "Lejek klientów — ostatnie 30 dni",
        'SELECT zdarzenie AS "Etap", count(DISTINCT konto) AS "Konta"\n'
        "FROM lejek_zdarzenia_klientow\n"
        "WHERE chwila >= now() - interval '30 days'\n"
        "GROUP BY zdarzenie\n"
        f"ORDER BY array_position({_KOLEJNOSC}, zdarzenie::text)",
        "row",
        (0, 0, 12, 8),
    ),
    Pytanie(
        "Wskaźniki lejka i cele",
        "SELECT 'Aktywacja: konto próbne → wynik w 24 h' AS \"Wskaźnik\",\n"
        f"  round(100.0 * count(*) FILTER (WHERE rodzaj = 'probne' AND {_W_24H})\n"
        "    / nullif(count(*) FILTER (WHERE rodzaj = 'probne'), 0), 1) AS \"Wartość [%]\",\n"
        "  '2 × wartości bazowej; mediana do wyniku < 5 min (dzień 90)' AS \"Cel\"\n"
        "FROM lejek_aktywacja\n"
        "UNION ALL\n"
        "SELECT 'Okres próbny → płatność',\n"
        "  round(100.0 * count(DISTINCT konto) FILTER (WHERE zdarzenie = 'platnosc_udana')\n"
        "    / nullif(count(DISTINCT konto) FILTER (WHERE zdarzenie = 'okres_probny_rozpoczety'), 0), 1),\n"
        "  '48,8% (wzorzec), minimum robocze 30%'\n"
        "FROM lejek_zdarzenia_klientow\n"
        "UNION ALL\n"
        "SELECT 'Otwarcie kasy → płatność',\n"
        "  round(100.0 * count(DISTINCT konto) FILTER (WHERE zdarzenie = 'platnosc_udana')\n"
        "    / nullif(count(DISTINCT konto) FILTER (WHERE zdarzenie = 'kasa_otwarta'), 0), 1),\n"
        "  'wzrost względem 4 tygodni bazowych'\n"
        "FROM lejek_zdarzenia_klientow\n"
        "UNION ALL\n"
        "SELECT 'Subskrypcje z rezygnacją',\n"
        "  round(100.0 * sum(z_rezygnacja) / nullif(sum(subskrypcje), 0), 1),\n"
        "  'odpływ ≤ 10% miesięcznie (założenie)'\n"
        "FROM lejek_subskrypcje",
        "table",
        (12, 0, 12, 8),
    ),
    Pytanie(
        "Lejek dzienny — konta według etapu (90 dni)",
        'SELECT dzien AS "Dzień", zdarzenie AS "Etap", CAST(sum(konta) AS integer) AS "Konta"\n'
        "FROM lejek_etapy_dzienne\n"
        "WHERE dzien >= current_date - 90\n"
        "GROUP BY 1, 2\n"
        "ORDER BY 1, 2",
        "line",
        (0, 8, 24, 8),
    ),
    Pytanie(
        "Kohorty tygodniowe",
        'SELECT tydzien AS "Tydzień założenia", rodzaj AS "Konto", konta AS "Konta",\n'
        '  pierwsze_zadanie AS "Pierwsze zadanie", plik_wynikowy_pobrany AS "Pobrany wynik",\n'
        '  rejestracja AS "Rejestracja", okres_probny_rozpoczety AS "Okres próbny",\n'
        '  platnosc_udana AS "Płatność", rezygnacja_zlozona AS "Rezygnacja"\n'
        "FROM lejek_kohorty_tygodniowe\n"
        "ORDER BY 1 DESC, 2",
        "table",
        (0, 16, 24, 8),
    ),
    Pytanie(
        "Aktywacja kont próbnych w 24 h (tygodniowo)",
        "SELECT CAST(date_trunc('week', zalozone_at AT TIME ZONE 'Europe/Warsaw') AS DATE) AS \"Tydzień\",\n"
        '  count(*) AS "Konta próbne",\n'
        f'  count(*) FILTER (WHERE {_W_24H}) AS "Wynik w 24 h",\n'
        f'  round(100.0 * count(*) FILTER (WHERE {_W_24H}) / nullif(count(*), 0), 1) AS "Aktywacja [%]",\n'
        "  round(CAST(percentile_cont(0.5) WITHIN GROUP\n"
        "    (ORDER BY extract(epoch FROM pierwszy_plik_at - zalozone_at) / 60) AS numeric), 1)\n"
        '    AS "Mediana do wyniku [min]"\n'
        "FROM lejek_aktywacja\n"
        "WHERE rodzaj = 'probne'\n"
        "GROUP BY 1\n"
        "ORDER BY 1 DESC",
        "table",
        (0, 24, 12, 7),
    ),
    Pytanie(
        "Źródła wejścia",
        "SELECT coalesce(nullif(utm_source, ''), '(wprost)') AS \"Źródło\",\n"
        "  coalesce(nullif(utm_medium, ''), '—') AS \"Kanał\",\n"
        "  coalesce(nullif(utm_campaign, ''), '—') AS \"Kampania\",\n"
        '  count(*) AS "Konta", count(*) FILTER (WHERE rodzaj = \'zarejestrowane\') AS "Zarejestrowane"\n'
        "FROM lejek_zrodla_klientow\n"
        "GROUP BY 1, 2, 3\n"
        "ORDER BY 4 DESC",
        "table",
        (12, 24, 12, 7),
    ),
    Pytanie(
        "Przychód dzienny",
        'SELECT dzien AS "Dzień", faktury AS "Faktury", round(kwota_gr / 100.0, 2) AS "Kwota [zł]"\n'
        "FROM lejek_przychod_dzienny\n"
        "ORDER BY 1 DESC",
        "table",
        (0, 31, 12, 7),
    ),
    Pytanie(
        "Subskrypcje według planu",
        'SELECT plan AS "Plan", status AS "Stan", okres AS "Okres", subskrypcje AS "Subskrypcje",\n'
        '  z_rezygnacja AS "Z rezygnacją"\n'
        "FROM lejek_subskrypcje\n"
        "ORDER BY 1, 2",
        "table",
        (12, 31, 12, 7),
    ),
    # Plan lejka S36: puste kwoty = brak parametru raportu (nexus-cli lejek marza --ustaw …).
    Pytanie(
        "Marża planów — 8 tygodni",
        'SELECT tydzien AS "Tydzień", plan AS "Plan", faktury AS "Faktury",\n'
        '  round(przychod_brutto_gr / 100.0, 2) AS "Przychód brutto [zł]",\n'
        '  round(przychod_netto_gr / 100.0, 2) AS "Przychód netto [zł]",\n'
        '  round(koszt_silnika_gr / 100.0, 2) AS "Koszt silnika [zł]",\n'
        '  round(marza_gr / 100.0, 2) AS "Marża [zł]", marza_proc AS "Marża [%]",\n'
        '  kredyty_zuzyte AS "Kredyty zużyte", wykorzystanie_4_tyg_proc AS "Wykorzystanie 4 tyg. [%]",\n'
        '  koszt_cennikowy_usd AS "Koszt cennikowy [USD]"\n'
        "FROM lejek_marza_tygodniowa\n"
        "WHERE tydzien >= CAST(date_trunc('week', now() AT TIME ZONE 'Europe/Warsaw') AS DATE) - 49\n"
        "ORDER BY 1 DESC, 2",
        "table",
        (0, 38, 24, 8),
    ),
)


class BladPulpitu(RuntimeError):
    """Metabase odrzucił żądanie albo brakuje danych do połączenia."""


def _json(odpowiedz: httpx.Response, krok: str) -> Any:
    if odpowiedz.status_code >= 400:
        raise BladPulpitu(f"{krok}: HTTP {odpowiedz.status_code} {odpowiedz.text[:300]}")
    return odpowiedz.json() if odpowiedz.content else {}


def _lista(dane: Any) -> list[dict[str, Any]]:
    """Metabase zwraca listę wprost albo w polu ``data`` (zależnie od wersji i punktu)."""
    return dane.get("data", []) if isinstance(dane, dict) else list(dane)


def zaloguj(klient: httpx.Client, email: str, haslo: str) -> None:
    sesja = _json(klient.post("/api/session", json={"username": email, "password": haslo}), "logowanie")
    klient.headers["X-Metabase-Session"] = sesja["id"]


def baza_danych(klient: httpx.Client, nazwa: str, szczegoly: dict[str, Any] | None) -> int:
    """Połączenie Metabase z bazą etapu; zakładane tylko, gdy jeszcze go nie ma."""
    for baza in _lista(_json(klient.get("/api/database"), "lista baz")):
        if baza.get("name") == nazwa:
            return int(baza["id"])
    if szczegoly is None:
        raise BladPulpitu(f"Nie ma połączenia „{nazwa}” — podaj --pg-baza i hasło roli, żeby je założyć.")
    nowa = _json(
        klient.post("/api/database", json={"engine": "postgres", "name": nazwa, "details": szczegoly}),
        "nowe połączenie z bazą",
    )
    return int(nowa["id"])


def kolekcja(klient: httpx.Client, nazwa: str = KOLEKCJA) -> int:
    for pozycja in _lista(_json(klient.get("/api/collection"), "lista kolekcji")):
        if (
            pozycja.get("name") == nazwa
            and not pozycja.get("archived")
            and isinstance(pozycja.get("id"), int)
        ):
            return int(pozycja["id"])
    return int(
        _json(klient.post("/api/collection", json={"name": nazwa, "parent_id": None}), "nowa kolekcja")["id"]
    )


def _elementy(klient: httpx.Client, kolekcja_id: int, rodzaj: str) -> dict[str, int]:
    dane = _json(
        klient.get(f"/api/collection/{kolekcja_id}/items", params={"models": rodzaj}), "zawartość kolekcji"
    )
    return {pozycja["name"]: int(pozycja["id"]) for pozycja in _lista(dane) if pozycja.get("model") == rodzaj}


def karty(klient: httpx.Client, kolekcja_id: int, baza_id: int) -> dict[str, int]:
    """Pytania pulpitu: nowe zakłada, istniejące (po nazwie) aktualizuje."""
    istniejace = _elementy(klient, kolekcja_id, "card")
    wynik: dict[str, int] = {}
    for pytanie in PYTANIA:
        tresc = {
            "name": pytanie.nazwa,
            "dataset_query": {"database": baza_id, "type": "native", "native": {"query": pytanie.sql}},
            "display": pytanie.wykres,
            "visualization_settings": {},
            "collection_id": kolekcja_id,
        }
        if pytanie.nazwa in istniejace:
            identyfikator = istniejace[pytanie.nazwa]
            _json(klient.put(f"/api/card/{identyfikator}", json=tresc), f"pytanie „{pytanie.nazwa}”")
        else:
            identyfikator = int(
                _json(klient.post("/api/card", json=tresc), f"pytanie „{pytanie.nazwa}”")["id"]
            )
        wynik[pytanie.nazwa] = identyfikator
    return wynik


def pulpit(klient: httpx.Client, kolekcja_id: int, identyfikatory: dict[str, int]) -> int:
    """Pulpit z pytaniami w ustalonym układzie (poprzedni układ jest zastępowany w całości)."""
    istniejace = _elementy(klient, kolekcja_id, "dashboard")
    if PULPIT in istniejace:
        pulpit_id = istniejace[PULPIT]
    else:
        pulpit_id = int(
            _json(
                klient.post("/api/dashboard", json={"name": PULPIT, "collection_id": kolekcja_id}),
                "nowy pulpit",
            )["id"]
        )
    dashcards = [
        {
            "id": -(numer + 1),
            "card_id": identyfikatory[pytanie.nazwa],
            "col": pytanie.miejsce[0],
            "row": pytanie.miejsce[1],
            "size_x": pytanie.miejsce[2],
            "size_y": pytanie.miejsce[3],
            "parameter_mappings": [],
            "visualization_settings": {},
        }
        for numer, pytanie in enumerate(PYTANIA)
    ]
    _json(klient.put(f"/api/dashboard/{pulpit_id}", json={"dashcards": dashcards}), "układ pulpitu")
    return pulpit_id


def zbuduj(
    klient: httpx.Client, email: str, haslo: str, szczegoly: dict[str, Any] | None, nazwa_bazy: str
) -> int:
    """Całość: logowanie, połączenie, kolekcja, pytania, pulpit. Zwraca identyfikator pulpitu."""
    zaloguj(klient, email, haslo)
    baza_id = baza_danych(klient, nazwa_bazy, szczegoly)
    kolekcja_id = kolekcja(klient)
    return pulpit(klient, kolekcja_id, karty(klient, kolekcja_id, baza_id))


def sql_do_sprawdzenia() -> str:
    return "".join(f"-- {pytanie.nazwa}\n{pytanie.sql};\n\n" for pytanie in PYTANIA)


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Pulpit lejka w Metabase (S27).")
    parser.add_argument("--sql", action="store_true", help="Wypisz zapytania pytań i zakończ")
    parser.add_argument("--adres", default="http://127.0.0.1:3000")
    parser.add_argument("--email", help="Konto administratora Metabase")
    parser.add_argument("--baza-nazwa", default=BAZA, help="Nazwa połączenia w Metabase")
    parser.add_argument("--pg-host", default="127.0.0.1")
    parser.add_argument("--pg-port", type=int, default=5433)
    parser.add_argument("--pg-baza", default="", help="Baza etapu (nexus albo nexus_przedsionek)")
    parser.add_argument("--pg-uzytkownik", default="lejek_analityka")
    args = parser.parse_args(argumenty)
    if args.sql:
        sys.stdout.write(sql_do_sprawdzenia())
        return 0
    if not args.email:
        parser.error("--email jest wymagany")
    haslo = os.environ.get("METABASE_HASLO") or getpass.getpass(f"Hasło Metabase dla {args.email}: ")
    szczegoly = None
    if args.pg_baza:
        haslo_roli = os.environ.get("LEJEK_ANALITYKA_HASLO") or getpass.getpass(
            f"Hasło roli {args.pg_uzytkownik}: "
        )
        szczegoly = {
            "host": args.pg_host,
            "port": args.pg_port,
            "dbname": args.pg_baza,
            "user": args.pg_uzytkownik,
            "password": haslo_roli,
            "ssl": False,
        }
    try:
        with httpx.Client(base_url=args.adres, timeout=60) as klient:
            pulpit_id = zbuduj(klient, args.email, haslo, szczegoly, args.baza_nazwa)
    except (BladPulpitu, httpx.HTTPError) as blad:
        print(str(blad), file=sys.stderr)
        return 1
    print(f"Pulpit „{PULPIT}”: {args.adres.rstrip('/')}/dashboard/{pulpit_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
