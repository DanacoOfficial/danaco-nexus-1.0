# Pulpit lejka: widoki, rola tylko do odczytu i Metabase

**Stan po przeniesieniu kont i płatności do Nexus Home (07.10.2026):** polecenia `nexus-cli.sh lejek …`
i moduł `nexus.lejek.widoki` nie istnieją, a tabele kont i płatności, na których stały widoki, są w bazie
Home. Kroki niżej opisują stan sprzed przeniesienia; `danaco-nexus-raport-marzy.timer` (szablon
w `platforma/jednostki`) wywołałby nieistniejące polecenie, więc nie wolno go włączać, dopóki
zestawienia nie zostaną odbudowane (decyzja właściciela: w Home albo w Nexusie przez API Home).

Pulpit lejka sprzedażowego (plan lejka S27) stoi na widokach bez kont testowych (S17) i czyta
je rolą, która nie widzi żadnej tabeli. Opis zdarzeń i widoków: `dokumentacja/lejek/utm.md`.

| Plik | Co to jest |
|---|---|
| `widoki.sql` | widoki zestawień i rola `lejek_analityka` — **generowany** (`cd backend && python -m nexus.lejek.widoki > ../deploy/lejek/widoki.sql`); zgodność z kodem sprawdza `backend/tests/test_lejek.py` |
| `../../narzedzia/lejek/metabase_pulpit.py` | połączenie, kolekcja „Lejek”, 9 pytań SQL i pulpit „Lejek sprzedażowy” w Metabase przez API; `--sql` wypisuje te same zapytania do ręcznego sprawdzenia |

## Kolejność (operator, po wydaniu z tym kodem)

1. Widoki w bazie etapu — rolą aplikacji, żeby to ona była ich właścicielem:
   `deploy/nexus-cli.sh lejek widoki` (produkcja) i `deploy/nexus-cli.sh --przedsionek lejek widoki`.
2. Rola pulpitu — superużytkownik w tej samej bazie (plik powtarza widoki przez `CREATE OR REPLACE`,
   który zachowuje właściciela, i zakłada rolę; bezpieczny do powtórzenia):
   `psql -h /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/run -p 5433 -U postgres -d nexus -v ON_ERROR_STOP=1 -f deploy/lejek/widoki.sql`,
   potem `\password lejek_analityka` (hasło do pliku sekretów z prawami 600 — nigdy do repozytorium).
3. Dostęp roli w `pg_hba.conf` (tor serwera): wyłącznie `127.0.0.1/32`, `scram-sha-256`, baza etapu.
   Rola ma `default_transaction_read_only=on`, `statement_timeout=60s`, limit 5 połączeń i `SELECT`
   tylko na widokach klientów — `SELECT` na `portal_users` kończy się odmową.
4. Metabase OSS (`/danaco-nexus/danaco-programs/bin/metabase`) jako usługa tylko na `127.0.0.1` z bazą metadanych
   w PostgreSQL (nie H2): `MB_DB_TYPE=postgres`, `MB_DB_CONNECTION_URI=…`, `MB_JETTY_HOST=127.0.0.1`,
   `MB_JETTY_PORT=…`, `MB_ANON_TRACKING_ENABLED=false`, `MB_CHECK_FOR_UPDATES=false`. Jednostka systemd
   i ewentualne wystawienie przez bramę — tor serwera. Pierwsze uruchomienie: konto administratora
   w przeglądarce albo przez `POST /api/setup`.
5. Pulpit:
   ```
   METABASE_HASLO=… LEJEK_ANALITYKA_HASLO=… python narzedzia/lejek/metabase_pulpit.py \
     --adres http://127.0.0.1:<port> --email <administrator> --pg-host 127.0.0.1 --pg-port 5433 --pg-baza nexus
   ```
   Kolejne uruchomienia aktualizują pytania i układ zamiast zakładać nowe (połączenie z bazą —
   po nazwie; bez `--pg-baza` skrypt korzysta z istniejącego).
6. Sprawdzenie: `python narzedzia/lejek/metabase_pulpit.py --sql > pytania.sql` i
   `psql -U lejek_analityka … -f pytania.sql` — wyniki mają być identyczne z pulpitem.

## Marża planów (plan lejka S36)

Widok `lejek_marza_tygodniowa` (`backend/nexus/lejek/marza.py`, tylko PostgreSQL) daje wiersz na tydzień
(od poniedziałku, czas polski) i plan, bez kont testowych:

