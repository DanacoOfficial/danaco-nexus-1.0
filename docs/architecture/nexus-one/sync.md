<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/sync.md -->
<!-- Responsibility:   Documents sync.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Serwer Sync

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

**Informacje szczegółowe dokumentu:**

|                         |                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tytuł**               | Serwer Sync                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Klasa dokumentu**     | Stan wdrożenia                                                                                                                                                                                                                                                                                                                                                                                               |
| **Odbiorcy**            | deweloper serwera Sync · administrator usług · recenzent bezpieczeństwa                                                                                                                                                                                                                                                                                                                                      |
| **Przeznaczenie**       | Opisuje wdrożony serwer protokołu Chromium Sync: protokół, szyfrowanie end-to-end, plan konta, usunięcie konta, unieważnianie tokenów Home i testy.                                                                                                                                                                                                                                                          |
| **Zakres**              | protokół Sync, szyfrowanie end-to-end, plan konta z Nexus Home, usunięcie konta, unieważnienie tokenów, testy                                                                                                                                                                                                                                                                                                |
| **Poza zakresem**       | decyzje i uzasadnienia — [Serwer protokołu Sync](../../adr/nexus-one/0005-sync-protocol-server.md); stos i uruchomienie — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md)                                                                                                                                                                                                                      |
| **Dokument nadrzędny**  | [Konto i Sync Nexus One](sync-overview.md)                                                                                                                                                                                                                                                                                                                                                                       |
| **Dokumenty powiązane** | [Serwer protokołu Sync](../../adr/nexus-one/0005-sync-protocol-server.md) · [Umiejscowienie modułu Sync](../../adr/nexus-one/0012-sync-module-placement.md) · [Szyfrowanie end-to-end hasłem synchronizacji](../../adr/nexus-one/0021-sync-end-to-end-passphrase.md) · [Natychmiastowe usunięcie konta Nexus One](../../adr/nexus-one/0070-immediate-account-erasure.md) · [Model danych](architecture/data-model.md) |
| **Źródła normatywne**   | `services/nexus-one-sync/src/sync/` · `services/nexus-one-sync/src/sync-main.ts` · `packages/nexus-one-service-kit/src/plans.ts` · `services/nexus-one-sync/test/integration/sync.test.ts`                                                                                                                                                                                                                                                      |
| **Zasada nadrzędna**    | Serwer Sync przechowuje dane wrażliwe wyłącznie jako szyfrogram z hasłem synchronizacji, a plany i konta należą do Nexus Home.                                                                                                                                                                                                                                                                               |

---

## Spis treści

