<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/e2e/platform/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy end-to-end platformy

## Cel

Stały zestaw testów E2E całego Nexus 1.0 na żywym etapie: jedno konto testowe Nexus Home loguje się
do aplikacji tak, jak robi to klient. Testy tylko logują się i czytają; każdą sesję, którą założyły,
na końcu zamykają.

| Aplikacja | Co sprawdza |
|---|---|
| Nexus | przeglądarka (Playwright, Chromium): logowanie kontem Home, sesja `/api/auth/me` 200, wylogowanie (401), wylogowanie z Home |
| Nexus One | API tokenów jak przeglądarka Nexus One: logowanie w Home, kod PKCE klienta `nexus-one-desktop`, sesja Nexus One Account, token Sync, `userinfo`, serwer Sync przyjmuje token; na końcu unieważnienie tokenów i wylogowanie |
| Nexus Mail | scenariusz platformy `nexus-mail` (tabela niżej); osobnego testu przeglądarki webmaila nie ma |

Scenariusze platformy (umowa planów i dostępu z 07.10.2026: wejście do aplikacji wyłącznie z kontem Nexus Home):

Ostatni przebieg: 10.12.2026 15:14 UTC (staging, `e2e_platform.py staging` przez `sudo`, Nexus Mail `20261210-112722-a7e753f`): zielone 8, błędy 0, oczekujące 4. Stan oczekujących według przebiegu z `--oczekujace` z 18.11.2026 (staging: Nexus `nr-27`, Nexus Home
`nr-18`, Nexus One `nr-9`; wyniki scenariuszy oczekujących bez zmian od 15.11.2026).

| Scenariusz | Co sprawdza | Stan |
|---|---|---|
| `create-account-z-nexusa` | `nexus.` prowadzi do „Załóż konto” prowadzi do zakładanie konta Home z parametrem `next` prowadzi do logowanie prowadzi do powrót do aplikacji | działa |
| logowanie istniejącym kontem prowadzi do aplikacja | pokrywa go test `nexus` (przeglądarka: Home prowadzi do powrót do aplikacji, sesja, wylogowanie) | działa |
| `cennik` | cennik Home `GET /api/account/payments/pricing` zgodny z umową (plany, kolejność, ceny netto, ceny brutto z VAT 23%, usługa `agent`, krotność, brak pól okresu próbnego i opłaty za miejsce); strona Nexusa i strona platformy pokazują każdy plan i jego cenę netto za miesiąc z Home (pozostałe kwoty raport wymienia bez wymagania: strona Nexusa podaje tylko kwoty netto) | działa, tylko odczyt |
| `konto-bez-asystenta` | konto na planie bez asystenta dostaje w aplikacji 402 `wymagany_plan_z_asystentem` i odesłanie do `danaco-nexus.pl/account/plans` | działa |
| `platnosc-plan` | konto testowe w Home (ze zgodą na regulamin) prowadzi do podpisane zdarzenie Stripe `customer.subscription.created` (cena `nexus_premium_month`) na webhook Home prowadzi do plan `premium` i krotność 1 w `/api/access/me`; `id_token` niesie tylko tożsamość (`sub`, adres, nazwa), bez pól `nexus_*` (decyzja: plan, limity i dostęp są przy koncie); asystent w Nexusie bez 402; na końcu `customer.subscription.deleted` i usunięcie konta. Tylko staging, na production pominięty | oczekuje na wydanie: Home z tokenem tylko tożsamości (przebiegi 15.11 i 18.11.2026: pozostałe kroki zielone, zapis konta w Nexusie stagingu działa po `DEFAULT false` kolumny `konta_home.konto_probne`) |
| `usuniecie-konta` | konto testowe loguje się do Home (token `nexus-one-desktop`) i do Nexusa; po `DELETE /api/account` Home odrzuca token (401), odświeżenie daje `invalid_grant`, Sync (`/nexus-one2/sync`) odrzuca token (401) i sesja Nexusa kończy się (401) w ciągu 150 s. Tylko staging | oczekuje na wydanie: przebiegi 15.11 i 18.11.2026 — Home i Nexus zgodne, Sync Nexus One `nr-9` odpowiada 403 zamiast 401 przez 150 s |
| `chmura-sso` | konto Professional (zdarzenie Stripe jak w `platnosc-plan`, cena `nexus_professional_month`; konto chmury dostaje tylko plan z synchronizacją plików — Professional, Ultra AI; plan sprawdzany w `/api/access/me?aplikacja=nexus`): bez sesji chmura `test.danaco-nexus.pl/chmura/` nie wpuszcza, z sesją Nexusa wpuszcza bez logowania (Nexus zakłada konto chmury przy pierwszym wejściu); `status.php` 200. Tylko staging | oczekuje na wydanie Nexusa z `main`: przebieg 18.11.2026 07:28 UTC (Nexus `nr-27`) — plan `professional` w `/api/access`, z sesją Nexusa chmura stagingu odsyła na `/chmura/login` |
| `nexus-mail` | konto Premium zakładane nazwą w domenie kont `nexus.mail.pl` (skrzynkę osobistą zakłada Home przy rejestracji, ADR-0100 Nexus Mail; `POST /v1/me/mailboxes` wycofane, ADR-0104); tokeny Home klienta `nexus-mail-mobile` z zakresami `nexus.mail` i `nexus.assistant`; plan w `/api/access/me?aplikacja=nexus-mail`; token poczty, sesja JMAP, wysyłka do siebie i odbiór w Inbox, asystent (`/v1/assistant/improve`, strumień `start`…`done`). Tylko staging | oczekuje na wydanie Home stagingu z `DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS=nexus.mail.pl`: przebieg 18.11.2026 07:28 UTC (Home `nr-18`) — rejestracja nazwą 422; klient `nexus-mail-mobile` (302), tokeny i plan zielone od zmiany stagingu  (06:20 UTC) |
| `wyprobuj-zamkniete` | `/wyprobuj` nie otwiera aplikacji bez konta i nie zakłada sesji; strona Nexusa może przekierować `/wyprobuj` na aplikację (301 na `app.`) | działa, tylko odczyt |
| `linki-prawne` | linki regulaminu, polityki, cookies i kontaktu na stronie platformy, w formularzu zakładania konta, na stronie Nexusa i w aplikacji prowadzą do `danaco-nexus.pl` i dają 200; kotwice sekcji tej samej strony (na przykład `#prywatnosc`) nie są linkami prawnymi | działa |
| `tabela-domen` | `danaco-nexus.pl`, `www.`, `nexus.`, `app.` (poza indeksem), `one.`, `poczta.`, `api.` i stagingi `test-*` (bez hasła 401, z hasłem 200 albo 302) zgodnie z `platforma/caddy/README.md` | działa, tylko odczyt |

