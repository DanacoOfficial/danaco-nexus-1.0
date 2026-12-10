<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-update-server/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# services/nexus-one-update-server — Serwer aktualizacji Nexus One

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

Serwer Omaha 4 dla Nexus One Updater (`//chrome/updater`, [Aktualizator Nexus One](../../docs/adr/nexus-one/0007-updater.md)): odpowiedzi o aktualizacjach podpisane CUP, przyjmowanie raportów awarii i dzienników zdarzeń,
lista zagrożeń ochrony przeglądarki ([Ochrona oparta na otwartych listach zagrożeń](../../docs/adr/nexus-one/0044-protection-open-threat-lists.md)) oraz katalog repozytoriów pakietów `/repo/*`
([Serwer aktualizacji Nexus One](../../docs/adr/nexus-one/0029-update-server.md)).

## Kto korzysta

Autor wydań (wpisy w `releases.json`), administrator usług (klucze, lista zagrożeń, wyjątki) i dewelopersi serwera (`pnpm test`, `pnpm typecheck`, `pnpm lint`). Uruchomienie na etapie opisuje [Stos etapu i wydania](../../tools/nexus-one-stack/README.md).

## Wykaz

| Plik/katalog                                                                                                                        | Rola                                                                                                                            | Kto tworzy   | Trwały |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------ |
| `README.md`                                                                                                                         | ten wykaz i opis serwera                                                                                                        | człowiek     | tak    |
| `src/`                                                                                                                              | kod serwera: `main.ts`, `server.ts`, `config.ts`, `cup.ts`, `omaha.ts`, `intake.ts`, `threats.ts`, `update-threats.ts`          | człowiek     | tak    |
| `test/`                                                                                                                             | testy Vitest: `config`, `cup`, `omaha`, `server` (w tym pliki wydań, zakresy bajtów i `HEAD`), `threats`                        | człowiek     | tak    |
| `Dockerfile`                                                                                                                        | obraz `nexus-update-server`                                                                                                     | człowiek     | tak    |
| `nexus-one-packages.asc`                                                                                                             | publiczny klucz OpenPGP repozytoriów apt i dnf                                                                                  | skrypt wydań | tak    |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                                                                             | zależności i polityki łańcucha dostaw pnpm ([Polityki łańcucha dostaw pnpm](../../docs/adr/nexus-one/0036-pnpm-supply-chain-policies.md)) | pnpm         | tak    |
| `tsconfig.json`, `tsconfig.build.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore`, `.gitignore` | konfiguracja narzędzi                                                                                                           | człowiek     | tak    |
| `dist/`                                                                                                                             | wynik kompilacji (poza repozytorium)                                                                                            | `pnpm build` | nie    |

## 1. Trasy

| Ścieżka                       | Opis                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /service/update2/json`  | sprawdzenie aktualizacji; odpowiedź podpisana CUP (`X-Cup-Server-Proof`, `ETag`)                                                                                                                                                                                                                                                                                                                      |
| `POST /cr/report`             | raporty awarii updatera                                                                                                                                                                                                                                                                                                                                                                               |
| `POST /log/`                  | dzienniki zdarzeń updatera                                                                                                                                                                                                                                                                                                                                                                            |
| `GET /healthz`                | stan                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /protection/hosts.txt`   | lista zagrożeń dla ochrony przeglądarki; bez listy odpowiedź 503                                                                                                                                                                                                                                                                                                                                      |
| `POST /protection/report`     | zgłoszenie błędnie zablokowanego hosta                                                                                                                                                                                                                                                                                                                                                                |
| `GET /repo/*`, `HEAD /repo/*` | pliki katalogu wydań (tylko do odczytu): repozytoria apt i dnf, instalatory Windows, plik APK; obsługa pojedynczego zakresu bajtów (`Range`, odpowiedź 206 albo 416), by telefon mógł wznowić pobieranie. Do wydania Linuksa serwer Caddy odpowiada 404 na ścieżki Linuksa ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../docs/adr/nexus-one/0078-package-repository-not-public.md)) |

## 2. Konfiguracja

Zmienne środowiskowe walidowane przy starcie.

