# Kopia zapasowa ns341156: odtworzenie i protokół próby

Kopię robi `deploy/kopia-zapasowa.sh` z jednostki `danaco-nexus-kopia.service` (timer raz na dobę,
03:20 UTC, do 20 min rozrzutu). Katalog kopii: `/danaco/nexus/aplikacja/produkcja/dane/kopie/<znacznik>`
(prawa 700, pliki 600, konto `danaco-nexus`), 14 dni. Katalog nazwany samym znacznikiem jest zawsze
kompletny — przebieg w toku pisze do `.w-toku-<znacznik>`, a nieudany go usuwa.

## Składniki kopii

| Plik | Zawartość | Odtworzenie |
|---|---|---|
| `<baza>.dump` | każda baza klastra poza `postgres`, `nexus_test`, `nexus_audyt` (dziś `nexus`, `nextcloud`, `nexus_przedsionek`); `pg_dump -Fc` | `pg_restore` |
| `role-i-uprawnienia.sql` | `pg_dumpall --globals-only` (role z hasłami) | `psql -f` przed bazami |
| `uzytkownicy.tar.zst` | `produkcja/uzytkownicy/` (pliki, chmura, kod, strony, poczta kont) | `tar -x -C /` |
| `nextcloud.tar.zst` | `produkcja/dane/nextcloud/` (program, `config.php`, dziennik) | `tar -x -C /` |
| `qdrant.snapshot` | pełna migawka Qdranta przez API (spójna, w odróżnieniu od kopii katalogu `storage`) | niżej, krok 4 |
| `sekrety.tar.zst` | konfiguracja produkcji i przedsionka (bez ręcznych kopii `*.przed-*`), profil silnika z `oauth-token` i `oauth-tokeny/` (bez `sessions/`, `session-env/`, `shell-snapshots/`), `poczta.json`, `poczta-zapas/`, poświadczenia jednostki (`poswiadczenia/`) | selektywnie `tar -x -C /` |
| `materialy.tar.zst` | `marka/` i `frontend/public/` z drzewa roboczego repozytorium (poza gitem) | `tar -x -C /danaco/nexus/repozytorium` |
| `zrodla.tar.zst` | całe drzewo robocze bez `.git`, `.claude`, marki i plików odtwarzanych budową | `tar -x -C <katalog>` |
| `repozytorium.bundle`, `witryna.bundle` | pełna historia git (wszystkie gałęzie, także spoza GitHuba) | `git clone --mirror` |
| `*.odcisk` | odcisk źródła ciężkiego składnika; ten sam odcisk = plik dowiązany z poprzedniej kopii | — |
| `SUMY.sha256` | sumy wszystkich plików | `sha256sum -c` |

Poza kopią (stan na 28.09.2026, do decyzji właściciela): poczta Stalwart w `/danaco/poczta` — eksport
wymaga zatrzymania serwera poczty (D02); klucz podpisu Androida z `/danaco/uzytkownik/admin/klucze/android`
— trafia do kopii po ustawieniu `KOPIA_KLUCZ_ANDROID` (LoadCredential) albo po przeniesieniu do
`konfiguracja/android-keystore/` (D24); archiwa `/danaco/nexus/archiwum` — `KOPIA_ARCHIWUM` po D44
i nadaniu kontu usług prawa odczytu (Z07).

## Odtworzenie na produkcji

Wszystko jako `danaco-nexus` (klaster wpuszcza tylko to konto), pod blokadą promocji.
`K=/danaco/nexus/aplikacja/produkcja/dane/kopie/<znacznik>`, `PG=/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin`,
`export LD_LIBRARY_PATH=/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu`.

0. `flock /danaco/nexus/aplikacja/produkcja/poprzednie/.blokada` (inna sesja nie promuje wydania),
   `sudo systemctl stop danaco-nexus-api danaco-nexus-worker danaco-nexus-przedsionek danaco-nexus-worker-przedsionek danaco-nexus-chmura danaco-nexus-chmura-cron.timer`,
   `(cd "$K" && sha256sum -c SUMY.sha256)`.
1. Bazy (klaster działa): jedna baza —
   `$PG/pg_restore -h /danaco/nexus/aplikacja/produkcja/dane/run -p 5433 --clean --if-exists -d nexus "$K/nexus.dump"`;
   cały klaster od zera — `psql -f "$K/role-i-uprawnienia.sql" -d postgres`, potem dla każdego zrzutu
   `pg_restore --create --exit-on-error -d postgres "$K/<baza>.dump"`.
2. Pliki: `tar --use-compress-program='zstd -d' -xf "$K/uzytkownicy.tar.zst" -C /` (to samo `nextcloud`);
   z `sekrety.tar.zst` tylko potrzebne pliki (`tar -t` pokazuje ścieżki bezwzględne bez „/”).
   Jedno konto: `tar -x … -C / danaco/nexus/aplikacja/produkcja/uzytkownicy/pliki/<id>`.
