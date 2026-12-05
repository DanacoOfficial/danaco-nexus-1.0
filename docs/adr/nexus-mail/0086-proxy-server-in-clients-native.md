<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0086-proxy-server-in-clients-native.md -->
<!-- Responsibility:   Documents 0086-proxy-server-in-clients-native.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0086: Klienci natywni czytają obrazy zdalne i kalendarze z adresu przez proxy serwera

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/client-core`, `aplikacja/apps/desktop`, `aplikacja/apps/mobile`
- Powiązane: ADR-0077 (trasy proxy po stronie serwera), ADR-0055 (druk i treść bez skryptów), rozstrzygnięcie koordynatora nr 7

## Kontekst

Mobile pobierał obrazy zdalne wiadomości wprost z serwera nadawcy (adres IP urządzenia i godzina otwarcia trafiały do
nadawcy), a subskrypcje kalendarzy z adresu były na desktopie i mobile odrzucane albo czytane wprost. ADR-0077 dodaje trasy
proxy w płaszczyźnie sterowania: obrazy i `text/calendar` pobiera serwer, z ochroną przed adresami wewnętrznymi
i limitami rozmiaru, czasu i przekierowań.

## Decyzja

1. `ServerProxy` w `client-core` woła trasy proxy z tokenem poczty osoby; każda odpowiedź inna niż sukces
   (w tym brak trasy, 404) jest odmową `ProxyRefusedError`, a 401 jest końcem sesji.
2. Obrazy zdalne po zgodzie osoby: sanityzator wiadomości zamienia adresy na znaczniki
   `https://nexus-image-proxy.invalid/?u=<szesnastkowo zakodowany adres>`; `embedRemoteImages` pobiera każdy obraz przez
   proxy i wstawia go jako `data:`. Polityka dokumentu ramki dopuszcza wyłącznie `data:` i `cid:`.
3. Subskrypcje kalendarzy z adresu: `readFeed` klienta natywnego (desktop: `data/use-replica.ts`, mobile:
   `runtime/account-provider.tsx`) woła trasę `calendar-feed`. Gdy odczyt się nie uda, kalendarz zachowuje kopię
   z poprzedniego pobrania (zachowanie `CalendarController`), więc brak trasy nie psuje pozostałych kalendarzy.
   Odczyt wprost z ograniczeniami został zastąpiony tym wariantem, bo ujawniałby adres IP urządzenia.
4. Żadna funkcja nie jest usuwana: subskrypcje i obrazy zdalne działają po wdrożeniu tras ADR-0077.

## Skutki

- Ruch zdalny wiadomości wychodzi z serwera, nie z urządzenia; nadawca widzi adres serwera.
- Obrazy zajmują pamięć w dokumencie wiadomości (limit rozmiaru po stronie proxy).
- Wymaga wdrożenia tras ADR-0077; do tego czasu klienci pokazują stan „niepotwierdzone”.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