Scenariusz zależny od niewydanych zmian jest w pełni napisany, ale ma w rejestrze (`SCENARIUSZE` w
`scenarios_platform.py`) powód w polu `oczekuje`: raport pokazuje stan `OCZEKUJE` z powodem, wynik
zostaje zielony. Po wydaniu zmiany usuwa się powód z rejestru. Wymuszenie przed wydaniem:
polecenie z rozdziału „Kto korzysta” z opcją `--oczekujace`; wybór scenariuszy bez testów Nexusa i Nexus One:
opcja `--tylko tabela-domen,cennik` (scenariusze `cennik`, `tabela-domen` i
`wyprobuj-zamkniete` tylko czytają; `platnosc-plan`, `usuniecie-konta`, `chmura-sso` i `nexus-mail` zakładają i
usuwają konto testowe, a `nexus-mail` zostawia skrzynkę do dobowego uzgadniania kont; pozostałe logują się i na
końcu zamykają sesje). `sudo env` przekazuje tylko zmienne podane w poleceniu, więc `E2E_DOMENA_KONT`,
`E2E_MAIL_REDIRECT_URI` i pozostałe zmienne `E2E_*` dopisuje się do niego jawnie.

Konta testowe scenariuszy `platnosc-plan`, `usuniecie-konta`, `chmura-sso` i `nexus-mail` zakłada sam scenariusz
(`POST /api/account/registration` ze zgodą). Bez zmiennej `E2E_DOMENA_KONT` konto ma adres `<prefiks>-<numer>@test.invalid`
(etap Home bez domeny kont, `poczta_domena_kont` pusta — staging `nr-18`). Z `E2E_DOMENA_KONT=nexus.mail.pl` rejestracja
idzie przez pole `nazwa`, a adres konta (login i skrzynka) powstaje w tej domenie. Scenariusz `nexus-mail` rejestruje
konto w domenie `nexus.mail.pl` także bez tej zmiennej, bo skrzynkę osobistą zakłada wyłącznie Home przy rejestracji;
etap Home z ustawioną domeną kont przyjmuje rejestrację tylko nazwą, więc pozostałe scenariusze uruchamia się wtedy z
`E2E_DOMENA_KONT=nexus.mail.pl`. Klient `nexus-mail-mobile` wraca na adres `pl.danaco-core.nexus-mail://callback` (inny:
`E2E_MAIL_REDIRECT_URI`; adres musi być wpisany dla klienta w `DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` etapu Home). Plan
konta scenariusze czytają z `/api/access/me?aplikacja=<aplikacja>` (decyzja), nie z tokenu.

