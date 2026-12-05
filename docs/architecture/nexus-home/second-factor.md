<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/second-factor.md -->
<!-- Responsibility:   Documents second-factor.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Drugi składnik logowania i klucze dostępu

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
| **Tytuł** | Drugi składnik logowania i klucze dostępu |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, administrator Nexus Home |
| **Przeznaczenie** | Opisuje aplikację uwierzytelniającą, kody zapasowe, klucze dostępu, limity prób i captcha, żeby zmieniać je bez naruszania bezpieczeństwa logowania. |
| **Zakres** | tabele drugiego składnika, TOTP i kody zapasowe, WebAuthn, przebieg logowania, trasy, parametry OIDC, trwałe limity prób, Cloudflare Turnstile, konfiguracja, administracja |
| **Poza zakresem** | pozostałe trasy konta ([Konta i sesje](accounts-and-sessions.md)), logowanie kontem zewnętrznym ([ADR-0005](../../adr/nexus-home/0005-login-account-external.md)) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [Konta i sesje](accounts-and-sessions.md) · [OIDC](oidc.md) · [Runbook](runbook.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_accounts/two_factor/`, `services/nexus-api/nexus_accounts/api/two_factor.py`, `services/nexus-api/nexus_accounts/attempt_limits.py`, `services/nexus-api/nexus_accounts/captcha.py`, `services/nexus-api/nexus_accounts/login_events.py`, `services/nexus-api/nexus_accounts/oidc/reauthentication.py`, `services/nexus-api/nexus_home/models/login_two_step.py`, `strona/komponenty/{logowanie-drugi-skladnik,logowanie-kluczem,panel-drugi-skladnik,panel-klucze-dostepu,captcha-turnstile}`, [ADR-0001](../../adr/nexus-home/0001-second-factor-and-access-keys.md) |
| **Zasada nadrzędna** | Drugi składnik nigdy nie zostaje obniżony przez ponowienie, równoległe żądanie ani logowanie kontem zewnętrznym. |

## Spis treści

1. [Model](#1-model)
2. [Aplikacja uwierzytelniająca i kody zapasowe](#2-aplikacja-uwierzytelniająca-i-kody-zapasowe)
3. [Klucze dostępu](#3-klucze-dostępu)
4. [Przebieg logowania](#4-przebieg-logowania)
5. [Wykaz tras](#5-wykaz-tras)
6. [Parametry OIDC: prompt, max_age, acr, amr](#6-parametry-oidc-prompt-max_age-acr-amr)
7. [Trwałe limity prób](#7-trwałe-limity-prób)
8. [Captcha Cloudflare Turnstile](#8-captcha-cloudflare-turnstile)
9. [Konfiguracja](#9-konfiguracja)
10. [Administracja](#10-administracja)
11. [Granice znane z kodu](#11-granice-znane-z-kodu)
12. [Kryteria odbioru](#12-kryteria-odbioru)

---

## 1. Model

| Tabela | Zawartość |
|---|---|
| `portal_totp` | sekret aplikacji zaszyfrowany AES-256-GCM (klucz z pliku, kontekst: identyfikator konta), chwila potwierdzenia, ostatni zużyty krok czasu |
| `portal_kody_zapasowe` | skróty SHA-256 dziesięciu kodów konta i chwila użycia |
| `portal_klucze_dostepu` | identyfikator poświadczenia (unikalny), klucz publiczny COSE, licznik podpisów, nazwa, flaga synchronizacji |
| `portal_wyzwania_logowania` | skrót tokenu wyzwania, rodzaj (`drugi-skladnik`, `klucz-logowanie`, `klucz-rejestracja`), wyzwanie WebAuthn, adres powrotu, pozostałe próby, ważność |
| `portal_proby_logowania` | jedna nieudana próba na wiersz: nazwa licznika, skrót klucza (adres IP albo login), czas |

Schemat PostgreSQL prowadzą migracje Alembic (`services/nexus-api/nexus_home/migrations/versions/`, rewizja `0001`
obejmuje te tabele); w SQLite testów tabele zakłada `Database.create_schema()`. Kolumna `amr`
(`VARCHAR(60)`, domyślnie `pwd`) leży w tabelach `portal_sessions`, `oidc_kody` i `oidc_rodziny`.

---

## 2. Aplikacja uwierzytelniająca i kody zapasowe

- TOTP według RFC 6238 (HMAC-SHA1, 6 cyfr, krok 30 s, okno ±1 krok), bez zewnętrznej biblioteki
  (`two_factor/totp.py`).
- Włączenie: `POST /mfa/totp/start` (hasło) zwraca sekret i adres `otpauth://`; ochrona zaczyna działać
  po `POST /mfa/totp/potwierdz` z poprawnym kodem. Potwierdzenie zwraca dziesięć kodów zapasowych —
  tylko ten jeden raz.
- Kod z aplikacji działa raz: warunkowy `UPDATE … WHERE ostatni_krok < krok` zużywa krok, więc
  równoległe żądania z tym samym kodem nie przejdą oba.
- Kod zapasowy ma postać `abcde-fghij` i działa raz (warunkowy `UPDATE … WHERE uzyty_at IS NULL`);
  ponowne wygenerowanie unieważnia wszystkie poprzednie.
- Wyłączenie aplikacji i ponowne wygenerowanie kodów wymagają hasła i ważnego kodu. Każda zmiana
  zostawia wiadomość `zabezpieczenia-zmienione` na adres konta.

---

## 3. Klucze dostępu

- WebAuthn bez zewnętrznej biblioteki: dekoder CBOR (`two_factor/cbor.py`) i weryfikacja na
  `cryptography` (`two_factor/webauthn.py`). Algorytmy ES256 i RS256, atestacja `none`.
- Wymagana weryfikacja użytkownika (flaga UV): klucz bez PIN-u, odcisku palca albo twarzy zostaje
  odrzucony, bo dopiero z UV jest drugim składnikiem. Poświadczenie jest wykrywalne
  (`residentKey: required`).
- Identyfikator strony to domena z `DANACO_NEXUS_1_HOME_PUBLIC_URL` (albo `DANACO_NEXUS_1_HOME_WEBAUTHN_RP_ID`); adres IP
  nie jest dozwolony, więc etap lokalny pod `127.0.0.1` nie oferuje kluczy dostępu.
- Licznik podpisów musi rosnąć; cofnięcie licznika (klucz skopiowany) odrzuca logowanie. Zero po obu
  stronach (klucze synchronizowane) jest dozwolone.
- Najwyżej dziesięć kluczy na konto. Dodanie i usunięcie wymagają hasła.

---

## 4. Przebieg logowania

| Krok | Warunek | Wynik |
|---|---|---|
| `POST /logowanie` | hasło poprawne, aplikacja uwierzytelniająca wyłączona | sesja z `amr = pwd` |
| `POST /logowanie` | hasło poprawne, aplikacja włączona | `{"mfa": true, "wyzwanie": …, "metody": […]}` bez sesji |
| `POST /logowanie/mfa` | kod z aplikacji albo zapasowy | sesja z `amr = pwd otp mfa` |
| `POST /logowanie/mfa/klucz/opcje` i `POST /logowanie/klucz` | klucz dostępu po haśle | sesja z `amr = pwd hwk user mfa` (`swk` dla klucza synchronizowanego) |
| `POST /logowanie/klucz/opcje` i `POST /logowanie/klucz` | klucz dostępu bez hasła | sesja z `amr = hwk user mfa` |

Wyzwanie drugiego składnika żyje `DANACO_NEXUS_1_HOME_MFA_CHALLENGE_MINUTES` (5) i ma pięć prób; po wyczerpaniu
przepada, a nowe daje tylko ponowne hasło. Błędne kody liczą się dodatkowo na konto (rozdz. „Trwałe limity prób”), więc
kolejne wyzwania nie dają nowych prób. Logowanie samym kluczem nie wymaga aplikacji uwierzytelniającej:
klucz z UV to dwa składniki.

---

## 5. Wykaz tras

Wszystkie trasy leżą pod `/api/account`. „Sesja” oznacza ważne ciasteczko, „CSRF” — nagłówek
`X-Nexus-Request`.

| Metoda i trasa | Ochrona | Działanie |
|---|---|---|
| `GET /mfa` | sesja | stan: `totp_wlaczone`, `kodow_zapasowych`, `kluczy_dostepu`, `totp_dostepne`, `klucze_dostepne` |
| `POST /mfa/totp/start` | sesja + CSRF + hasło | nowy sekret i adres `otpauth://` |
| `POST /mfa/totp/potwierdz` | sesja + CSRF | włączenie pierwszym kodem; zwraca kody zapasowe |
| `POST /mfa/wylacz` | sesja + CSRF + hasło + kod | wyłączenie |
| `POST /mfa/kody-zapasowe` | sesja + CSRF + hasło + kod | nowe kody, poprzednie unieważnione |
| `GET /klucze-dostepu` | sesja | lista kluczy (bez kluczy publicznych) |
| `POST /klucze-dostepu/opcje`, `POST /klucze-dostepu` | sesja + CSRF + hasło | rejestracja klucza w dwóch krokach |
| `DELETE /klucze-dostepu/{id}` | sesja + CSRF + hasło | usunięcie klucza |
| `POST /logowanie/mfa` | CSRF, limity | kod drugiego składnika po haśle |
| `POST /logowanie/mfa/klucz/opcje` | CSRF | opcje WebAuthn dla klucza po haśle |
| `POST /logowanie/klucz/opcje`, `POST /logowanie/klucz` | CSRF, limity | logowanie kluczem |

`GET /stan` zwraca dodatkowo `captcha_klucz` (klucz witryny Turnstile albo pusty tekst) i
`klucze_dostepu`.

---

## 6. Parametry OIDC: prompt, max_age, acr, amr

| Parametr | Zachowanie |
|---|---|
| `prompt=login` | przekierowanie na `/zaloguj` z adresem powrotu do `/oauth/authorize` bez `prompt=login` i ze znacznikiem `wymus_od` |
| `prompt=none` | brak sesji albo wymagane nowe logowanie daje `login_required`; łączenie z inną wartością daje `invalid_request` |
| `max_age` | sesja starsza niż `max_age` sekund wymusza nowe logowanie jak `prompt=login`; wartość niecałkowita daje `invalid_request` |
| `acr_values` | poziom `https://refeds.org/profile/mfa` wymusza ponowne logowanie, gdy konto ma drugi składnik, a sesja go nie ma; konto bez drugiego składnika dostaje token z faktycznym `acr` |

Znacznik `wymus_od` (`oidc/reauthentication.py`) to chwila żądania podpisana kluczem wystawcy (HMAC);
sesja założona od tej chwili spełnia wymóg, co kończy pętlę authorize prowadzi do logowanie prowadzi do authorize. Znacznik
jest ważny 30 minut, a podrobiony jest ignorowany. Strona `/zaloguj` nie przekierowuje zalogowanego
użytkownika, gdy adres powrotu zawiera `wymus_od`.

`id_token` niesie `amr` (lista z RFC 8176: `pwd`, `otp`, `hwk`, `swk`, `user`, `mfa`) oraz `acr`:
`https://refeds.org/profile/mfa`, gdy `amr` zawiera `mfa`, w przeciwnym razie
`https://refeds.org/profile/sfa`. Kod autoryzacji i rodzina refresh tokenów przenoszą `amr` z sesji,
więc odświeżenie zachowuje te wartości. Odkrywanie podaje `acr_values_supported` i
`prompt_values_supported`.

---

## 7. Trwałe limity prób

`limity_prob.TrwalyLimit` zastępuje liczniki w pamięci procesu: nieudana próba to wiersz w
`portal_proby_logowania`, a blokada to liczba wierszy w oknie 15 minut. Licznik jest wspólny dla
procesów uvicorn i przeżywa restart. Zapis idzie własną transakcją (odmowa żądania go nie cofa), a
klucze (adres IP, login) leżą w bazie jako skrót SHA-256.

| Licznik | Klucz | Próg |
|---|---|---|
| `logowanie`, `rejestracja`, `haslo`, `usuniecie`, `zmiana-adresu`, `odzyskiwanie-token`, `potwierdzenie-token` | adres IP (IPv6 do /64) | `DANACO_NEXUS_1_HOME_LOGIN_ATTEMPTS_PER_15_MIN` (8) |
| `logowanie-konto` | login | `DANACO_NEXUS_1_HOME_LOGIN_ATTEMPTS_PER_ACCOUNT_15_MIN` (10) |
| `odzyskiwanie`, `odzyskiwanie-konto` | adres IP; login | 8; 3 odsyłacze na adres |
| `logowanie-mfa`, `logowanie-mfa-konto` | adres IP; identyfikator konta | 8; 10 |
| `zabezpieczenia-haslo`, `zabezpieczenia-kod` | identyfikator konta | 8; 10 |
| `oidc-wymiana` | adres IP | 30 |
| `dostepnosc-adresu` | adres IP | 60 zapytań o dostępność adresu |

Limit nie liczy się atomowo (odczyt, potem zapis), więc przy równoległych żądaniach może zostać
przekroczony o kilka prób. Wiersze starsze niż okno kasuje kolejna nieudana próba.

---

## 8. Captcha Cloudflare Turnstile

Kontrola jest wyłączona, dopóki `DANACO_NEXUS_1_HOME_TURNSTILE_KEY_SITES` jest pusty. Po ustawieniu klucza
witryny `POST /rejestracja` wymaga odpowiedzi widżetu w polu `captcha` (albo `captchaToken`) i sprawdza
ją w `https://challenges.cloudflare.com/turnstile/v0/siteverify` z sekretem z
`DANACO_NEXUS_1_HOME_TURNSTILE_SECRET_FILE`; do Cloudflare trafiają odpowiedź widżetu i adres IP. Brak sekretu
albo awaria usługi odrzuca rejestrację, a nie przepuszcza jej. Strona dostaje klucz z `GET /stan` i
ładuje widżet (`components/captcha-turnstile`). Serwer Caddy musi dopuszczać `challenges.cloudflare.com` w
nagłówku Content-Security-Policy. Skrzynki w Nexus Mail powstają wyłącznie przy rejestracji w Home, więc
osobnej captcha po stronie Mail nie ma.

---

## 9. Konfiguracja

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `DANACO_NEXUS_1_HOME_MFA_KEY_FILE` | `<konfiguracja etapu>/sekrety/mfa-klucz` | klucz szyfrujący sekrety aplikacji (32 bajty, base64url, prawa 0600) |
| `DANACO_NEXUS_1_HOME_MFA_CHALLENGE_MINUTES` | 5 | ważność wyzwania drugiego składnika i klucza dostępu |
| `DANACO_NEXUS_1_HOME_WEBAUTHN_RP_ID` | domena z `PUBLIC_URL` | identyfikator strony WebAuthn |
| `DANACO_NEXUS_1_HOME_WEBAUTHN_ORIGINS` | `PUBLIC_URL` | JSON z dozwolonymi początkami adresów |
| `DANACO_NEXUS_1_HOME_TURNSTILE_KEY_SITES` | pusty | klucz witryny; pusty wyłącza captcha |
| `DANACO_NEXUS_1_HOME_TURNSTILE_SECRET_FILE` | `<konfiguracja etapu>/sekrety/turnstile-sekret` | sekret Turnstile |

Klucz szyfrujący zakłada `nexus-home-cli mfa-klucz utworz`; polecenie nie nadpisuje istniejącego pliku,
bo nowy klucz unieważniłby sekrety wszystkich kont. `nexus-home-cli mfa-klucz pokaz` sprawdza
poprawność pliku bez wypisywania treści. Bez klucza `GET /mfa` zgłasza `totp_dostepne: false`, a
włączenie aplikacji odpowiada 503.

---

## 10. Administracja

`nexus-home-cli konto mfa-wylacz ADRES` zdejmuje użytkownikowi aplikację uwierzytelniającą, kody
zapasowe i klucze dostępu, kończy jego sesje i logowania aplikacji (powód `drugi_skladnik`) i zapisuje
wpis w `administracja_czynnosci`. `konto pokaz` podaje stan drugiego składnika. Eksport danych
(`GET /api/account/export`) zawiera sekcję `drugi_skladnik` bez sekretów i kodów.

---

## 11. Granice znane z kodu

| Granica | Skutek |
|---|---|
| Dziennik bezpieczeństwa | zdarzenia przechodzą przez `zdarzenia_logowania.zapisz` do dziennika konta ([ADR-0004](../../adr/nexus-home/0004-sessions-browser-and-log-security.md)); zdarzenie bez rozpoznanego konta trafia tylko do dziennika aplikacji |
| Logowanie kontem zewnętrznym | konto z włączoną aplikacją dostaje po powrocie to samo wyzwanie co po haśle (`/zaloguj#mfa=…`), a `amr` sesji zaczyna się od `fed` ([ADR-0005](../../adr/nexus-home/0005-login-account-external.md)) |
| Brak kodu QR | panel pokazuje sekret do wpisania i odsyłacz `otpauth://` |
| Atestacja producenta kluczy | nie jest sprawdzana, nie ma listy dopuszczonych modeli kluczy |
| Konto z samymi kluczami dostępu | loguje się hasłem jednoskładnikowo; drugi składnik po haśle wymusza dopiero włączona aplikacja |
| Klucz szyfrujący sekrety | nie ma rotacji; wymiana wymaga ponownego włączenia aplikacji przez użytkowników |

---

## 12. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Kod z aplikacji i kod zapasowy działają raz | `services/nexus-api/tests/test_two_step.py` |
| Klucz bez weryfikacji użytkownika i cofnięty licznik są odrzucane | `services/nexus-api/tests/test_two_step.py` |
| Limity prób przeżywają restart i są wspólne dla procesów | `services/nexus-api/tests/test_two_step.py` |
| Rejestracja bez poprawnej odpowiedzi widżetu jest odrzucana | `services/nexus-api/tests/test_two_step.py` |

---

*Koniec dokumentu. Drugi składnik logowania i klucze dostępu — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