| Zmienna                       | Znaczenie                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `CUP_KEYS`                    | `<wersja>=<plik PEM PKCS#8>[,…]`; wszystkie wersje kluczy, którymi podpisują klienci w obiegu                                                |
| `RELEASES_FILE`               | katalog wydań (JSON, tablica wydań: appid, wersja, kanał, platforma, architektura, CRX3, łatki zucchini, instalator); przeładowanie `SIGHUP` |
| `INTAKE_DIR`                  | katalog na raporty awarii i dzienniki zdarzeń                                                                                                |
| `PORT`, `HOST`, `SERVER_NAME` | nasłuch i nazwa w odpowiedziach                                                                                                              |
| `THREAT_LIST_FILE`            | lista zagrożeń wystawiana pod `GET /protection/hosts.txt`; bez niej punkt odpowiada 503                                                      |
| `THREAT_EXCEPTIONS_FILE`      | opcjonalnie: hosty potwierdzone jako błędnie wpisane na listę (jeden w wierszu), pomijane przez `update-threats`                             |
| `REPO_DIR`                    | katalog wydań podawany pod `/repo/` (w stosie `/repo`, tylko do odczytu); bez zmiennej `/repo/` odpowiada 404                                |

Wybór wydania: ta sama platforma i architektura, kanał nie bardziej eksperymentalny niż kanał klienta (`stable` ⊂ `beta` ⊂ `dev`), zgodność z `targetversionprefix`, wersja nowsza od zainstalowanej; wycofanie tylko przy
`rollback_allowed` z prefiksem. Wydania oznaczone `pulled` nie są oferowane.

## 3. Lista zagrożeń

`node dist/update-threats.js` (zmienna `THREAT_LIST_FILE`) pobiera otwarte listy, czyli URLhaus (abuse.ch, CC0: aktywne hosty ze złośliwym oprogramowaniem; od 2026 abuse.ch wydaje pliki tylko z osobistym `Auth-Key`, więc plik hostów `urlhaus-filter-hosts-online.txt` pochodzi z projektu malware-filter, który odbudowuje go z URLhaus co 12 godzin) i Phishing.Database (MIT: aktywne domeny phishingowe), i zapisuje jedną
posortowaną listę hostów. Wpisy, które zablokowałyby całą platformę współdzieloną (na przykład `github.io`, `google.com`), są pomijane; ich subdomeny zostają. Źródło, które nie odpowiada, jest pomijane z ostrzeżeniem (wiersz JSON `level: warn` na stderr), a lista powstaje z pozostałych; aktualizacja kończy się błędem, gdy nie odpowiedziało żadne źródło albo lista wyszłaby pusta, i wtedy zostaje poprzednia lista.
Uruchamiane raz na dobę (timer wdrożenia); przeglądarka pobiera listę raz na dobę.

### 3.1 Zgłoszenia błędów i wyjątki

`POST /protection/report` `{"host": "..."}` przyjmuje tylko host, który przeglądarka blokuje według bieżącej listy (sam host albo subdomena hosta z listy); inny host dostaje 422, a bez listy punkt odpowiada 503.
Zgłoszenia nie trafiają do osobnych plików: jeden plik na host i dzień w `<INTAKE_DIR>/threats/<dzień>/` zawiera `host`, liczbę zgłoszeń (`reports`) oraz czas pierwszego i ostatniego, więc powtarzane zgłoszenie
nie zajmuje więcej miejsca.

Obsługa: operator przegląda pliki dnia, sprawdza host w źródłach i, gdy jest czysty, dopisuje go do pliku `THREAT_EXCEPTIONS_FILE` (w stosie `<DATA_DIR>/update/threats/wyjatki.txt`: jeden host w wierszu, `#` otwiera
komentarz). Najbliższa dobowa aktualizacja pomija w liście dokładnie te hosty (wpisy ich subdomen zostają). Wyjątek obowiązuje, dopóki plik go zawiera; host, który źródło dalej wymienia, wymaga wyjątku, dopóki źródło go wymienia.

## 4. Klucze

Klucz deweloperski: `dev-keys/cup-1.pem` (poza repozytorium). Klucz publiczny trafia do przeglądarki przez `nexus_cup_public_key` w `apps/nexus-one-browser/build/config/nexus_services.gni`. Klucz produkcyjny (CUP 2) leży
w katalogu sekretów etapu ([Stos etapu i wydania](../../tools/nexus-one-stack/README.md)).

## 5. Testy

`pnpm test` (Vitest, pokrycie co najmniej 95%), `pnpm typecheck`, `pnpm lint`.

## Sprzątanie

`dist/` i `node_modules/` są poza repozytorium i powstają przy budowie. Raporty awarii i dzienniki zdarzeń (`INTAKE_DIR`) leżą w danych etapu; ich usuwanie wykonuje właściciel przez kosz.

---

_Koniec dokumentu. services/nexus-one-update-server — Serwer aktualizacji Nexus One — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
