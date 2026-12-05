<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Zgodność prawna i ochrona danych

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0, stan po przeniesieniu kont i dokumentów prawnych do Nexus Home |
| **Status** | Deweloperski |
| **Data** | 2026-10-11 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Zgodność prawna produktu — dokumentacja wewnętrzna Nexusa |
| **Klasa dokumentu** | Opis stanu wykonania |
| **Odbiorcy** | właściciel produktu · radca prawny · deweloper · weryfikator |
| **Przeznaczenie** | Wskazuje, skąd pochodzą twierdzenia o przetwarzaniu danych w Nexusie i które z nich leżą w Nexus Home. |
| **Zakres** | Rejestr czynności przetwarzania, mapa danych w kodzie Nexusa, umowy powierzenia, dostępność |
| **Poza zakresem** | Treść regulaminu, polityki prywatności i informacji o plikach cookie, konta, zgody, grupy, płatności — należą do Nexus Home |
| **Źródła normatywne** | `services/nexus-api/nexus/models/**` · `services/nexus-api/nexus/api/auth.py` · `services/nexus-api/nexus/home/**` · `services/nexus-api/nexus/payments/**` |
| **Zasada nadrzędna** | Dokument opisuje stan faktyczny produktu. Każda wymieniona kategoria danych ma odpowiednik w kodzie; kategoria bez pokrycia w kodzie jest usterką dokumentu, nie kodu. |

**Stan po przeniesieniu (11.10.2026).** Dokumenty prawne (regulamin, polityka prywatności, informacja o plikach
cookie), konta, rejestr zgód, grupy i płatności prowadzi Nexus Home; w Nexusie nie ma już stron
`/portal/regulamin`, `/portal/prywatnosc` i `/portal/cookies`, pliku `tresc-prawna.ts`, tabel `grupy*` i
`portal_zgody` ani pokazu bez konta (ciasteczko `nexus_demo`, `/api/demo`). Dokumenty tego pakietu opisują kod
Nexusa i służą Home jako źródło prawdy o tym, co Nexus przetwarza.

## Spis treści

