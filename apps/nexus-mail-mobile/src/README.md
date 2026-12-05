<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod aplikacji mobilnej

## Cel

Kod aplikacji Expo: ekrany (expo-router), komponenty, usługi czasu działania, kopia lokalna w SQLite, czytnik wiadomości, powiadomienia, blokada biometryczna, przyjmowanie udostępnień i widżet.

## Kto korzysta

Programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `config.ts` | tożsamość klienta `nexus-mail-mobile` i adresy serwerów (zmienne `EXPO_PUBLIC_NEXUS_*`) | zespół (git) | tak |
| `settings.ts` | ustawienia aplikacji: motyw, język, powiadomienia, blokada | zespół (git) | tak |
| `appearance.ts` | wybór motywu (jasny, ciemny, AMOLED, północ) i styl paska stanu | zespół (git) | tak |
| `app/` | ekrany i trasy; opis w [app/README.md](app/README.md) | zespół (git) | tak |
| `components/` | komponenty ekranów; opis w [components/README.md](components/README.md) | zespół (git) | tak |
| `runtime/` | usługi czasu działania: logowanie, konto, szyfrowanie, powiadomienia; opis w [runtime/README.md](runtime/README.md) | zespół (git) | tak |
| `data/` | kopia lokalna: `sqlite-store.ts` (magazyn `Store` w SQLite z migracjami), `body-cache.ts` (pamięć treści wiadomości z limitem), `test-database.ts` (baza w pamięci dla testów) | zespół (git) | tak |
| `push/` | powiadomienia bez treści: `notifications.ts` (kanał, zgoda, token urządzenia, licznik na ikonie), `push-gateway.ts` (rejestracja w brokerze powiadomień, ADR-0074), `reminders.ts` (przypomnienia wydarzeń i zadań zaplanowane w systemie na tydzień naprzód) | zespół (git) | tak |
| `reader/` | czytnik: `message-body.tsx` (HTML w WebView bez JavaScriptu), `sanitizer-host.tsx` i `sanitizer-protocol.ts` (oczyszczanie tym samym kodem co webmail w ukrytym WebView); `sanitizer-script.generated.ts` powstaje z `scripts/build-sanitizer.mjs` i nie wchodzi do gita | zespół (git) | tak |
| `security/` | blokada biometryczna lub kodem urządzenia: `biometric.ts`, `lock-policy.ts` (czas karencji), `lock-gate.tsx` (blokada ekranu) | zespół (git) | tak |
| `share/` | przyjmowanie udostępnień do aplikacji: `share-intake.ts`, `intake-handler.tsx`, `pending-compose.ts` (zawartość czekająca na okno wiadomości), `files.ts` (wybór plików i zdjęć) | zespół (git) | tak |
| `widgets/` | widżet nieprzeczytanych Androida: `unread-widget.tsx`, `widget-task-handler.tsx`, `publish-widget.tsx`, `widget-state.ts` | zespół (git) | tak |
| `*.test.ts`, `*.test.tsx` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
