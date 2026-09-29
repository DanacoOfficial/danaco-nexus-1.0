# Archiwum WAL i odtworzenie do punktu w czasie (Z54)

Nocna kopia (`deploy/kopia-zapasowa.sh`, Z17) daje stan bazy z nocy: po awarii albo po błędzie, który
zniszczył dane w ciągu dnia, tracimy do doby pracy klientów. Archiwum WAL (dziennik zmian klastra)
z cotygodniową kopią bazową pozwala odtworzyć klaster na dowolną chwilę — do ok. 5 minut przed zdarzeniem
(`archive_timeout`). **Włącza je decyzja D15**; do tego czasu `WAL_ARCHIWUM` w
`deploy/serwer/wartosci-ns341156.env` jest pusty i nic się nie zmienia.

| Element | Plik |
|---|---|
| archiwizacja segmentu (archive_command): zstd, atomowo, bez nadpisywania | `deploy/postgres/archiwizuj-wal.sh` |
| kopia bazowa (pg_basebackup, tar+gzip, pg_verifybackup), zostawia 2 najnowsze, sprząta archiwum | `deploy/postgres/kopia-bazowa.sh` |
| jednostka i timer (niedziela 04:40) | `danaco-nexus-kopia-bazowa.service`, `.timer` |
| zapis do archiwum dla serwera bazy | `ReadWritePaths=` w `danaco-nexus-postgres` przy niepustym `WAL_ARCHIWUM` |

Skala na ns341156 (29.09.2026): bazy razem ok. 75 MB; WAL ok. 2,5 MB/h (582 MB w 231 h). Archiwum po
kompresji — kilkadziesiąt MB na tydzień; kopia bazowa — kilkadziesiąt MB. Archiwum leży na tym samym dysku
co klaster: chroni przed błędem logicznym (usunięte dane, zła migracja), nie przed awarią dysku (kopie poza
serwerem — Z31 — wykreślone przez właściciela).

## Włączenie (Operator, okno serwisowe — restart klastra przerywa API i zadania)

1. Wartość serwera (commit): `WAL_ARCHIWUM=/danaco/nexus/aplikacja/produkcja/dane/wal-archiwum`.
2. Katalogi: `sudo -u danaco-nexus install -d -m 700 /danaco/nexus/aplikacja/produkcja/dane/{wal-archiwum,kopia-bazowa}`.
3. Jednostki: render (`deploy/systemd/renderuj.py`), `install` `danaco-nexus-postgres.service`,
   `danaco-nexus-kopia-bazowa.service`, `.timer`, `sudo systemctl daemon-reload`.
4. Ustawienia klastra (jako `danaco-nexus`, psql na gnieździe `produkcja/dane/run`, port 5433):
   ```
   ALTER SYSTEM SET archive_mode = 'on';
   ALTER SYSTEM SET archive_command = '/danaco/nexus/aplikacja/produkcja/biezaca/deploy/postgres/archiwizuj-wal.sh %p %f /danaco/nexus/aplikacja/produkcja/dane/wal-archiwum';
   ALTER SYSTEM SET archive_timeout = '5min';
   ```
   (wydanie produkcji musi zawierać `archiwizuj-wal.sh`), potem `sudo systemctl restart danaco-nexus-postgres`
   (usługi zależne wstają same).
5. Pierwsza kopia bazowa: `sudo systemctl start danaco-nexus-kopia-bazowa.service` (kod 0), potem
   `sudo systemctl enable --now danaco-nexus-kopia-bazowa.timer`.

Sprawdzenie (kryterium Z54): `SELECT failed_count, last_archived_time FROM pg_stat_archiver` → `failed_count = 0`,
`last_archived_time` nie starszy niż 15 min (przy ruchu; bez zapisów segment się nie zamyka);
`ls /danaco/nexus/aplikacja/produkcja/dane/kopia-bazowa/*` → `base.tar.gz` (z WAL potrzebnym do spójności — `-X fetch`)
i `backup_manifest`.

Wyłączenie: `ALTER SYSTEM RESET archive_command; ALTER SYSTEM RESET archive_timeout; ALTER SYSTEM RESET archive_mode;`,
restart klastra, `systemctl disable --now danaco-nexus-kopia-bazowa.timer`, `WAL_ARCHIWUM=` (commit).

## Odtworzenie do punktu w czasie

1. Ustalić chwilę sprzed zdarzenia (UTC), np. z dziennika aplikacji. Zatrzymać aplikację i bazę:
   `sudo systemctl stop danaco-nexus-api danaco-nexus-worker danaco-nexus-przedsionek danaco-nexus-worker-przedsionek danaco-nexus-chmura danaco-nexus-postgres`.
2. Odłożyć bieżący katalog danych (nie kasować): `sudo -u danaco-nexus mv …/dane/postgres …/dane/postgres.przed-odtworzeniem`.
3. Z najnowszej kopii bazowej starszej niż ta chwila:
   ```
   sudo -u danaco-nexus install -d -m 700 …/dane/postgres
   sudo -u danaco-nexus tar -xzf <kopia>/base.tar.gz -C …/dane/postgres
   ```
   Do `…/dane/postgres/postgresql.auto.conf` dopisać:
   `restore_command = 'zstd -q -dc /danaco/nexus/aplikacja/produkcja/dane/wal-archiwum/%f.zst > %p'`,
   `recovery_target_time = '<chwila UTC>'`, `recovery_target_action = 'promote'`; utworzyć pusty `recovery.signal`.
4. `sudo systemctl start danaco-nexus-postgres`; w dzienniku „recovery stopping before commit …” i „archive
   recovery complete”; sprawdzić dane, potem usunąć wpisy `restore_command`/`recovery_target_*` i uruchomić
   pozostałe usługi. Nowa oś czasu zaczyna nowe segmenty w archiwum — pierwsza kopia bazowa od razu.

## Próba (29.09.2026, klaster tymczasowy, skrypty z repozytorium)

Klaster tymczasowy (PostgreSQL 18 z `/danaco/uslugi`) z `archive_command` = `archiwizuj-wal.sh`, kopia bazowa
`kopia-bazowa.sh`; partie A = 1000 wierszy (przed kopią), B = 500 (po kopii, przed punktem), C = 200 (po punkcie);
awaria (`pg_ctl -m immediate`); odtworzenie z kopii bazowej i archiwum na chwilę między B i C według kroków wyżej:

- kopia bazowa 4,3 MB, `pg_verifybackup` bez błędów; sprzątanie archiwum: 3 → 2 pliki (segment sprzed kopii usunięty);
- archiwizacja: 4 pliki, 0 błędów, archiwum 36 KB (segmenty 16 MB po kompresji);
- odtworzenie: „recovery stopping before commit of transaction 756”, „archive recovery complete”; w klastrze
  A = 1000, B = 500, C — brak (zgodnie z punktem);
- `archiwizuj-wal.sh`: brak katalogu archiwum → kod 1; pierwszy zapis → 0; ten sam plik ponownie → 0;
  inna treść pod tą samą nazwą → 1 bez nadpisania.

Skrypt próby: `.tmp/proba/z54-pitr.sh` w drzewie roboczym toru R1 (poza gitem).
