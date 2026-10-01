# postgresql

PostgreSQL 18: serwer bazy danych (zwykle przez pg_ctl albo usluge systemd).

Osobna kopia narzędzi agenta w /danaco/programy/serwery (jej sumy i wersja: `WERSJA`); usługa danaco-nexus-postgres działa z własnej instalacji w /danaco/uslugi/postgresql, a zmiany jednej nie dotykają drugiej. Piaskownica `run_program` nie montuje /danaco/uslugi.

## Polecenia

- `postgres` — PostgreSQL 18: serwer bazy danych (zwykle przez pg_ctl albo usluge systemd). Kiedy: narzedzie serwera PostgreSQL.
- `pg_config` — PostgreSQL 18: wypisuje parametry instalacji (katalogi, flagi kompilacji). Kiedy: narzedzie serwera PostgreSQL.
- `pg_ctl` — PostgreSQL 18: zaklada, uruchamia, zatrzymuje i przeladowuje serwer bazy. Kiedy: narzedzie serwera PostgreSQL.
- `pg_checksums` — PostgreSQL 18: wlacza, wylacza i sprawdza sumy kontrolne danych klastra. Kiedy: narzedzie serwera PostgreSQL.
- `pg_rewind` — PostgreSQL 18: synchronizuje klaster z inna kopia po rozejsciu historii. Kiedy: narzedzie serwera PostgreSQL.
- `pg_resetwal` — PostgreSQL 18: zeruje dziennik WAL uszkodzonego klastra (ostatecznosc). Kiedy: narzedzie serwera PostgreSQL.
- `psql` — PostgreSQL 18: konsola SQL - zapytania, skrypty, import i eksport CSV. Kiedy: zapytanie SQL do bazy PostgreSQL; wykonanie skryptu .sql.
- `oid2name` — PostgreSQL 18: tlumaczy OID i pliki na dysku na nazwy obiektow bazy. Kiedy: ustalenie, do czego nalezy plik w katalogu danych.
- `pg_basebackup` — PostgreSQL 18: kopia binarna calego klastra z dzialajacego serwera. Kiedy: pelna kopia klastra, zalozenie repliki.
- `clusterdb` — PostgreSQL 18: ponownie porzadkuje tabele wedlug indeksu (CLUSTER). Kiedy: uporzadkowanie tabel wczesniej klastrowanych.
- `pg_amcheck` — PostgreSQL 18: sprawdza tabele i indeksy bazy pod katem uszkodzen. Kiedy: narzedzie serwera PostgreSQL.
- `initdb` — PostgreSQL 18: zaklada nowy klaster bazy danych (katalog danych). Kiedy: narzedzie serwera PostgreSQL.
- `pg_upgrade` — PostgreSQL 18: przenosi klaster na inna glowna wersje PostgreSQL. Kiedy: narzedzie serwera PostgreSQL.
- `pg_receivewal` — PostgreSQL 18: odbiera strumien WAL z serwera (archiwum ciagle). Kiedy: narzedzie serwera PostgreSQL.
- `pg_dump` — PostgreSQL 18: zapis jednej bazy do skryptu SQL albo archiwum. Kiedy: kopia zapasowa bazy; przeniesienie bazy na inny serwer.
- `vacuumlo` — PostgreSQL 18: usuwa osierocone duze obiekty (large objects). Kiedy: sprzatanie nieuzywanych duzych obiektow.
- `pg_verifybackup` — PostgreSQL 18: sprawdza kopie zapasowa wedlug jej manifestu. Kiedy: narzedzie serwera PostgreSQL.
- `pg_dumpall` — PostgreSQL 18: zapis calego klastra z rolami do skryptu SQL. Kiedy: kopia calego klastra razem z rolami.
- `pg_createsubscriber` — PostgreSQL 18: zamienia replike fizyczna w replike logiczna. Kiedy: przejscie z replikacji fizycznej na logiczna.
- `pg_test_fsync` — PostgreSQL 18: mierzy szybkosc zapisu synchronicznego dysku. Kiedy: dobor ustawien zapisu WAL do dysku.
- `pg_recvlogical` — PostgreSQL 18: obsluguje strumienie dekodowania logicznego. Kiedy: narzedzie serwera PostgreSQL.
- `vacuumdb` — PostgreSQL 18: odkurza i analizuje bazy (VACUUM, ANALYZE). Kiedy: porzadki i odswiezenie statystyk po duzych zmianach.
- `pg_isready` — PostgreSQL 18: sprawdza, czy serwer przyjmuje polaczenia. Kiedy: sprawdzenie, czy baza dziala.
- `pg_combinebackup` — PostgreSQL 18: sklada kopie przyrostowe w pelna kopie. Kiedy: odtwarzanie z kopii przyrostowych.
- `pg_test_timing` — PostgreSQL 18: mierzy narzut pomiaru czasu w systemie. Kiedy: diagnostyka EXPLAIN ANALYZE.
- `createuser` — PostgreSQL 18: zaklada nowa role (uzytkownika) bazy. Kiedy: nowy uzytkownik bazy.
- `pg_waldump` — PostgreSQL 18: odczytuje pliki WAL do diagnostyki. Kiedy: narzedzie serwera PostgreSQL.
- `pg_walsummary` — PostgreSQL 18: wypisuje zawartosc podsumowan WAL. Kiedy: diagnostyka kopii przyrostowych.
- `pg_archivecleanup` — PostgreSQL 18: usuwa stare pliki WAL z archiwum. Kiedy: narzedzie serwera PostgreSQL.
- `pg_restore` — PostgreSQL 18: odtwarza baze z archiwum pg_dump. Kiedy: odtworzenie bazy z kopii pg_dump.
- `pg_controldata` — PostgreSQL 18: wypisuje dane kontrolne klastra. Kiedy: narzedzie serwera PostgreSQL.
- `dropuser` — PostgreSQL 18: usuwa role (uzytkownika) bazy. Kiedy: usuniecie uzytkownika bazy.
- `reindexdb` — PostgreSQL 18: przebudowuje indeksy bazy. Kiedy: przebudowa uszkodzonych albo rozdetych indeksow.
- `createdb` — PostgreSQL 18: zaklada nowa baze danych. Kiedy: nowa baza w istniejacym klastrze.
- `pgbench` — PostgreSQL 18: test wydajnosci bazy. Kiedy: pomiar wydajnosci serwera bazy.
- `dropdb` — PostgreSQL 18: usuwa baze danych. Kiedy: usuniecie zbednej bazy.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nakładki same ustawiają LD_LIBRARY_PATH biblioteki libpq z tego katalogu, więc plików stąd nie wołaj wprost.

