# Model danych

## Zakres

Dwie bazy PostgreSQL stosu Nexus Mail: `control` (płaszczyzna sterowania) i `admin` (API portalu administratora). Schematy tworzą migracje uruchamiane
przy starcie usług: `serwer/apps/control-plane/src/database/migrations.ts` (tablica `schema_migrations`) i
`administracja/apps/admin-api/src/database.ts`. Poczta, kalendarze, kontakty i notatki leżą w magazynie Stalwarta, nie w PostgreSQL. Tożsamość
(`sub` konta Home) jest jedynym kluczem osoby; Nexus Mail nie przechowuje haseł ani danych profilu.

## Baza `control`

| Tabela | Migracja | Zawartość | Klucz | Powiązania |
|---|---|---|---|---|
| `organizations` | 0001 | organizacje klientów: nazwa, retencja poczty w dniach (`retention_days`) | `id` (uuid) | `domains.organization_id`; kolumna `mfa_required` nie jest używana (zasady logowania są w Home, ADR-0031) |
| `domains` | 0001 | domena: rodzaj (`system`, `customer`), token własności, czas weryfikacji | `name` | `dkim_keys`, `mailboxes`, `domain_owners` |
| `dkim_keys` | 0001 | klucze DKIM domeny: selektor, algorytm, etap (`pending`, `active`, `retiring`, `retired`), klucz publiczny | `id` | `domains.name`, unikalne (domena, selektor) |
| `mailboxes` | 0001 | skrzynki: adres, rodzaj (`user`, `shared`), właściciel (`sub` Home), legal hold, koniec okresu próbnego | `id` (identyfikator konta w Stalwarcie) | `domains.name` |
| `released_addresses` | 0001 | adresy usuniętych skrzynek zarezerwowane do `reusable_after` (karencja) | `address` | — |
| `audit_log` | 0001 | audyt operacji płaszczyzny sterowania: aktor, działanie, cel, szczegóły | `id` | — |
| `message_trace` | 0001 | ślad wiadomości z webhooków Stalwarta (bez treści): kolejka, nadawca, odbiorca, host, wynik | `id` | indeksy po czasie, `message_id`, nadawcy, odbiorcy |
| `list_owners` | 0002 | właściciel grupy (listy dystrybucyjnej) utworzonej przez osobę | `list_id` | — |
| `domain_owners` | 0003 | właściciel domeny dodanej przez osobę | `domain` | — |
| `shared_mailbox_grants` | 0004 | dostęp członka do skrzynki współdzielonej: prawa `read`, `read-send` | (`mailbox_id`, `member_id`) | `mailboxes.id` (oba, usuwanie kaskadowe) |
| `mail_accounts` | 0005 | konto Home znane Nexus Mail: skrzynka logowania, pierwsze użycie, ostatnie potwierdzenie przez Home | `subject` | — |
| `dmarc_reports`, `dmarc_report_rows` | 0006 | raporty zbiorcze DMARC i ich wiersze (adres źródła, liczba, wyniki DKIM i SPF) | `id`; (`reporter`, `report_id`) unikalne | wiersze: `dmarc_reports.id` |
| `tls_reports` | 0006 | raporty TLS-RPT: sesje udane i nieudane, niepowodzenia | `id`; (`reporter`, `report_id`, `domain`) unikalne | — |
| `job_runs` | 0006 | czas ostatniego zakończenia zadania okresowego (widok monitoringu) | `job` | — |
| `session_revocations`, `logout_tokens` | 0007 | unieważnienia kont z back-channel logout i przetworzone tokeny wylogowania (`jti`) | `subject`; `jti` | — |
| `sending_limits` | 0008, usunięta w 0016 | limity wysyłki organizacji lub skrzynki; tabelę i kolumnę `mailboxes.probation_until` usuwa migracja `0016_remove_plan_limits` (decyzja 37, ADR-0101) | — | — |
| `external_accounts` | 0009 | konta u innych dostawców: rodzaj, adres, ustawienia, poświadczenia zaszyfrowane kopertowo, stan | `id` (uuid) | unikalne (właściciel, rodzaj, adres) |
| `external_oauth_requests` | 0009 | trwające logowania OAuth: stan, zaszyfrowany weryfikator PKCE, czas wygaśnięcia | `state` | — |
| `push_devices` | 0010, 0012 | urządzenia bramy push: platforma, token urządzenia, skrót sekretu, zaległe powiadomienia | `id` (uuid) | unikalne (właściciel, `device_client_id`) |
| `revoked_sessions` | 0011 | sesje Home zakończone back-channel logout (`sid`) | `session_id` | — |
| `booking_grants` | 0013 | zgoda osoby na odpowiadanie za jej stronę rezerwacji tokenem usługowym (ADR-0076) | `owner_subject` | — |
| `wkd_keys` | 0014 | publiczne klucze OpenPGP katalogu WKD: adres, skrót nazwy pliku, klucz binarny (ADR-0078) | `address` | indeksy (domena, skrót) i właściciel |

Usunięcie konta w Home usuwa zadaniem `sync-accounts` skrzynki, grupy, domeny, konta zewnętrzne, zgodę rezerwacji i klucze WKD osoby.

## Baza `admin`

| Tabela | Zawartość | Klucz |
|---|---|---|
| `portal_roles` | role portalu (owner, admin, helpdesk, auditor) per organizacja albo platforma (`organization_id` pusty), kto nadał i kiedy | unikalne (`subject`, organizacja) |
| `portal_audit` | audyt portalu: aktor, rola, operacja, cel, wynik (`allowed`, `denied`, `failed`), powód | `id` |
| `schema_migrations` | zastosowane migracje | `id` |

## Poza PostgreSQL

| Magazyn | Zawartość |
|---|---|
| Stalwart (RocksDB) | konta, poczta, kalendarze, kontakty, zadania, notatki, ustawienia serwera, hasła aplikacji |
| Valkey | sesje BFF zaszyfrowane AES-256-GCM, liczniki limitów, strony rezerwacji (ADR-0061, ADR-0076) |
