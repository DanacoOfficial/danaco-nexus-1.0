<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/architecture/data.md -->
<!-- Responsibility:   Documents data.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Model danych

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Model danych |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Wymienia tabele baz control i admin, magazyny poza PostgreSQL oraz zasady usuwania danych konta. |
| **Zakres** | tabele i migracje, usuwanie danych konta, magazyny Stalwarta i Valkey |
| **Poza zakresem** | opis składników i przepływów — [Architektura](README.md); trasy usunięcia konta — [API](../api.md) |
| **Dokument nadrzędny** | [Architektura](README.md) |
| **Dokumenty powiązane** | [Architektura](README.md) · [Diagramy kontekstu i kontenerów](c4.md) · [Sekwencje](sequences.md) · [API](../api.md) |
| **Źródła normatywne** | `services/nexus-mail-control-plane/src/database/migrations.ts` · `services/nexus-mail-admin-api/src/database.ts` |
| **Zasada nadrzędna** | Gdy opis i migracje różnią się, rozstrzygają migracje. |

---

## Spis treści

1. [Zakres](#1-zakres)
2. [Baza control](#2-baza-control)
3. [Usuwanie danych konta](#3-usuwanie-danych-konta)
4. [Baza admin](#4-baza-admin)
5. [Poza PostgreSQL](#5-poza-postgresql)

---

## 1. Zakres

Dwie bazy PostgreSQL stosu Nexus Mail: `control` (płaszczyzna sterowania) i `admin` (API portalu administratora). Schematy tworzą migracje uruchamiane
przy starcie usług: `services/nexus-mail-control-plane/src/database/migrations.ts` (tablica `schema_migrations`) i
`services/nexus-mail-admin-api/src/database.ts`. Poczta, kalendarze, kontakty i notatki leżą w magazynie Stalwarta, nie w PostgreSQL. Tożsamość
(`sub` konta Home) jest jedynym kluczem osoby; Nexus Mail nie przechowuje haseł ani danych profilu.

---

## 2. Baza control

| Tabela | Migracja | Zawartość | Klucz | Powiązania |
|---|---|---|---|---|
| `organizations` | 0001 | organizacje klientów: nazwa, retencja poczty w dniach (`retention_days`) | `id` (uuid) | `domains.organization_id`; kolumna `mfa_required` nie jest używana (zasady logowania są w Home) |
| `domains` | 0001 | domena: rodzaj (`system`, `customer`), token własności, czas weryfikacji | `name` | `dkim_keys`, `mailboxes`, `domain_owners` |
| `dkim_keys` | 0001 | klucze DKIM domeny: selektor, algorytm, etap (`pending`, `active`, `retiring`, `retired`), klucz publiczny | `id` | `domains.name`, unikalne (domena, selektor) |
| `mailboxes` | 0001, 0016 | skrzynki: adres, rodzaj (`user`, `shared`), właściciel (`sub` Home), blokada prawna (`legal_hold`); kolumna `probation_until` usunięta w 0016 | `id` (identyfikator konta w Stalwarcie) | `domains.name` |
| `released_addresses` | 0001 | adresy usuniętych skrzynek zarezerwowane do `reusable_after` (365 dni), sam adres i data, bez `sub` | `address` | — |
| `audit_log` | 0001 | audyt operacji płaszczyzny sterowania: aktor, działanie, cel, szczegóły | `id` | — |
| `message_trace` | 0001 | ślad wiadomości z webhooków Stalwarta (bez treści): kolejka, nadawca, odbiorca, host, wynik | `id` | indeksy po czasie, `message_id`, nadawcy, odbiorcy |
| `list_owners` | 0002 | właściciel grupy (listy dystrybucyjnej) utworzonej przez osobę | `list_id` | — |
| `domain_owners` | 0003 | właściciel domeny dodanej przez osobę | `domain` | — |
| `shared_mailbox_grants` | 0004 | dostęp członka do skrzynki współdzielonej: prawa `read`, `read-send` | (`mailbox_id`, `member_id`) | `mailboxes.id` (oba, usuwanie kaskadowe) |
| `mail_accounts` | 0005 | konto Home znane Nexus Mail: skrzynka logowania, pierwsze użycie, ostatnie potwierdzenie przez Home | `subject` | — |
| `dmarc_reports`, `dmarc_report_rows` | 0006 | raporty zbiorcze DMARC i ich wiersze (adres źródła, liczba, wyniki DKIM i SPF) | `id`; (`reporter`, `report_id`) unikalne | wiersze: `dmarc_reports.id` |
| `tls_reports` | 0006 | raporty TLS-RPT: sesje udane i nieudane, niepowodzenia | `id`; (`reporter`, `report_id`, `domain`) unikalne | — |
| `job_runs` | 0006 | czas ostatniego zakończenia zadania okresowego (widok monitoringu) | `job` | — |
| `session_revocations`, `logout_tokens` | 0007 | unieważnienia kont z wylogowania zwrotnego (back-channel logout) i przetworzone tokeny wylogowania (`jti`) | `subject`; `jti` | — |
| `sending_limits` | 0008, usunięta w 0016 | limity wysyłki organizacji lub skrzynki; poczta jest bez limitów zależnych od planu ([ADR-0101](../../../adr/nexus-mail/0101-mail-without-limits-plan.md)) | — | — |
| `external_accounts` | 0009 | konta u innych dostawców: rodzaj, adres, ustawienia, poświadczenia zaszyfrowane kopertowo, stan | `id` (uuid) | unikalne (właściciel, rodzaj, adres) |
| `external_oauth_requests` | 0009 | trwające logowania OAuth: stan, zaszyfrowany weryfikator PKCE, czas wygaśnięcia | `state` | — |
| `push_devices` | 0010, 0012 | urządzenia brokera powiadomień: platforma, token urządzenia, skrót sekretu, zaległe powiadomienia | `id` (uuid) | unikalne (właściciel, `device_client_id`) |
| `revoked_sessions` | 0011 | sesje Home zakończone wylogowaniem zwrotnym (`sid`) | `session_id` | — |
| `booking_grants` | 0013 | zgoda osoby na odpowiadanie za jej stronę rezerwacji tokenem usługowym ([ADR-0076](../../../adr/nexus-mail/0076-credential-pages-reservations.md)) | `owner_subject` | — |
| `wkd_keys` | 0014 | publiczne klucze OpenPGP katalogu WKD: adres, skrót nazwy pliku, klucz binarny ([ADR-0078](../../../adr/nexus-mail/0078-catalog-keys-openpgp.md)) | `address` | indeksy (domena, skrót) i właściciel |
| `security_events` | 0015 | dziennik bezpieczeństwa serwera poczty: niepowodzenia logowania, blokady, zdarzenia nadużyć ([ADR-0093](../../../adr/nexus-mail/0093-log-security-server-mail.md)) | `id` | indeksy po czasie i adresie IP |

---

## 3. Usuwanie danych konta

Po usunięciu konta w Home Nexus Mail usuwa dane osoby od razu. Robi to zdarzenie `konto_usuniete`, a zadanie `sync-accounts` powtarza to dla kont, których Home już nie zna
([ADR-0102](../../../adr/nexus-mail/0102-deletion-accounts-home.md)).

| Dane | Gdzie | Co się dzieje |
|---|---|---|
| Skrzynki, poczta, aliasy, reguły | Stalwart | konto usunięte; adres trafia do `released_addresses` na 365 dni |
| Kolejka wychodząca | Stalwart | wiadomości nadane z adresów konta anulowane |
| Konta zewnętrzne i niedokończone logowania OAuth | `external_accounts`, `external_oauth_requests` | usunięte |
| Zgoda rezerwacji, klucze WKD | `booking_grants`, `wkd_keys` | usunięte |
| Grupy i domeny własne | `list_owners`, `domain_owners`, Stalwart | usunięte; domena z cudzą skrzynką zostaje bez właściciela |
| Urządzenia powiadomień, unieważnienia, wiersz konta | `push_devices`, `session_revocations`, `mail_accounts` | usunięte |
| Wpisy audytu, śladu i dziennika bezpieczeństwa o koncie | `audit_log`, `message_trace`, `security_events` | usunięte; zostaje jeden wpis `account.purge` bez danych osoby |

Skrzynka pod blokadą prawną zostaje z pocztą, aliasami i wpisami swoich adresów (odpowiedź 409, a Home ponawia zdarzenie), reszta konta jest usunięta od razu ([ADR-0110](../../../adr/nexus-mail/0110-lock-legal-at-deletion-accounts.md)). Poza zakresem usunięcia zostają: sesje BFF w Valkey (wygasają same), dzienniki procesów
oraz członkostwo adresu na cudzych listach dystrybucyjnych.

---

## 4. Baza admin

| Tabela | Zawartość | Klucz |
|---|---|---|
| `portal_roles` | role portalu (owner, admin, helpdesk, auditor) per organizacja albo platforma (`organization_id` pusty), kto nadał i kiedy | unikalne (`subject`, organizacja) |
| `portal_audit` | audyt portalu: aktor, rola, operacja, cel, wynik (`allowed`, `denied`, `failed`), powód | `id` |
| `schema_migrations` | zastosowane migracje | `id` |

---

## 5. Poza PostgreSQL

| Magazyn | Zawartość |
|---|---|
| Stalwart (RocksDB) | konta, poczta, kalendarze, kontakty, zadania, notatki, ustawienia serwera, hasła aplikacji |
| Valkey | sesje BFF zaszyfrowane AES-256-GCM, liczniki limitów żądań, strony rezerwacji ([ADR-0061](../../../adr/nexus-mail/0061-pages-reservations-in-bff.md), [ADR-0076](../../../adr/nexus-mail/0076-credential-pages-reservations.md)) |

---

*Koniec dokumentu. Model danych — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