## Zawartość


## Sprawdzenie działania

```bash
/danaco/programy/bin/postgres --version >/dev/null 2>&1
/danaco/programy/bin/pg_config --version >/dev/null 2>&1
/danaco/programy/bin/pg_ctl --version >/dev/null 2>&1
/danaco/programy/bin/pg_checksums --version >/dev/null 2>&1
/danaco/programy/bin/pg_rewind --version >/dev/null 2>&1
/danaco/programy/bin/pg_resetwal --version >/dev/null 2>&1
/danaco/programy/bin/psql --version >/dev/null 2>&1 || /danaco/programy/bin/psql --help >/dev/null 2>&1
/danaco/programy/bin/oid2name --version >/dev/null 2>&1 || /danaco/programy/bin/oid2name --help >/dev/null 2>&1
/danaco/programy/bin/pg_basebackup --version >/dev/null 2>&1 || /danaco/programy/bin/pg_basebackup --help >/dev/null 2>&1
/danaco/programy/bin/clusterdb --version >/dev/null 2>&1 || /danaco/programy/bin/clusterdb --help >/dev/null 2>&1
/danaco/programy/bin/pg_amcheck --version >/dev/null 2>&1
/danaco/programy/bin/initdb --version >/dev/null 2>&1
/danaco/programy/bin/pg_upgrade --version >/dev/null 2>&1
/danaco/programy/bin/pg_receivewal --version >/dev/null 2>&1
/danaco/programy/bin/pg_dump --version >/dev/null 2>&1 || /danaco/programy/bin/pg_dump --help >/dev/null 2>&1
/danaco/programy/bin/vacuumlo --version >/dev/null 2>&1 || /danaco/programy/bin/vacuumlo --help >/dev/null 2>&1
/danaco/programy/bin/pg_verifybackup --version >/dev/null 2>&1
/danaco/programy/bin/pg_dumpall --version >/dev/null 2>&1 || /danaco/programy/bin/pg_dumpall --help >/dev/null 2>&1
/danaco/programy/bin/pg_createsubscriber --version >/dev/null 2>&1 || /danaco/programy/bin/pg_createsubscriber --help >/dev/null 2>&1
/danaco/programy/bin/pg_test_fsync --version >/dev/null 2>&1 || /danaco/programy/bin/pg_test_fsync --help >/dev/null 2>&1
/danaco/programy/bin/pg_recvlogical --version >/dev/null 2>&1
/danaco/programy/bin/vacuumdb --version >/dev/null 2>&1 || /danaco/programy/bin/vacuumdb --help >/dev/null 2>&1
/danaco/programy/bin/pg_isready --version >/dev/null 2>&1 || /danaco/programy/bin/pg_isready --help >/dev/null 2>&1
/danaco/programy/bin/pg_combinebackup --version >/dev/null 2>&1 || /danaco/programy/bin/pg_combinebackup --help >/dev/null 2>&1
/danaco/programy/bin/pg_test_timing --version >/dev/null 2>&1 || /danaco/programy/bin/pg_test_timing --help >/dev/null 2>&1
/danaco/programy/bin/createuser --version >/dev/null 2>&1 || /danaco/programy/bin/createuser --help >/dev/null 2>&1
/danaco/programy/bin/pg_waldump --version >/dev/null 2>&1
/danaco/programy/bin/pg_walsummary --version >/dev/null 2>&1 || /danaco/programy/bin/pg_walsummary --help >/dev/null 2>&1
/danaco/programy/bin/pg_archivecleanup --version >/dev/null 2>&1
/danaco/programy/bin/pg_restore --version >/dev/null 2>&1 || /danaco/programy/bin/pg_restore --help >/dev/null 2>&1
/danaco/programy/bin/pg_controldata --version >/dev/null 2>&1
/danaco/programy/bin/dropuser --version >/dev/null 2>&1 || /danaco/programy/bin/dropuser --help >/dev/null 2>&1
/danaco/programy/bin/reindexdb --version >/dev/null 2>&1 || /danaco/programy/bin/reindexdb --help >/dev/null 2>&1
/danaco/programy/bin/createdb --version >/dev/null 2>&1 || /danaco/programy/bin/createdb --help >/dev/null 2>&1
/danaco/programy/bin/pgbench --version >/dev/null 2>&1 || /danaco/programy/bin/pgbench --help >/dev/null 2>&1
/danaco/programy/bin/dropdb --version >/dev/null 2>&1 || /danaco/programy/bin/dropdb --help >/dev/null 2>&1
```

## Uwagi

- rozmiar przy postgres