Konto bez asystenta (`konto-bez-asystenta`): hasło i login jak konto dymne, z pliku
`$DANACO_NEXUS_1_SECRETS_DIR/nexus-home/<production|staging>/smoke-account-without-assistant.env` (`DANACO_NEXUS_1_SMOKE_LOGIN`, `DANACO_NEXUS_1_SMOKE_PASSWORD`; inny plik:
`E2E_PLIK_KONTA_BEZ_ASYSTENTA`) albo ze zmiennych `E2E_EMAIL_BEZ_ASYSTENTA`, `E2E_HASLO_BEZ_ASYSTENTA`.
Konto musi leżeć na planie Nexus Free i nie może być kontem własnym ani kontem z planem `bez_limitu`.

Płatność planu (`platnosc-plan`) nie używa kluczy Stripe: podpisuje zdarzenia sekretem webhooka stagingu z pliku
`$DANACO_NEXUS_1_SECRETS_DIR/nexus-home/staging/secrets/stripe-webhook-secret` (inny plik: `E2E_PLIK_SEKRETU_WEBHOOKA`; czyta go
root, więc przez `sudo`). Konto testowe zakłada i usuwa sam scenariusz (adres `e2e-platnosc-…@test.invalid`);
w bazie Home zostają wpisy dziennika zdarzeń i rekord subskrypcji z identyfikatorami `cus_e2e_…`/`sub_e2e_…`.

## Kto korzysta

Operator wydań ręcznie, po `danaco-release preview` (staging), przed `danaco-release promote` — zielony wynik na stagingu
jest warunkiem promocji na production (`danaco-release` sam testów platformy nie uruchamia). Polecenie z korzenia
repozytorium:

```bash
sudo -n env DANACO_NEXUS_1_SECRETS_DIR="$DANACO_NEXUS_1_SECRETS_DIR" DANACO_NEXUS_1_PROGRAMS_DIR="$DANACO_NEXUS_1_PROGRAMS_DIR" \
  PLAYWRIGHT_BROWSERS_PATH="$PLAYWRIGHT_BROWSERS_PATH" E2E_NODE="$(command -v node)" \
  E2E_DOMENA_KONT=nexus.mail.pl \
  python3 -I tests/e2e/platform/e2e_platform.py staging   # albo production; opcje: --tylko scenariusze, --oczekujace
```

Konto testowe: `$DANACO_NEXUS_1_SECRETS_DIR/nexus-home/<production|staging>/smoke-account.env`, hasło stagingu:
`$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/staging-test-account.env` (inny plik: `E2E_PLIK_STAGINGU`). Pliki czyta root, więc testy uruchamia się przez `sudo -n`;
`env` przekazuje tylko wymienione zmienne, a `E2E_NODE` wskazuje Node.js, bo `sudo` ma własne `PATH`. Kod wyjścia: 0 — zielone (pominięte nie psują wyniku), 1 — błąd, 2 — złe
użycie albo brak danych konta.

Logikę testów (bez żywego etapu) sprawdza kontrola repozytorium: `tests/` na mocku usług
(`pytest -n 4 testy-e2e/testy` z katalogu `<korzeń repozytorium>`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `e2e_platform.py` | uruchomienie testów etapu, test Nexus One, raport i kod wyjścia | człowiek | tak |
| `nexus_browser.mjs` | test Nexusa w przeglądarce (Playwright z `$DANACO_NEXUS_1_PROGRAMS_DIR`) | człowiek | tak |
| `scenarios_platform.py` | scenariusze platformy, rejestr z powodami oczekiwania na wydanie, tabela domen | człowiek | tak |
| `platform_browser.mjs` | części przeglądarkowe scenariuszy: wyrenderowana strona, „Załóż konto” prowadzi do logowanie prowadzi do aplikacja, linki w aplikacji | człowiek | tak |
| `tests/` | testy jednostkowe logiki na mocku Home, Nexus One Account i Sync oraz na mocku klienta HTTP dla scenariuszy platformy | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych: testy nie zapisują zrzutów ani raportów, a testy jednostkowe piszą
tylko w katalogach tymczasowych pytest.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