1. [Co jest w pakiecie](#1-co-jest-w-pakiecie)
2. [Skąd pochodzą twierdzenia](#2-skąd-pochodzą-twierdzenia)
3. [Dokumenty prawne](#3-dokumenty-prawne)
4. [Utrzymanie: kiedy dokument trzeba zmienić](#4-utrzymanie-kiedy-dokument-trzeba-zmienić)
5. [Sprawy otwarte](#5-sprawy-otwarte)

Opis katalogu: [Cel](#cel) · [Kto korzysta](#kto-korzysta) · [Wykaz](#wykaz) · [Sprzątanie](#sprzątanie)

---

## Cel

Zgodność prawna i ochrona danych po stronie Nexusa: rejestr czynności przetwarzania, mapa danych w kodzie, umowy powierzenia, dostępność i izolacja kont. Teksty prawne (regulamin, polityka prywatności, cookies) prowadzi Nexus Home.

## Kto korzysta

Właściciel produktu, radca prawny, zespół Nexusa i zespół Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `registry-activities.md` | rejestr czynności przetwarzania | zespół (git) | tak |
| `data-in-code.md` | mapa danych w kodzie | zespół (git) | tak |
| `DPA.md` | umowy powierzenia i instrumenty przekazania poza EOG | zespół (git) | tak |
| `LOKALIZACJA-SERWERA.md` | lokalizacja serwera (dowód) | zespół (git) | tak |
| `accessibility.md` | dostępność usługi dla osób z niepełnosprawnościami (projekt do akceptacji) | zespół (git) | tak |
| `isolation-accounts.md` | rozdzielenie danych kont | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

---

## 1. Co jest w pakiecie

| Dokument | Rola |
|---|---|
| [registry-activities.md](registry-activities.md) | rejestr czynności przetwarzania |
| [data-in-code.md](data-in-code.md) | mapa danych w kodzie |
| [DPA.md](dpa.md) | umowy powierzenia i instrumenty przekazania poza EOG |
| LOKALIZACJA-SERWERA.md | lokalizacja serwera (dowód) |
| [accessibility.md](accessibility.md) | dostępność usługi dla osób z niepełnosprawnościami (projekt do akceptacji) |
| [isolation-accounts.md](isolation-accounts.md) | rozdzielenie danych kont |

## 2. Skąd pochodzą twierdzenia

Każde twierdzenie ma źródło w kodzie — pełne zestawienie podaje [mapa danych w kodzie](data-in-code.md).
Najważniejsze zależności po stronie Nexusa:

| Twierdzenie | Źródło |
|---|---|
| Ciasteczka Nexusa: sesji (`nexus_session`) i początku logowania w Home (`nexus_logowanie_home`, 10 minut, ścieżka `/api/auth/home`) | `services/nexus-api/nexus/api/auth.py` (`COOKIE_NAME`, `CIASTECZKO_LOGOWANIA`, `SCIEZKA_LOGOWANIA`), `services/nexus-api/nexus/home/login.py` (`CZAS_LOGOWANIA`) |
| Flagi `HttpOnly`, `SameSite=Lax`; `Secure` z ustawienia | wywołania `set_cookie` w `api/auth.py`; `settings.cookie_secure` w `services/nexus-api/nexus/config.py` |
| Zasięg `nexus_session` obejmuje poddomeny | `domain=settings.cookie_domain or None` — `services/nexus-api/nexus/api/auth.py` (`_ciasteczko_sesji`), `DANACO_NEXUS_1_COOKIE_DOMAIN` |
| Sesja aplikacji: 30 dni | `services/nexus-api/nexus/config.py` (`session_days`) |
| Nexus nie przechowuje haseł kont; loguje przez OIDC | `services/nexus-api/nexus/home/login.py` |
| Hasło podłączonej skrzynki i hasło do chmury przechowywane czytelnie, bo serwer loguje się nimi w imieniu użytkownika | `services/nexus-api/nexus/mail.py` (`config_path`, `save_accounts`), `settings.chmura_token_file` |
| Każde konto ma własną przestrzeń; limit pliku i przestrzeni | `owner_id` w `services/nexus-api/nexus/db.py` i `models/research.py`, `auth.wlasciciel`, `services/nexus-api/nexus/api/files.py` |
| Kredyty konta i księga ich zmian w Home; naliczenia z Nexusa | `services/nexus-api/nexus/home/settlement.py` (`ObciazenieHome`), `services/nexus-api/nexus/payments/credits.py`, `GET /api/payments/credits` |
| Usunięcie konta w Home jest nieodwracalne, a Nexus kasuje natychmiast po zdarzeniu Home dane konta, także jego wpisy dziennika audytowego; dobowe uzgodnienie zostaje zabezpieczeniem | `services/nexus-api/nexus/api/modules/accounts_internal.py`, `services/nexus-api/nexus/deletion_accounts.py` (`usun_dane_konta`, `uzgodnij_konta_z_home`) |
| Po 30 dniach braku opłaty Nexus usuwa dane funkcji płatnych ponad plan bezpłatny (rozmowy asystenta, zadania, baza wiedzy, pliki ponad przydział); konto zostaje | `services/nexus-api/nexus/api/modules/accounts_internal.py`, `services/nexus-api/nexus/deletion_accounts.py` (`usun_dane_ponad_plan`) |
| Klucze pamięci lokalnej i wpis pamięci sesji `dn-ladowanie` | `apps/nexus-web/src/theme.ts`, `apps/nexus-web/src/voice/voice-mode.tsx`, `apps/nexus-web/src/modules/research/index.tsx`, `apps/nexus-web/public/loading/loading.js` |
| Zasobnik `nexus-share` z plikami przekazanymi przez „Udostępnij” | `apps/nexus-web/public/share-target.js`, `apps/nexus-web/src/share.ts` |
| Brak analityki i ciasteczek podmiotów trzecich | brak skryptów zewnętrznych w `apps/nexus-web/index.html` |
| Co trafia do silnika (Claude) | `services/nexus-api/nexus/agent/runner.py`, `services/nexus-api/nexus/agent/prompt.py`, `services/nexus-api/nexus/config.py` |
| Wyszukiwanie i odczyt stron po stronie Anthropic | `services/nexus-api/nexus/agent/runner.py` (`WEB_TOOLS`) |
| Rozmowa głosowa przez Google Cloud | `services/nexus-api/nexus/voice.py`, `services/nexus-api/nexus/voice_google.py`, `settings.voice_google_key_file` |
| Serwer poczty jako odbiorca: wiadomości portalu (formularz kontaktu, wycofanie stron) i wysyłka zlecona agentowi | `services/nexus-api/nexus/portal/mail_portal.py` (`NadawcaSmtp`), `services/nexus-api/nexus/mail.py` |
| Poczta, kalendarz i chmura osobista jako kategorie danych | `services/nexus-api/nexus/mail.py`, `services/nexus-api/nexus/calendar.py`, `services/nexus-api/nexus/cloud_service.py` |
| Strony użytkownika pod `/s/<adres>` mogą wczytywać skrypty zewnętrzne | `services/nexus-api/nexus/api/modules/pages.py` (`SITE_CSP`) |
| Plany, cennik, Stripe, faktury | Nexus Home; w Nexusie [płatności](../payments/README.md) |
| Działania poza Nexusem dopiero po zatwierdzeniu | `services/nexus-api/nexus/models/office.py` (`PendingAction`), `desktop/src/agent/powershell-policy.js` |

## 3. Dokumenty prawne

Regulamin, politykę prywatności i informację o plikach cookie publikuje Nexus Home. Zmiana w kodzie Nexusa,
która dotyka ich treści, wymaga zmiany tam; Nexus nie ma własnej kopii tych tekstów.

## 4. Utrzymanie: kiedy dokument trzeba zmienić

| Zmiana w kodzie | Co poprawić |
|---|---|
| Nowa tabela w `services/nexus-api/nexus/models/**` albo nowa kolumna z danymi osobowymi | rejestr czynności, mapa danych; polityka w Nexus Home |
| Nowe ciasteczko albo zmiana czasu życia sesji | mapa danych; informacja o cookie w Nexus Home |
| Nowy klucz w `localStorage`, `sessionStorage` albo nowy zasobnik `Cache Storage` | mapa danych; informacja o cookie w Nexus Home |
| Zmiana cennika kredytów | [KREDYTY.md](../payments/credits.md), rejestr; regulamin i polityka w Nexus Home |
| Nowa tabela z `owner_id` albo zmiana zakresu rozdzielenia kont | [isolation-accounts.md](isolation-accounts.md), rejestr |
| Nowy dostawca zewnętrzny (analityka, wysyłka, magazyn) | rejestr czynności, [DPA.md](dpa.md); polityka w Nexus Home |
| Zmiana zakresu danych przekazywanych do Claude | rejestr czynności; polityka w Nexus Home |
| Dodanie albo usunięcie klucza Google Cloud dla mowy (`voice_google_key_file`) | rejestr czynności, mapa danych |
| Zmiana `DANACO_NEXUS_1_CLOUD_URL` na adres poza serwerem Danaco | rejestr czynności, mapa danych |

## 5. Sprawy otwarte

Dokumenty prawne (regulamin, polityka prywatności, informacja o plikach cookie) przebudowuje i publikuje Nexus Home
; Nexus nie prowadzi własnych projektów tych tekstów. Po stronie Nexusa zostają sprawy,
które wymagają decyzji właściciela i opinii radcy prawnego, zanim Home je opisze:

| Sprawa | Dlaczego |
|---|---|
| Brzmienie zgody na wizerunek w polityce Home | podstawa rozstrzygnięta: wyraźna zgoda przy pierwszym użyciu, art. 9 ust. 2 lit. a RODO, z rejestrem zgód i wycofaniem w Ustawieniach (rejestr czynności, „Wizerunek”); do rozstrzygnięcia zostaje tylko opis w polityce Home i opinia radcy o treści okna zgody (`wizerunek.py`) |
| Umowy powierzenia przetwarzania | art. 28 RODO: standardowe umowy Google, Stripe i OVH, które użytkownik przyjmuje polem wyboru przy zakładaniu konta w Nexus Home (decyzja właściciela z 12.10.2026); pole i zapis akceptacji prowadzi Home, do wdrożenia; umowa silnika (Anthropic) — silnik bez zmian, rodzaj umowy do oceny radcy; model i stan opisuje [DPA.md](dpa.md) |
| Inspektor ochrony danych | nie wyznaczono; stan bez zmiany (rozstrzygnięcie właściciela z 12.10.2026); polityka Home nie twierdzi ani że jest, ani że go nie ma |
| Rodzaj konta Anthropic, na które zalogowany jest Claude Code CLI | od tego zależy, czy przekazane treści mogą posłużyć do rozwoju modeli |
| Rozmowa głosowa przez Google Cloud | dziś rozstrzyga o tym obecność klucza Google serwera, a nie osobne ustawienie produktu (rejestr czynności, „rozmowa głosowa”) |
| Przegląd prawniczy całości | przytoczone przepisy i terminy wymagają potwierdzenia przez radcę prawnego przed publikacją |

---

*Koniec dokumentu. Zgodność prawna produktu — wersja 1.0, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
