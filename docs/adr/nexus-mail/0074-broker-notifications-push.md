<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0074-broker-notifications-push.md -->
<!-- Responsibility:   Documents 0074-broker-notifications-push.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0074: Broker powiadomień push w płaszczyźnie sterowania

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/push`, migracja `0010_push_devices`, `infrastruktura/compose/compose.push.yaml`, `aplikacja/apps/mobile/src/push`
- Uzupełnia: ADR-0002 (JMAP), ADR-0031 (konta w Home), ADR-0040 (wylogowanie z Home)
- Wymaganie: powiadomienia push bez treści w aplikacji mobilnej

## Kontekst

Aplikacja mobilna ma pokazywać powiadomienie o nowej wiadomości, gdy nie jest otwarta. Platformy dostarczają je wyłącznie przez FCM (Android)
i APNs (iOS), a poświadczenia do nich nie mogą trafić do aplikacji ani do Stalwarta. Powiadomienie przechodzi przez serwery Google i Apple, więc nie
może zawierać nadawcy, tematu ani tekstu wiadomości. Klient (`apps/mobile/src/push/push-gateway.ts` i `PushRegistrar` w `client-core`) od początku zakłada
brokera w płaszczyźnie sterowania: `POST /v1/me/push-devices` zwraca `{ id, endpoint }`, `GET …/{id}/verification` zwraca `{ code }`, `DELETE …/{id}` usuwa urządzenie.

## Rozważone warianty

| Kryterium | A. Webhook Stalwarta (`/internal/webhooks/stalwart`) | B. JMAP push: `PushSubscription` z adresem brokera (RFC 8620 §7.2) | C. Broker odpytuje JMAP `EventSource` w imieniu każdego urządzenia |
|---|---|---|---|
| Zdarzenie jest już u nas | tak, ale to zdarzenia śledzenia wiadomości całej platformy, bez wiązania z urządzeniem osoby | tak: serwer sam wysyła `StateChange` przy zmianie skrzynki lub kalendarza | nie, trzeba trzymać otwarte połączenie z tokenem osoby |
| Powiązanie z osobą i urządzeniem | trzeba odgadywać odbiorcę z treści zdarzenia (adres, aliasy, skrzynki współdzielone) | wynika z adresu: każde urządzenie ma własny, nieodgadnięty adres | wynika z połączenia |
| Treść wiadomości w zdarzeniu | metadane wiadomości (nadawca, temat) przechodzą przez brokera | `StateChange` niesie tylko nazwy typów i stany, bez treści | jak B |
| Zgodność z klientem | wymaga nowej ścieżki rejestracji | klient już tak działa (`PushRegistrar`: subskrypcja, kod weryfikacyjny, potwierdzenie) | wymaga stałych połączeń po stronie serwera |
| Koszt i niezawodność | niski | niski, powtarzanie dostaw i weryfikację adresu zapewnia protokół | wysoki, połączenia do utrzymania i wznawiania |

## Decyzja

Wybrany wariant (`PushSubscription` z adresem brokera): mechanizm JMAP push serwera poczty. Broker jest odbiorcą adresów `PushSubscription` urządzeń.

1. **Rejestracja.** `POST /v1/me/push-devices` (token Home z zakresem `nexus.mail`; treść `{ platform: android|ios, token, deviceClientId, locale? }`)
   zapisuje urządzenie osoby i zwraca `201 { id, endpoint }`. `endpoint` to `https://<host poczty>/v1/push/receive/<id>.<sekret>`; sekret ma 32 losowe bajty,
   w bazie leży tylko jego skrót SHA-256. To samo urządzenie (`deviceClientId`) rejestrowane ponownie zachowuje `id` i dostaje nowy adres. Token urządzenia
   przechodzi do osoby, która zarejestrowała go ostatnia. Limit: `PUSH_MAX_DEVICES` (10) na osobę, 409 `push-device-limit`. Platforma bez poświadczeń: 503 `push-not-configured`.
2. **Weryfikacja adresu.** Serwer poczty wysyła na adres `PushVerification`; broker zapisuje kod. `GET /v1/me/push-devices/{id}/verification` zwraca `{ code }`
   właścicielowi urządzenia, a do czasu nadejścia kodu 404 (klient pyta ponownie). Aplikacja potwierdza subskrypcję w JMAP `PushSubscription/set`.
3. **Odbiór.** `POST /v1/push/receive/{id}.{sekret}` jest publiczny (adres jest poświadczeniem, bo serwer poczty nie ma jak podać tokenu), odpowiada 204 na każdą
   poprawną dostawę, a 404 na adres, którego nie wydano. `StateChange` uruchamia wysyłkę do urządzenia.
