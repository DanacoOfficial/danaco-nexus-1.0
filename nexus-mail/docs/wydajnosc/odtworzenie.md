# Test „compose zdrowy” i odtworzenia z kopii (bramka F15)

Data: 2026-09-30, host danaco-nexus (współdzielony), projekt izolowany `nexus-mail-smoke` bez
publikowanych portów (`compose.test.yaml`). Skrypt: `nexus-mail-infra/scripts/smoke.sh`, log:
`logs/smoke.log`.

| Etap | Wynik | Czas |
|---|---|---|
| Czysty stan, sekrety (`make secrets`), klucze deweloperskie | OK | 11 s |
| `up --wait`: PostgreSQL, Valkey, clamd, Accounts, `stalwart-init` (plan + klucz API), Stalwart, control-plane, admin-api, webmail, Account Center, portal | **10/10 zdrowych** | **40 s** |
| Znacznik w bazach `accounts`, `control`, `admin`; kopia (`pg_dump -Fc`, wolumen Stalwarta przy wstrzymanym kontenerze, sekrety, SHA-256) | OK | 1 s |
| `down --volumes` (utrata wszystkich danych) | OK | — |
| `backup/restore.sh`: sumy, sekrety, wolumen Stalwarta, `pg_restore`, `up --wait` | **10/10 zdrowych** | **53 s** |
| Porównanie znaczników | 3/3 odtworzone | — |

Płaszczyzna sterowania zdrowa po odtworzeniu oznacza, że klucz API Stalwarta z nowego uruchomienia
inicjalizatora działa wobec odtworzonych danych serwera.

Poprawki wprowadzone w trakcie (commity w `nexus-mail-infra` i `nexus-mail-server`): sekrety plikowe
czytelne dla usług bez uprawnień root (0644 w katalogu 0700), `stalwart-init` przerywa przy nieczytelnym
sekrecie, klucz API tworzony w koncie administratora z trybu recovery, wolumen poświadczeń zapisywalny
dla użytkownika `stalwart`, polecenie i sonda zdrowia Stalwarta, zrzuty per baza zamiast `pg_dumpall`
(ten usuwał bieżącą rolę przy odtwarzaniu).

Ograniczenie testu: bez brzegu (Caddy) nie ma publicznego wystawcy OIDC, więc plan nakładany jest bez
katalogu OIDC; ścieżkę OIDC (logowanie, JMAP z tokenem) pokrywa stos E2E (19/19).
