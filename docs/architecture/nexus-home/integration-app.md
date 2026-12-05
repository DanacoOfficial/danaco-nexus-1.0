<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/integration-app.md -->
<!-- Responsibility:   Documents integration-app.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Integracja aplikacji

| | |
|---|---|
| **Produkt** | Danaco Nexus Home |
| **Rodzaj** | Konta, logowanie, plany i płatności platformy Danaco Nexus |
| **Opis** | Nexus Home prowadzi konta użytkowników platformy Danaco Nexus, loguje je do aplikacji jako dostawca OpenID Connect oraz obsługuje plany, płatności Stripe i kredyty. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| Pole | Wartość |
|---|---|
| **Tytuł** | Integracja aplikacji z Nexus Home |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | zespół aplikacji platformy (Nexus, Nexus One, Nexus Mail), która loguje konta Home i pyta o plan |
| **Przeznaczenie** | Opisuje, co Home daje aplikacji, jak ją dodać, jak pytać o dostęp i plan, rozliczać pracę i obsłużyć zdarzenia konta. |
| **Zakres** | dodanie aplikacji, pytanie o dostęp, rozliczenie kredytów, zdarzenia konta (usunięcie, dane ponad plan), wejście z panelu |
| **Poza zakresem** | protokół logowania ([OIDC](oidc.md)), księga kredytów ([Kredyty](payments/credits.md)), plany ([Plany i płatności](payments/README.md)) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [OIDC](oidc.md) · [Plany i płatności](payments/README.md) · [Kredyty](payments/credits.md) · [Konta i sesje](accounts-and-sessions.md) · [Runbook](runbook.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_home/api/access.py`, `services/nexus-api/nexus_home/access.py`, `services/nexus-api/nexus_home/apps.py`, `services/nexus-api/nexus_accounts/app_events.py`, `services/nexus-api/nexus_accounts/sync_deletion.py`, `services/nexus-api/nexus_accounts/oidc/clients.py`, umowy `konta` i `sync` w repozytorium głównym platformy, [ADR-0011](../../adr/nexus-home/0011-events-accounts-to-app.md) |
| **Zasada nadrzędna** | Aplikacja nie ma własnych haseł, rejestracji ani sprzedaży; o koncie, planie i dostępie rozstrzyga Home. |

## Spis treści

1. [Co daje Home aplikacji](#1-co-daje-home-aplikacji)
2. [Dodanie aplikacji](#2-dodanie-aplikacji)
3. [Pytanie o dostęp i plan](#3-pytanie-o-dostęp-i-plan)
4. [Rozliczenie pracy: kredyty](#4-rozliczenie-pracy-kredyty)
5. [Wejście z panelu konta](#5-wejście-z-panelu-konta)
6. [Zdarzenia konta: usunięcie i dane ponad plan](#6-zdarzenia-konta-usunięcie-i-dane-ponad-plan)
7. [Kryteria odbioru](#7-kryteria-odbioru)

---

## 1. Co daje Home aplikacji

Aplikacja bierze z Home tożsamość (`sub` — UUID konta), adres e-mail i nazwę, plan i usługi (`agent`),
limity planu oraz księgę kredytów. Tożsamość niesie token logowania (`id_token`, `userinfo`); plan,
usługi, limity i dostęp aplikacja odczytuje wyłącznie z `/api/access` po `sub` (rozdz. 3), bo token
ich nie zawiera (decyzja Danaco Official z 15.11.2026). Każde aktywne konto ma dostęp do wszystkich aplikacji platformy w
każdym planie (umowa planów z 07.10.2026); plan wpływa na usługi i limity, nie na samo wejście. Aplikacje
nie zakładają skrzynek ani kont: rejestracja z aplikacji prowadzi do formularza Home ([OIDC](oidc.md),
rozdz. „Uwierzytelnienie: prompt, max_age, acr, amr”).

---

## 2. Dodanie aplikacji

1. **Klient OIDC** w `oidc/clients.py` (kod, nie baza) i, dla klienta bez adresów w kodzie, wpis
   `DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` etapu ([OIDC](oidc.md), rozdz. „Klienci i adresy powrotu”).
2. **Nazwa aplikacji** w `APLIKACJE` (`nexus`, `nexus-one`, `nexus-mail`): tylko ona wchodzi do
   pola `aplikacje` i do pytań o dostęp (`/api/access`).
3. **Klucz aplikacji** dla jej serwera: `nexus-home-cli klucz-aplikacji <aplikacja>` drukuje klucz
   `nxa_…` raz; skrót SHA-256 wpisuje się do `DANACO_NEXUS_1_HOME_KEYS_APP` (`{"nexus": "<skrót>"}`), a
   klucz trafia do sekretów serwera aplikacji (plik 0600). Rotacja: nowy klucz, wpis skrótu,
   przeładowanie etapu, zmiana u aplikacji.
4. **Wejście w panelu konta**: wpis `DANACO_NEXUS_1_HOME_APPS_INPUTS` z adresem wejścia, gdy aplikacja jest
   wydana; do tego czasu panel pokazuje „W przygotowaniu” i nie linkuje do wejścia. Ten sam wpis
   steruje stanem na stronie produktu Nexus Mail (`/nexus-mail`).
5. **Odbiornik zdarzeń konta** (rozdz. „Zdarzenia konta: usunięcie i dane ponad plan”): adres wewnętrzny aplikacji w konfiguracji etapu i osobny sekret
   odbioru.

---

## 3. Pytanie o dostęp i plan

Dwa sposoby dają tę samą decyzję (`dostep.ocen_dostep`).

| Wywołanie | Uwierzytelnienie | Kiedy |
|---|---|---|
| `GET /api/access/me?aplikacja=<kod>` | access token konta (`Authorization: Bearer`) | klient (komputer, telefon) pyta o własne konto |
| `GET /api/access/accounts/{sub}` | klucz aplikacji (`Authorization: Bearer nxa_…`) | serwer aplikacji sprawdza konto przy każdym użyciu |

Odpowiedź niesie `sub`, `aplikacja`, `dostep` (bool), `powod` (`konto_nieznane`, `konto_nieaktywne` albo
`null`), `konto_aktywne`, `plan`, `nexus_active`, `nexus_uslugi`, `nexus_krotnosc_agenta`, `aplikacje`,
`email`, `email_verified`, `name`, `powierzenie`; `grupa` jest zawsze `null`. Pole `powierzenie` to akceptacja umów powierzenia
przetwarzania danych z rejestru zgód — `{wersja_regulaminu, wersja_polityki, at}` (czas ISO 8601) — albo `null`, gdy konto jej
nie ma (konto startowe, przeniesione z Nexusa, założone przed wprowadzeniem pola) albo jest nieznane. Odpowiedzi mają `Cache-Control: no-store`.
Token z unieważnionej rodziny albo z konta zablokowanego daje 401.

Pole `plan` to obowiązujący kod planu konta aktywnego (bez opłaconego planu `free`), `null` dla konta
zablokowanego lub nieznanego; plan z asystentem rozpoznaje się po `nexus_active` i usłudze `agent` w
`nexus_uslugi`. Plan nadawany ręcznie `pro_goscinny` występuje w nim
jako `professional` ([ADR-0015](../../adr/nexus-home/0015-accounts-starter-and-plan-pro-guest.md)), bo umowa `konta` nie zna
osobnego kodu; aplikacja widzi limity i usługi planu Professional.

**Wyszukanie konta po adresie** dla zaufanej usługi: `GET /api/access/search?email=<adres>` z kluczem
aplikacji. Odpowiedź 200 to `{"sub": "<UUID>", "konto_aktywne": true|false}`; nieznany adres daje 404,
brak adresu 422, zły albo brak klucza 401. Trasa nie podaje innych danych konta.

Odnośnik z innych aplikacji do ustawień zabezpieczeń konta: `https://danaco-nexus.pl/account#bezpieczenstwo`.

Serwer aplikacji nie zakłada, że access token (15 minut) wystarcza do uznania konta za aktywne: pyta
Home kluczem aplikacji (z krótką pamięcią podręczną) przy tworzeniu sesji i przy pracy, która kosztuje.

**Rozliczenie konta:** `GET /api/access/accounts/{sub}/settlement` (klucz aplikacji) zwraca `plan`,
`nazwa_planu`, `status`, `uslugi`, `krotnosc_agenta`, `limity` i `kredyty` (`saldo`, `przydzielone`,
`zuzyte`). Limity planu (`zadania_rownolegle`, `automatyzacje`, `konta`, `skrzynki`, `wersjonowanie`,
`synchronizacja`, `przestrzen_mb`) egzekwuje aplikacja. Poczta nie ma limitów wysyłania ani odbierania, więc dziennego limitu wysyłki w tej mapie nie ma. Limit `synchronizacja` dotyczy
synchronizacji plików konta z komputerem w Nexusie; Sync Nexus One (zakładki, hasła) i skrzynka
Nexus Mail działają w każdym planie niezależnie od niego.

---

## 4. Rozliczenie pracy: kredyty

| Wywołanie | Działanie |
|---|---|
| `POST /api/access/accounts/{sub}/credits/before-order` | zwraca `{"wystarczy": bool, "kredyty": {...}}` |
| `POST /api/access/accounts/{sub}/credits/charges` | obciążenie po pracy: `klucz` (unikalny w aplikacji, `[A-Za-z0-9:._-]`), `kredyty` (≥ 1), `opis`, opcjonalnie `przebieg` i `szczegoly` |

Ten sam `klucz` drugi raz niczego nie zmienia (`powtorzone: true`). Saldo nie schodzi poniżej zera, a
zablokowane konto nadal płaci za zakończoną pracę. Gdy obciążenie wyczerpuje dostęp, Home wysyła
użytkownikowi jedną wiadomość e-mail (`dostep-wyczerpany`), a aplikacja pokazuje komunikat o wyczerpanym
dostępie i odsyła na stronę Plan i płatności. Odpowiedź 402 dla zlecenia bez środków jest decyzją
aplikacji; komunikaty: [Kredyty](payments/credits.md).

---

## 5. Wejście z panelu konta

Panel konta (`/konto#aplikacje`) i `GET /api/account/apps` pokazują, czy aplikacja jest dostępna i
pod jakim adresem; to jedyne miejsce, w którym Home zna adres wejścia aplikacji. Zmiana stanu aplikacji
na „dostępna” to wpis w konfiguracji etapu i przeładowanie, bez zmiany kodu strony.

---

## 6. Zdarzenia konta: usunięcie i dane ponad plan

Home wysyła aplikacjom dwa zdarzenia (umowa `konta`, webhook `zdarzeniaKonta`, [ADR-0011](../../adr/nexus-home/0011-events-accounts-to-app.md)).

| Zdarzenie | Kiedy | Co robi aplikacja |
|---|---|---|
| `konto_usuniete` (Nexus, Nexus Mail; Sync przez własną kolejkę `POST /wewnetrzne/konta/<sub>/usun`) | użytkownik usunął konto; natychmiast, bez karencji | usuwa wszystkie dane konta, także wpisy własnego dziennika audytowego |
| `dane_ponad_plan_do_usuniecia` (Nexus, Sync, Mail) | 30 dni po utracie płatnego planu z powodu braku opłaty | usuwa dane ponad limity planu `free` z treści zdarzenia; konto, skrzynka i poczta zostają |

Wysyłka: `POST <adres wewnętrzny aplikacji><ścieżka>` z nagłówkiem `X-Nexus-Sekret` i treścią
`{"id", "zdarzenie", "sub", "czas", "plan_docelowy"?, "limity"?}`. Ścieżka to
`/api/internal/account-events` w Nexusie i `/internal/account-events` w Sync oraz Nexus Mail;
publiczny serwer Caddy tych tras nie wystawia. Każda aplikacja ma osobny sekret odbioru
(`DANACO_NEXUS_1_HOME_EVENTS_{NEXUS,SYNC,MAIL}_SEKRET_PLIK`), a `id` zdarzenia jest ten sam przy każdej próbie,
więc przetwarzanie musi być idempotentne.

| Odpowiedź aplikacji | Skutek |
|---|---|
| 200, 202, 204 (także 200 z `wykonano: false` dla konta właściciela instalacji) | zdarzenie dostarczone |
| 400, 404, 410, 422 | odmowa trwała: koniec ponawiania, wpis w kontroli (kod 1) |
| 409 (na przykład `legal-hold` skrzynki w Nexus Mail: reszta konta już usunięta, zostaje skrzynka) | wstrzymanie: ponowienie raz na dobę do zdjęcia blokady, bez zwiększania licznika prób i bez alarmu |
| 401, 403, inne kody, błąd połączenia | ponowienie po 1, 10 i 60 minutach, potem co godzinę |

Aplikacja obsługuje też powody odmowy `konto_nieznane` i `konto_nieaktywne` w pytaniu o dostęp
(rozdz. „Pytanie o dostęp i plan”), bo zdarzenie może dotrzeć później niż pierwsze pytanie.

---

## 7. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Pytanie o dostęp kluczem aplikacji i tokenem daje tę samą decyzję | `services/nexus-api/tests/test_access.py` |
| Obciążenie z tym samym kluczem nie zmienia salda | `services/nexus-api/tests/test_credits.py` |
| Zdarzenie idzie na właściwą ścieżkę z osobnym sekretem, `id` stałe | `services/nexus-api/tests/test_account_nexus_mail.py` |
| Odmowa trwała kończy ponawianie, `legal-hold` jest wstrzymaniem | `services/nexus-api/tests/test_account_nexus_mail.py` |

---

*Koniec dokumentu. Integracja aplikacji z Nexus Home — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
