# Pulpit lejka: widoki, rola tylko do odczytu i Metabase

Pulpit lejka sprzedażowego (plan lejka S27) stoi na widokach bez kont testowych (S17) i czyta
je rolą, która nie widzi żadnej tabeli. Opis zdarzeń i widoków: `docs/lejek/utm.md`.

| Plik | Co to jest |
|---|---|
| `widoki.sql` | widoki zestawień i rola `lejek_analityka` — **generowany** (`cd backend && python -m nexus.lejek.widoki > ../deploy/lejek/widoki.sql`); zgodność z kodem sprawdza `backend/tests/test_lejek.py` |
| `../../tools/lejek/metabase_pulpit.py` | połączenie, kolekcja „Lejek”, 8 pytań SQL i pulpit „Lejek sprzedażowy” w Metabase przez API; `--sql` wypisuje te same zapytania do ręcznego sprawdzenia |

## Kolejność (operator, po wydaniu z tym kodem)

1. Widoki w bazie etapu — rolą aplikacji, żeby to ona była ich właścicielem:
   `deploy/nexus-cli.sh lejek widoki` (produkcja) i `deploy/nexus-cli.sh --przedsionek lejek widoki`.
2. Rola pulpitu — superużytkownik w tej samej bazie (plik powtarza widoki przez `CREATE OR REPLACE`,
   który zachowuje właściciela, i zakłada rolę; bezpieczny do powtórzenia):
   `psql -h /danaco/nexus/aplikacja/produkcja/dane/run -p 5433 -U postgres -d nexus -v ON_ERROR_STOP=1 -f deploy/lejek/widoki.sql`,
   potem `\password lejek_analityka` (hasło do pliku sekretów z prawami 600 — nigdy do repozytorium).
3. Dostęp roli w `pg_hba.conf` (tor serwera): wyłącznie `127.0.0.1/32`, `scram-sha-256`, baza etapu.
   Rola ma `default_transaction_read_only=on`, `statement_timeout=60s`, limit 5 połączeń i `SELECT`
   tylko na widokach klientów — `SELECT` na `portal_users` kończy się odmową.
4. Metabase OSS (`/danaco/programy/bin/metabase`) jako usługa tylko na `127.0.0.1` z bazą metadanych
   w PostgreSQL (nie H2): `MB_DB_TYPE=postgres`, `MB_DB_CONNECTION_URI=…`, `MB_JETTY_HOST=127.0.0.1`,
   `MB_JETTY_PORT=…`, `MB_ANON_TRACKING_ENABLED=false`, `MB_CHECK_FOR_UPDATES=false`. Jednostka systemd
   i ewentualne wystawienie przez bramę — tor serwera. Pierwsze uruchomienie: konto administratora
   w przeglądarce albo przez `POST /api/setup`.
5. Pulpit:
   ```
   METABASE_HASLO=… LEJEK_ANALITYKA_HASLO=… python tools/lejek/metabase_pulpit.py \
     --adres http://127.0.0.1:<port> --email <administrator> --pg-host 127.0.0.1 --pg-port 5433 --pg-baza nexus
   ```
   Kolejne uruchomienia aktualizują pytania i układ zamiast zakładać nowe (połączenie z bazą —
   po nazwie; bez `--pg-baza` skrypt korzysta z istniejącego).
6. Sprawdzenie: `python tools/lejek/metabase_pulpit.py --sql > pytania.sql` i
   `psql -U lejek_analityka … -f pytania.sql` — wyniki mają być identyczne z pulpitem.

## Cofnięcie

W Metabase: archiwizacja kolekcji „Lejek” i usunięcie połączenia. W bazie (superużytkownik):
`DROP OWNED BY lejek_analityka; DROP ROLE lejek_analityka;`. Widoki mogą zostać (tylko odczyt);
usuwa je `DROP VIEW` w kolejności odwrotnej do `widoki.sql`.

## Czego pulpit nie pokazuje

Mianowników wejścia (odwiedzający, wejścia na `/wyprobuj`): liczą je agregaty dziennika dostępu
(plan SEO Z11, lejka S23), które nie trafiają do bazy aplikacji. Etapy 1–2 tabeli wskaźników
zestawia się z nich osobno, dopóki agregaty nie mają własnej tabeli.