4. **Powiadomienie bez treści.** Platformie idzie stały tekst („Nowa wiadomość”, „Zmiana w kalendarzu”, „Nowe zmiany”, po polsku lub angielsku według `locale`,
   domyślnie po polsku) oraz `kind` i `count`. `count` to liczba zmian poczty od ostatniego wysłanego powiadomienia. Zmiany w odstępie krótszym niż
   `PUSH_MIN_INTERVAL_SECONDS` (10 s) nie wysyłają osobnych powiadomień, tylko zwiększają licznik następnego; zadanie `flush-push`
   (`POST /v1/push/maintenance/flush`, co minutę) wysyła zaległe powiadomienie po upływie odstępu, więc ostatnia zmiana z serii nie czeka na kolejną.
   Nową pocztą jest wyłącznie typ `EmailDelivery` (RFC 8621 §1.5); zmiana typu `Email` (przeczytanie, flaga, przeniesienie) daje powiadomienie „Nowe zmiany”.
   Klient subskrybuje `EmailDelivery` i `CalendarEvent`.
5. **Adaptery.** FCM HTTP v1 (`projects/{id}/messages:send`, token OAuth 2.0 z asercji RS256 konta usługi) i APNs po HTTP/2 z tokenem JWT ES256 klucza `.p8`.
   Poświadczenia to ścieżki plików sekretów (`PUSH_FCM_SERVICE_ACCOUNT_PATH`, `PUSH_APNS_KEY_PATH` z `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID`, `PUSH_APNS_TOPIC`),
   czytane przy starcie; wartości nie trafiają do logów ani do repozytorium. Token odrzucony przez platformę (FCM `UNREGISTERED`, APNs 410 lub `BadDeviceToken`) usuwa urządzenie.
6. **Brak poświadczeń.** Proces startuje, wysyłka do tej platformy jest wyłączona, a dziennik zawiera wpis `push-disabled platform=… reason=…` (przy starcie),
   `push-registration-refused` (przy rejestracji) i `push-skipped` (raz na proces przy pominiętej dostawie). Zapisano to w `docs/architecture/nexus/blokady.md`.
7. **Wylogowanie z Home.** Urządzenia sesji, która się zakończyła (`sid` w logout tokenie), są usuwane razem z unieważnieniem tokenów poczty tej sesji;
   urządzenia konta wylogowanego wszędzie (logout token z samym `sub`, urządzenia zarejestrowane przed wylogowaniem) są usuwane z unieważnieniem tokenów całego konta (ADR-0040).
8. **Trasy serwera Caddy.** `/v1/me/push-devices*` i `/v1/push/receive/*` kierują do płaszczyzny sterowania zarówno `Caddyfile` Compose (`infrastruktura/compose/caddy/Caddyfile`), jak i fragment `(danaco-nexus-mail)` serwera Caddy platformy (razem z `/v1/auth/backchannel-logout`); asystent natywnych klientów (`/v1/assistant/*`) ma trasę w obu.

## Zgodność z klientem

Kontrakt zgadza się z `push-gateway.ts` bez zmian w kliencie: ścieżki, metody, pola `platform`, `token`, `deviceClientId` w żądaniu oraz `id`, `endpoint`, `code`
w odpowiedziach; klient traktuje 404 weryfikacji jako „jeszcze nie ma”, a 404 usunięcia jako sukces. Pole `locale` jest opcjonalne i klient jeszcze go nie wysyła
(powiadomienia idą po polsku); `201` przy rejestracji spełnia `response.ok`. Zakres brokera to rejestracja urządzeń i dostawa; aplikacja sama synchronizuje dane po otwarciu.

## Konsekwencje

- Serwer poczty musi móc połączyć się z publicznym adresem hosta poczty (JMAP push wymaga HTTPS); sprawdzenie na żywym Stalwarcie nie było możliwe, jest w `docs/architecture/nexus/blokady.md`.
- Poświadczenia FCM (projekt Firebase) i APNs (klucz `.p8`, identyfikator zespołu) dostarcza właściciel; do tego czasu rejestracja urządzenia zwraca 503.
- Powiadomienie ujawnia platformie tylko fakt i porę zmiany oraz jej rodzaj, nie dane poczty.
- Tabela `push_devices` rośnie o jeden wiersz na urządzenie; wiersze znikają przy wyrejestrowaniu, odrzuceniu tokenu i wylogowaniu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
