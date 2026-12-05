<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0021-sync-end-to-end-passphrase.md -->
<!-- Responsibility:   Documents 0021-sync-end-to-end-passphrase.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Szyfrowanie end-to-end w Sync: hasło synchronizacji dla danych wrażliwych

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Szyfrowanie end-to-end w Sync: hasło synchronizacji dla danych wrażliwych |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Ustala, że dane wrażliwe synchronizują się wyłącznie jako szyfrogram wyprowadzony z hasła synchronizacji, którego serwer nie zna. |
| **Zakres** | porównanie trybów szyfrowania Nigori, zasady przyjmowania typów wrażliwych, obsługa odrzuceń, krok w przeglądarce |
| **Poza zakresem** | protokół Sync — [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md); odzyskiwanie hasła przez zaufane urządzenia — kierunek rozwoju opisany w rozdziale „Konsekwencje” |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md) · [Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/sync/sync.service.ts` · `sync/apps/api/test/integration/sync.test.ts` · `sync/docs/sync.md` |
| **Zasada nadrzędna** | Serwer wydaje klucze keystore wymagane przez protokół, ale nie używa ich do odczytu danych wrażliwych. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Decyzja o serwerze Sync ([Serwer protokołu Chromium Sync](0005-sync-protocol-server.md)) zakłada, że hasła i dane wrażliwe
szyfruje klucz nieznany serwerowi. W protokole Chromium Sync nowy profil inicjalizuje Nigori w trybie
`KEYSTORE_PASSPHRASE`: klucz szyfrujący jest pochodną kluczy keystore wydawanych przez serwer
(`GetUpdatesResponse.encryption_keys`). Serwer znający klucze keystore może odszyfrować dane, więc to nie jest szyfrowanie
end-to-end. Klient nie zainicjalizuje Nigori bez kluczy keystore, dlatego serwer musi je wydawać.

---

## 2. Rozważane warianty

| Kryterium | A. Keystore (domyślny Chromium) | B. Hasło synchronizacji (`CUSTOM_PASSPHRASE`) wymagane dla danych wrażliwych | C. Trusted vault (`TRUSTED_VAULT_PASSPHRASE`) |
|---|---|---|---|
| Serwer może odszyfrować hasła | tak | nie (scrypt po stronie klienta, `nigori.cc`) | nie |
| Zmiany w przeglądarce | brak | krok ustawienia hasła przy włączaniu Sync (istniejący interfejs Chromium) | serwer „security domain” i klient `components/trusted_vault` |
| Zmiany w serwerze | brak | wymuszenie szyfrowania typów wrażliwych | nowa usługa i protokół |
| Utrata hasła | brak ryzyka | dane wrażliwe nie do odzyskania (reset Sync) | odzyskiwanie przez zaufane urządzenia |
| Zgodność z wymaganiem end-to-end | nie | tak | tak |

---

## 3. Decyzja

Wybrano wariant „Hasło synchronizacji (`CUSTOM_PASSPHRASE`) wymagane dla danych wrażliwych”.

1. Serwer wydaje klucze keystore (wymóg protokołu), przechowuje je zaszyfrowane kluczem KEK
   ([Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md)) i nie używa ich do odczytu danych.
2. Typy wrażliwe (`PASSWORDS`, `WIFI_CONFIGURATIONS`, `AUTOFILL_WALLET_*`, `CONTACT_INFO`, `PASSWORD_SHARING_INVITATION`)
   serwer przyjmuje wyłącznie wtedy, gdy Nigori konta ma `passphrase_type = CUSTOM_PASSPHRASE`, a `EntitySpecifics`
   zawiera tylko pole `encrypted`. W przeciwnym razie odpowiedź elementu to `TRANSIENT_ERROR` z komunikatem
   `sync_passphrase_required`: klient zachowuje zmianę lokalnie i ponawia ją po ustawieniu hasła, więc nic nie ginie.
3. Serwer odrzuca (`INVALID_MESSAGE`) zmianę Nigori z `CUSTOM_PASSPHRASE` z powrotem na keystore; obniżenie ochrony
   wymaga jawnego wyczyszczenia danych Sync (`CLEAR_SERVER_DATA`).
4. Przeglądarka przy włączaniu Sync kontem Nexus pokazuje krok ustawienia hasła synchronizacji
   (`SyncUserSettings::SetEncryptionPassphrase`) z informacją o braku możliwości odzyskania.
5. Wariant „Trusted vault (`TRUSTED_VAULT_PASSPHRASE`)” pozostaje kierunkiem rozwoju odzyskiwania hasła; wymaga osobnej decyzji, gdy powstanie usługa vault.

---

## 4. Konsekwencje

- Hasła i dane wrażliwe są szyfrowane kluczem wyprowadzonym po stronie klienta; wyciek bazy ani administrator serwera
  nie ujawniają ich treści, co sprawdza test integracyjny Sync.
- Pozostałe typy (zakładki, historia, ustawienia) synchronizują się bez hasła, a po jego ustawieniu Chromium szyfruje także je
  (`encrypt_everything`).
- Użytkownik musi zapamiętać dodatkowe hasło; jego utrata oznacza utratę zsynchronizowanych haseł, a kopie lokalne na
  urządzeniach pozostają.

---

*Koniec dokumentu. Szyfrowanie end-to-end w Sync: hasło synchronizacji dla danych wrażliwych — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