1. [Zakres i punkt wejścia](#1-zakres-i-punkt-wejścia)
2. [Protokół](#2-protokół)
3. [Szyfrowanie end-to-end](#3-szyfrowanie-end-to-end)
4. [Plan konta](#4-plan-konta)
5. [Usunięcie konta](#5-usunięcie-konta)
6. [Unieważnienie tokenów Home](#6-unieważnienie-tokenów-home)
7. [Testy](#7-testy)

---

## 1. Zakres i punkt wejścia

Kod serwera leży w `apps/api/src/sync`, punkt wejścia to `apps/api/src/sync-main.ts`: osobny proces na `SYNC_PORT`, ta sama baza i te same klucze co fasada konta
([Umiejscowienie modułu Sync](../../adr/nexus-one/0012-sync-module-placement.md)).

---

## 2. Protokół

| Element             | Realizacja                                                                                                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adres               | `POST <sync_url>/command/` z ciałem `ClientToServerMessage` (protobuf); `sync_url` = `https://<account>/chrome-sync` w wbudowanej konfiguracji Gaia ([Uwierzytelnianie przeglądarki](../../adr/nexus-one/0019-browser-authentication.md))                                                                                                  |
| Uwierzytelnienie    | `Authorization: Bearer`; token wystawiony przez fasadę po wymianie tokenu Nexus Home (RFC 8693, [Konta wyłącznie w Nexus Home](../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)): `aud=nexus-one-sync`, zakres `nexus.sync`; konto lokalne jest przypięte do `sub` Home                                                            |
| Definicje           | kopia `components/sync/protocol/*.proto` przypiętej wersji Chromium w `apps/api/proto/chromium` (plik `REVISION`); klasy TypeScript generuje `pnpm -C apps/api proto` (protoc-gen-es)                                                                                                                                                 |
| `GET_UPDATES`       | wpisy nowsze niż znacznik postępu typu, porządek wersji, partie po 500 z `changes_remaining`; foldery stałe zakładek przy pierwszej synchronizacji; klucz keystore przy `need_encryption_key`                                                                                                                                         |
| `COMMIT`            | optymistyczna kontrola wersji (`CONFLICT` przy rozbieżności), identyfikatory serwera `<numer pola typu>_<tag klienta lub UUID>`, mapowanie tymczasowych identyfikatorów rodziców w obrębie commita, usunięcie folderu usuwa poddrzewo                                                                                                 |
| `CLEAR_SERVER_DATA` | usunięcie danych, nowy birthday i klucz keystore; stare klienty dostają `NOT_MY_BIRTHDAY`                                                                                                                                                                                                                                             |
| Typy Nexus          | kolekcje i przestrzenie robocze synchronizuje się jako preferencje (`nexus.collections`, [Kolekcje przez preferencje](../../adr/nexus-one/0027-collections-sync-via-preferences.md)); własne typy 500000001 i 500000002 z [Własne typy Sync](../../adr/nexus-one/0013-custom-sync-types.md) są zastąpione, a stałe w `data-types.ts` nieużywane |

Wersje nadaje licznik konta pobierany pod blokadą wiersza `sync.stores` (`SELECT … FOR UPDATE`), dlatego równoległe commity dwóch urządzeń nie mogą dostać tej samej wersji, a znacznik postępu nie pominie zmiany.

---

## 3. Szyfrowanie end-to-end

Typy wrażliwe (`PASSWORDS`, `WIFI_CONFIGURATIONS`, portfel, `CONTACT_INFO`, zaproszenia do udostępnienia haseł) serwer przyjmuje wyłącznie, gdy Nigori konta ma `CUSTOM_PASSPHRASE`, a dane są wyłącznie szyfrogramem
(`PasswordSpecifics.encrypted` bez `client_only_encrypted_data` i bez jawnych metadanych; dla pozostałych typów `EntitySpecifics.encrypted`). W innym razie element dostaje `TRANSIENT_ERROR` z komunikatem
`sync_passphrase_required`, a klient ponawia go po ustawieniu hasła synchronizacji. Zmiana Nigori z hasła synchronizacji z powrotem na keystore jest odrzucana (`INVALID_MESSAGE`)
([Szyfrowanie end-to-end hasłem synchronizacji](../../adr/nexus-one/0021-sync-end-to-end-passphrase.md)).

Klucz keystore (16 bajtów, wymagany przez protokół do inicjalizacji Nigori) jest przechowywany zaszyfrowany KEK (`sync.stores.keystore_key`) i nie służy do odczytu danych wrażliwych.

---

## 4. Plan konta

Plany definiuje i sprzedaje wyłącznie Nexus Home; Sync ich nie ustala. Przy każdym tokenie Home (`HomeAwareJwtVerifier`) odczytuje plan z `GET /api/access/me` (token wywołującego) i trzyma go w pamięci przez minutę na `sub`.
`Principal.plan` ma kod planu Home (`free`, `standard`, `premium`, `professional`, `ultra`, `bez_limitu`), a `Principal.limits` limity `synchronizacja` i `wersjonowanie`: z mapy `limity` odpowiedzi Home, a gdy jej brak,
z tabeli `PLAN_LIMITS` (`packages/service-kit/src/plans.ts`, kopia katalogu Home: `synchronizacja` i `wersjonowanie` mają `professional`, `ultra` i `bez_limitu`). Plan `null` (Home podaje go tylko dla planów z asystentem)
oznacza `free`. Brak odpowiedzi Home daje `free` na dziesięć sekund; synchronizacja przeglądarki nie zależy od planu, więc żaden punkt Sync nie jest przez limity wyłączany. Kolumna `account.subscriptions.plan` ma ten sam
zestaw wartości (migracja `0005_plans_nexus_home.sql`, dawne `plus`, `pro`, `business` zamienione na `standard`, `professional`, `ultra`); nic jej nie zapisuje, plan żyje tylko w Home.

---

## 5. Usunięcie konta

`POST /internal/accounts/{sub}/delete` (sekret `X-Nexus-One-Sekret`) kasuje od razu konto Nexus One powiązane z `sub` razem ze wszystkimi danymi: magazyn Sync, urządzenia, sesje, powiązanie z Home i dziennik audytowy
([Natychmiastowe usunięcie konta Nexus One](../../adr/nexus-one/0070-immediate-account-erasure.md)). Nic nie zostaje, także wpis o samym usunięciu. Brak opłaty nie usuwa danych Sync, bo plan bezpłatny je obejmuje
([Wygaśnięcie płatności i dane Sync](../../adr/nexus-one/0071-lapse-of-payment-and-sync-data.md)).

Zdarzenia konta Home (`POST /internal/account-events`, nagłówek `X-Nexus-Sekret`): `konto_usuniete` robi to samo (204), `dane_ponad_plan_do_usuniecia` odpowiada 200 `{ "wykonano": false }`. Trasa jest wewnętrzna
(serwer Caddy: 404).

---

## 6. Unieważnienie tokenów Home

Token Home, który Home odrzuca przy odczycie planu (401), dostaje w Sync 401 `token_revoked` w ciągu minuty. Wylogowanie zgłoszone przez Home (`POST /oauth2/backchannel-logout`,
[Odbiornik wylogowania kanałem zwrotnym w Sync](../../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)) działa od razu: `sid` odrzuca tokeny tej sesji Home, samo `sub` kończy sesje konta w Nexus One i odrzuca tokeny
wydane do chwili wylogowania (zapisy w Valkey, `apps/api/src/home/home-logout.ts`). Home jeszcze nie wysyła tego zdarzenia.

---

## 7. Testy

`apps/api/test/integration/sync.test.ts` obejmuje dwa profile przeglądarki na poziomie protokołu przez lokalny serwer: zakładki z konfliktem wersji i usunięciem poddrzewa, hasła odrzucane bez hasła synchronizacji
i przyjmowane jako szyfrogram (sprawdzenie w bazie, że jawna treść nie występuje), typy Nexus, stronicowanie, czyszczenie danych, uwierzytelnienie. Test z dwiema rzeczywistymi przeglądarkami to
`tests/e2e/nexus-one/sync-two-browsers.mjs` (napisany, nieuruchomiony; [Stan weryfikacji](validation/gates.md)).

---

_Koniec dokumentu. Serwer Sync — Stan wdrożenia, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
