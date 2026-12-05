<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src — Kod fasady konta i serwera Sync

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

## Cel

Kod TypeScript aplikacji NestJS: punkty wejścia dwóch procesów, moduł aplikacji, konfiguracja, baza danych i moduły funkcji (konta, audyt, klucze, tokeny, OAuth, Nexus Home, Sync).

## Kto korzysta

Dewelopersi usług konta i Sync. Opis serwera Sync: [Serwer Sync](../../../docs/architecture/nexus-one/sync.md).

## Wykaz

| Plik/katalog    | Rola                                                                           | Kto tworzy     | Trwały |
| --------------- | ------------------------------------------------------------------------------ | -------------- | ------ |
| `README.md`     | ten wykaz                                                                      | człowiek       | tak    |
| `main.ts`       | punkt wejścia fasady Gaia (port `PORT`)                                        | człowiek       | tak    |
| `sync-main.ts`  | punkt wejścia serwera Sync (port `SYNC_PORT`)                                  | człowiek       | tak    |
| `bootstrap.ts`  | wspólne uruchomienie aplikacji NestJS: Fastify, filtr błędów, dokument OpenAPI | człowiek       | tak    |
| `app.module.ts` | moduł główny fasady                                                            | człowiek       | tak    |
| `app.tokens.ts` | token wstrzykiwania rejestratora (osobno, by uniknąć cykli importów)           | człowiek       | tak    |
| `config.ts`     | schemat `accountEnvSchema` walidujący zmienne środowiskowe                     | człowiek       | tak    |
| `accounts/`     | konta lokalne i usuwanie konta                                                 | człowiek       | tak    |
| `audit/`        | dziennik audytowy                                                              | człowiek       | tak    |
| `common/`       | zegar, identyfikatory, limity żądań, metadane żądania                          | człowiek       | tak    |
| `database/`     | połączenie, schemat Drizzle i migracje                                         | człowiek       | tak    |
| `family/`       | dawny interfejs panelu rodzica (zapisy 410, odczyty puste)                     | człowiek       | tak    |
| `home/`         | integracja z Nexus Home: tożsamość, klient, powiązania, wylogowanie            | człowiek       | tak    |
| `keys/`         | klucze podpisu tokenów i zestaw JWKS                                           | człowiek       | tak    |
| `oauth/`        | punkty OAuth fasady Gaia i wymiana tokenu                                      | człowiek       | tak    |
| `sync/`         | serwer Sync                                                                    | człowiek       | tak    |
| `tokens/`       | wystawianie i odnawianie tokenów                                               | człowiek       | tak    |
| `proto/`        | klasy TypeScript wygenerowane z definicji protokołu Sync                       | `buf generate` | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych; `proto/generated` odtwarza `pnpm -C services/nexus-one-sync proto`.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src — Kod fasady konta i serwera Sync — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
