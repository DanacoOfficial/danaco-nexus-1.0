<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0052-work-offline.md -->
<!-- Responsibility:   Documents 0052-work-offline.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0052. Praca offline webmaila: replika, kolejka wychodząca, service worker

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Webmail ma się uruchamiać bez sieci, pokazywać już pobrane wiadomości, pozwalać pisać i porządkować
pocztę oraz dosłać zmiany po powrocie połączenia. Token poczty nie może trafić do kodu strony (ADR-0021),
a dane zostawione na komputerze współdzielonym trzeba dać się usunąć.

## Rozważone warianty

| Kryterium | Replika IndexedDB + kolejka + service worker | Sama pamięć podręczna HTTP | Tylko stan w pamięci strony |
|---|---|---|---|
| Start bez sieci | tak (powłoka i `offline.html`) | tylko zasoby, bez danych | nie |
| Lista i treść bez sieci | tak, z repliki i pamięci podręcznej ciał | nie | nie |
| Wysyłka i szkice bez sieci | tak, kolejka | nie | nie |
| Wyczyszczenie danych | jedna operacja usuwa replikę i pamięć powłoki | trudne | nie dotyczy |

## Decyzja

- Replika (`packages/sync`): wiadomości, foldery, stan synchronizacji i pamięć podręczna ciał w
  IndexedDB. Lista, otwarcie wiadomości i wyszukiwanie najpierw czytają z repliki, potem z sieci.
- Zmiany flag, przenoszenia i usuwania idą optymistycznie i do kolejki; odrzucone przez serwer
  są pokazywane użytkownikowi w komunikacie, a lista jest odczytywana ponownie z serwera.
- Wiadomości do wysłania i szkice zapisywane bez sieci trafiają do `Outbox`; przy powrocie połączenia
  są dostarczane od razu (bez okna cofnięcia; zachowują wybraną godzinę wysyłki). Odrzucone zostają w
  kolejce z przyczyną i można je ponowić lub usunąć w Ustawieniach.
- Service worker (`public/sw.js`): pamięć powłoki aplikacji (`/shell`), `_next/static`, `offline.html`;
  żądań `/jmap`, `/api`, `/auth` nie zapisuje nigdy. Stronę po przekierowaniu (logowanie) nie uznaje za powłokę.
- Tożsamości nadawcy i ostatnia sesja (konta) są pamiętane w `localStorage`, aby okno pisania i start
  działały bez sieci; wylogowanie usuwa replikę, pamięć powłoki i zapamiętaną sesję.

## Konsekwencje

- Zmiany w plikach i kalendarzu offline nie są objęte: moduły dodatkowe wymagają sieci.
- Pierwsze uruchomienie wymaga połączenia, bo powłoka trafia do pamięci dopiero po pierwszej wizycie.
- Test przeglądarkowy (E2E) service workera i IndexedDB nie został uruchomiony w tej pracy.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