3. Kod i materiały: `git clone --mirror "$K/repozytorium.bundle" <katalog>`; materiały
   `tar -x … -C /danaco/nexus/repozytorium`.
4. Qdrant: `sudo systemctl stop danaco-nexus-qdrant`, stary `storage/` odsunąć, start ręczny z migawki
   na konfiguracji **bez `temp_path`** — Qdrant 1.19.1 z `temp_path` przerywa `--storage-snapshot`
   błędem „failed to unpack …/config.json” (próba 28.09.2026):
   `qdrant --config-path <config bez temp_path> --storage-snapshot "$K/qdrant.snapshot"`, po wczytaniu
   zatrzymać i uruchomić usługę. Druga droga: `tar -xf "$K/qdrant.snapshot"` i
   `qdrant --snapshot <kolekcja>-….snapshot:<kolekcja>` dla każdej kolekcji.
5. `sudo systemctl start danaco-nexus.target`, `deploy/nexus-cli.sh doctor`.

## Protokół próby z 28.09.2026 (tor R1, zadanie Z17)

Kopia: skrypt z gałęzi napraw R1, dane produkcji tylko do odczytu, cel poza produkcją
(`/danaco/cache/konta/danaco-nexus/proba-r1/kopie/20260928T231328Z`). Migawkę Qdranta dała instancja
tymczasowa (127.0.0.1:16335, z kluczem API) na kopii katalogu `storage` produkcji — próba nie zapisała
niczego w katalogach produkcji. Odtworzenie: klaster tymczasowy (`initdb`, gniazdo w `/tmp`, port 15433),
Qdrant tymczasowy (16337), pliki w `/tmp` (tmpfs, usunięte po próbie).

**Kopia:** 23:13:28–23:13:43 UTC (15 s), 5,2 GB: materiały 4,4 GB, Qdrant 489 MB, Nextcloud 252 MB,
dane kont 66 MB, pozostałe < 11 MB. `sha256sum -c` zgodne; `pg_restore --list`: `nexus` 39 tabel
z danymi, `nextcloud` 135, `nexus_przedsionek` 39. W `sekrety.tar.zst` 103 wpisy, 0 wpisów `*.przed-*`
i 0 wpisów `sessions/`, `session-env/`. Liczba wpisów archiwum równa liczbie wpisów źródła: dane kont
398/398, materiały 7081/7081 (wszystkie 9 katalogów `marka/`).

**Odtworzenie (czas techniczny, bez czynności ręcznych):**

| Krok | Czas | Wynik |
|---|---:|---|
| sumy kontrolne | 3,0 s | zgodne |
| klaster tymczasowy (initdb, start) | 0,3 s | — |
| role i bazy (`pg_restore --create`) | 0,2 s | `nexus`, `nextcloud`, `nexus_przedsionek`; jedyny błąd ról: „role "danaco-nexus" already exists” (oczekiwany) |
| pliki: dane kont, chmura, konfiguracja | 0,5 s | `uzytkownicy` 184/184 plików, 75 684 568/75 684 568 B; Nextcloud 27 336/27 336 plików, 783 617 679/783 617 679 B; `config.php` jest; `oauth-tokeny/` 4 pliki; konfiguracja 15 + 4 pliki |
| materiały i kod | 1,9 s | `marka/` 6466/6466 plików, 4 608 599 269/4 608 599 269 B |
| historia git | 0,1 s | odniesień 48/48 (aplikacja), 6/6 (witryna) |
| Qdrant z migawki | 1,0 s | `nexus_documents_demo`: 3/3 punkty, zapytanie próbne wektorem punktu zwraca ten punkt |
| **razem** | **ok. 7 s** | |

Liczby wierszy (kopia / produkcja kilka minut później): `nexus` — wszystkie 39 tabel zgodne, razem 1953
wiersze (m.in. `portal_users` 4, `conversations` 8, `messages` 140, `files` 34, `runs` 21,
`run_events` 1453, `platnosci_kredyty_ruchy` 115, `platnosci_subskrypcje` 24, `platnosci_zdarzenia` 1);
`nextcloud` — 36 770 / 36 782, różnica wyłącznie w `oc_jobs` i `oc_job_runs` (praca crona chmury po kopii).

**RTO:** czas techniczny ok. 7 s przy dzisiejszych rozmiarach; z czynnościami ręcznymi (blokada,
zatrzymanie usług, odtworzenie, start, diagnostyka) szacunkowo do 30 min. **RPO:** do doby (timer raz
na dobę) — krótsze wymaga archiwum WAL (Z54).

**Fail-closed:** brak źródła (np. katalogu danych kont), odrzucony klucz API Qdranta i nieczytelny plik
kończą przebieg kodem ≠ 0 bez katalogu kopii — `backend/tests/test_kopia_zapasowa.py` (klaster
PostgreSQL w katalogu testu, atrapa API migawek Qdranta, dwa repozytoria git).