| Kolumny | Skąd |
|---|---|
| `faktury`, `przychod_brutto_gr`, `vat_gr`, `prowizja_stripe_gr`, `przychod_netto_gr` | faktury opłacone (`platnosci_faktury`: subskrypcje i doładowania); plan — subskrypcja konta, bez niej plan konta portalu |
| `konta_z_praca`, `kredyty_przydzielone`, `kredyty_zuzyte`, `wykorzystanie_4_tyg_proc` | księga kredytów (`platnosci_kredyty_ruchy`); wykorzystanie = zużyte / przydzielone w ostatnich czterech tygodniach |
| `koszt_cennikowy_usd`, `koszt_cennikowy_gr` | koszt przebiegów według cennika dostawcy silnika, zapisany w księdze przy obciążeniu (`szczegoly.uzycie.total_cost_usd`), po kursie |
| `koszt_kont_gr`, `koszt_silnika_gr`, `marza_gr`, `marza_proc` | stałe opłaty kont silnika rozdzielone według udziału w koszcie cennikowym tygodnia; koszt silnika = część cennikowa płacona za zużycie + konta; marża = przychód netto − koszt silnika |

Model kosztu nie jest rozstrzygnięty (S01 wykreślone), więc tego, czego baza nie wie, dostarczają parametry
w tabeli `lejek_parametry_marzy`. **Parametr, od którego zależy kwota, a którego nie ustawiono, daje pustą
kwotę (NULL)**, a raport wymienia braki — marża nie jest liczona na zerach.

| Parametr | Znaczenie | Bez ustawienia |
|---|---|---|
| `kurs_usd_pln` | kurs USD/PLN (NBP) | koszt cennikowy w zł pusty |
| `stawka_vat_proc` | VAT zawarty w kwotach faktur, % | 0 (spółka poza rejestrem podatników VAT, ceny końcowe) |
| `prowizja_stripe_proc`, `prowizja_stripe_gr` | prowizja Stripe od opłaconej faktury: % kwoty i stała część w groszach | przychód netto pusty |
| `koszt_api_udzial_proc` | część kosztu cennikowego płacona za zużycie, % (klucz API = 100, konta subskrypcyjne = 0) | 0 |
| `koszt_kont_silnika_zl_miesiecznie` | stałe opłaty kont silnika, zł miesięcznie | koszt silnika i marża puste |

Kolejność (operator, po wydaniu z tym kodem):

1. Widok i uprawnienia — jak wyżej (`deploy/nexus-cli.sh lejek widoki`, potem `psql … -f deploy/lejek/widoki.sql`).
2. Parametry: `deploy/nexus-cli.sh lejek marza --ustaw kurs_usd_pln=… --ustaw prowizja_stripe_proc=… --ustaw
   prowizja_stripe_gr=… --ustaw koszt_kont_silnika_zl_miesiecznie=…` (wypisuje parametry w użyciu; `--usun NAZWA`
   wraca do stanu „bez ustawienia”). Kurs — z NBP (`/danaco-nexus/danaco-programs/bin/nbp-kursy`), przy zmianie ustawić ponownie.
3. Pulpit: ponowne uruchomienie `narzedzia/lejek/metabase_pulpit.py` dopisuje pytanie „Marża planów — 8 tygodni”.
4. Raport na ekranie: `deploy/nexus-cli.sh lejek marza [--tygodnie N]`.
5. E-mail do właściciela w poniedziałek rano: `NEXUS_LEJEK_RAPORT_MARZY_DO=<adres>` w konfiguracji etapu
   (`produkcja/konfiguracja/produkcja.env`), poczta aplikacji skonfigurowana (`NEXUS_PORTAL_MAIL_NADAWCA=smtp`),
   próba `deploy/nexus-cli.sh lejek marza --wyslij`, potem `sudo systemctl enable --now
   danaco-nexus-raport-marzy.timer` (jednostki instaluje `deploy/instalacja.sh`; timer włącza właściciel).
   Brak adresu albo poczty kończy przebieg kodem 1, a `OnFailure=` powiadamia.

## Cofnięcie

Raport marży: `sudo systemctl disable --now danaco-nexus-raport-marzy.timer`; widok usuwa
`DROP VIEW lejek_marza_tygodniowa`, a tabela parametrów może zostać (tylko dopisana, nic jej nie czyta poza widokiem).

W Metabase: archiwizacja kolekcji „Lejek” i usunięcie połączenia. W bazie (superużytkownik):
`DROP OWNED BY lejek_analityka; DROP ROLE lejek_analityka;`. Widoki mogą zostać (tylko odczyt);
usuwa je `DROP VIEW` w kolejności odwrotnej do `widoki.sql`.

## Czego pulpit nie pokazuje

Mianowników wejścia (odwiedzający, wejścia na `/wyprobuj`): liczą je agregaty dziennika dostępu
(plan SEO Z11, lejka S23), które nie trafiają do bazy aplikacji. Etapy 1–2 tabeli wskaźników
zestawia się z nich osobno, dopóki agregaty nie mają własnej tabeli.
