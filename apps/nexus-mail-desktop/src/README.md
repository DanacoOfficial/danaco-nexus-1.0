<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Interfejs aplikacji desktopowej

## Cel

Interfejs React (Vite, budowany do `dist/`) wyświetlany w oknie Tauri. Logikę poczty daje `@nexus-mail/client-core`, kopię lokalną `@nexus-mail/sync`, a to, czego strona sama nie zrobi (pęk kluczy, zasobnik, pliki, `mailto:`), powłoka Rust z `../src-tauri`.

## Kto korzysta

Programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `main.tsx` | punkt wejścia: wybór okna głównego albo okna wiadomości | zespół (git) | tak |
| `app-context.tsx` | usługi aplikacji dostępne w drzewie komponentów (`AppServices`, `useApp`) | zespół (git) | tak |
| `runtime.ts` | złożenie usług: adresy, klient OIDC, logowanie, konta zewnętrzne, proxy serwera | zespół (git) | tak |
| `config.ts` | tożsamość klienta `nexus-mail-desktop` i adresy serwerów (zmienne `VITE_NEXUS_*`) | zespół (git) | tak |
| `shell.ts` | most do powłoki Rust (Tauri IPC): tokeny, zasobnik, pliki, przychodzące `mailto:` | zespół (git) | tak |
| `secure-store.ts` | magazyn tokenów w pęku kluczy systemu przez powłokę | zespół (git) | tak |
| `crypto.ts` | usługa szyfrowania wiadomości i okno hasła klucza (ADR-0096 do 0099) | zespół (git) | tak |
| `incoming-router.ts` | przekierowanie wejść z systemu: `mailto:`, adres powrotu logowania, pliki `.eml` i `.ics` | zespół (git) | tak |
| `eml.ts` | odczyt pliku `.eml` | zespół (git) | tak |
| `message-frame.ts` | dokument ramki czytnika z oczyszczoną treścią | zespół (git) | tak |
| `push-stream.ts` | ponowny eksport strumienia zmian JMAP z `client-core` (wspólny z aplikacją mobilną) | zespół (git) | tak |
| `unread.ts` | licznik nieprzeczytanych dla zasobnika | zespół (git) | tak |
| `updates.ts` | sprawdzanie i instalacja aktualizacji podpisanych kluczem wydania (`UpdateService`) | zespół (git) | tak |
| `settings.ts` | ustawienia aplikacji: motyw, język, praca w tle, uruchamianie z systemem, skróty | zespół (git) | tak |
| `brand-mark.ts` | znak komponentu `Logo` z `brand/logo-mark.json` (kopia z `pnpm run icons`, nie wchodzi do gita); bez kopii ekrany pokazują nazwę produktu | zespół (git) | tak |
| `brand/` | `logo-mark.json`: kopia znaku z zatwierdzonego zestawu | `sync-icons.mjs` | nie, nie wchodzi do gita |
| `i18n.tsx` | teksty i język interfejsu | zespół (git) | tak |
| `components/` | komponenty; opis w [components/README.md](components/README.md) | zespół (git) | tak |
| `windows/` | `main-window.tsx` (okno główne: logowanie, rejestracja, skrzynka), `compose-host.tsx` (okno nowej wiadomości) | zespół (git) | tak |
| `data/` | kopia lokalna: `replica.ts` (otwarcie kopii skrzynki), `use-replica.ts`, `use-background-sync.ts` (runda co 30 s, po zdarzeniu `online` i po powiadomieniu), `account-data.ts` (dane konta w magazynie) | zespół (git) | tak |
| `styles/` | `base.css`: style podstawowe | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
