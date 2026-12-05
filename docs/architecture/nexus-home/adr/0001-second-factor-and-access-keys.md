<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0001-second-factor-and-access-keys.md -->
<!-- Responsibility:   Documents 0001-second-factor-and-access-keys.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0001: Drugi składnik logowania i klucze dostępu w Nexus Home

| | |
|---|---|
| **Status** | przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela |
| **Data** | 11.10.2026 |
| **Dotyczy** | Nexus Home (konta, OIDC); aplikacje Nexus, Nexus One, Nexus Mail jako odbiorcy `acr` i `amr` |
| **Opis wdrożenia** | `dokumentacja/drugi-skladnik.md` |

## Kontekst

Nexus One (ADR-0051) i Nexus Mail (ADR-0031) usunęły u siebie uwierzytelnianie dwuskładnikowe i przekazały je
Nexus Home, który go nie miał. Licznik prób logowania żył w pamięci procesu, a usługa działa w kilku procesach.
Home ignorował `prompt=login`, `max_age` i `acr`, a token nie mówił, jak użytkownik się zalogował.

## Decyzje

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Aplikacja uwierzytelniająca (TOTP, RFC 6238) z dziesięcioma jednorazowymi kodami zapasowymi | standard przenośny między aplikacjami; kody zapasowe chronią przed utratą telefonu |
| 2 | Klucze dostępu (WebAuthn) jako logowanie bez hasła i jako drugi składnik po haśle | odporne na wyłudzenie hasła; klucz z weryfikacją użytkownika to dwa składniki |
| 3 | Brak zewnętrznych bibliotek dla TOTP i WebAuthn: stdlib, `cryptography` (już w zależnościach) i własny dekoder CBOR w zakresie WebAuthn | biblioteki `pyotp`, `webauthn` i `cbor2` nie są zainstalowane w środowisku Home; zakres użycia jest mały i zamknięty |
| 4 | Sekret TOTP szyfrowany AES-256-GCM kluczem z pliku konfiguracji etapu, powiązanym z identyfikatorem konta | wyciek bazy nie ujawnia sekretów; bez klucza funkcja jest wyłączona, nigdy nie zapisuje sekretu jawnie |
| 5 | Drugi składnik po haśle jest wymagany, gdy włączona jest aplikacja uwierzytelniająca; same klucze dostępu go nie wymagają | konto z kluczem bez aplikacji nie traci dostępu przy utracie klucza; kody zapasowe istnieją tylko z aplikacją |
| 6 | Sesja dostaje `amr` (RFC 8176), a `id_token` — `amr` i `acr` w wartościach profili REFEDS (`sfa`, `mfa`) | istniejące, znane wartości zamiast własnych |
| 7 | `acr_values` jest życzeniem klienta (OIDC Core §3.1.2.1): wymusza logowanie tylko dla konta mającego drugi składnik; konto bez niego dostaje token z faktycznym `acr` | zgodność ze specyfikacją; blokada konta bez drugiego składnika odcięłaby użytkownika od aplikacji, a klient i tak sprawdza `acr` |
| 8 | `prompt=login` i `max_age` kończą się ponownym logowaniem ze znacznikiem `wymus_od` podpisanym kluczem wystawcy | zapobiega pętli i podrobieniu znacznika przez użytkownika |
| 9 | Limity prób w bazie (wiersz na nieudaną próbę, własna transakcja), nie w Valkey | Home nie ma Valkey w konfiguracji ani w zależnościach; baza jest wspólna dla procesów |
| 10 | Captcha Cloudflare Turnstile przy rejestracji, wyłączona bez klucza witryny; brak sekretu albo awaria usługi odrzuca rejestrację | zasób zewnętrzny (konto Cloudflare) nie blokuje pracy; kontrola włączona nie ma luki przy awarii |
| 11 | Punkt wpięcia `zdarzenia_logowania.zapisz` deleguje do `dziennik_bezpieczenstwa.zapisz` (ADR-0004); zdarzenie bez rozpoznanego konta trafia tylko do dziennika aplikacji | jeden dziennik konta; model dziennika wymaga konta |
| 12 | Logowanie kontem zewnętrznym (ADR-0005) nie omija drugiego składnika: konto z TOTP po SSO dostaje wyzwanie ze znacznikiem `sso`, a sesja ma `amr` `fed otp mfa` albo `fed hwk user mfa` | rozstrzygnięcie koordynatora nr 10; sesja SSO bez drugiego składnika ma `amr` `fed` |

## Konsekwencje

- Wymagane utworzenie klucza szyfrującego na każdym etapie (`nexus-home-cli mfa-klucz utworz`).
- Serwer Caddy musi dopuszczać `challenges.cloudflare.com` w Content-Security-Policy, gdy captcha jest włączona.
- Nexus Mail i Nexus One mogą żądać `acr_values=https://refeds.org/profile/mfa` i muszą sprawdzić `acr` w tokenie.
- Atestacja producenta kluczy nie jest sprawdzana; rejestracja przyjmuje dowolny klucz ES256 albo RS256 z UV.
- Utrata klucza szyfrującego unieważnia sekrety wszystkich kont; klienci włączają aplikację od nowa.

## Odrzucone warianty

| Wariant | Powód odrzucenia |
|---|---|
| biblioteka `webauthn` z PyPI | nie jest zainstalowana w środowisku; dodanie wymaga zmiany blokady zależności i wydania |
| liczniki prób w Valkey | brak Valkey w konfiguracji Home |
| `acr_values` jako warunek twardy | odcina konta bez drugiego składnika od aplikacji, które o niego poproszą |
| kod QR po stronie serwera | wymaga nowej zależności; panel pokazuje sekret i odsyłacz `otpauth://` |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
