---
status: accepted
date: 2026-09-30
decision-makers: Nexus One Engineering
refines: ADR-0005
---

# ADR-0021. Szyfrowanie end-to-end w Nexus Sync: obowiązkowe hasło synchronizacji dla danych wrażliwych

## Kontekst i problem

ADR-0005 zakłada, że hasła i dane wrażliwe są szyfrowane kluczem, którego serwer nie zna. W protokole
Chromium Sync nowy profil inicjalizuje Nigori w trybie `KEYSTORE_PASSPHRASE`: klucz szyfrujący jest
pochodną **kluczy keystore wydawanych przez serwer** (`GetUpdatesResponse.encryption_keys`). Serwer,
który zna klucze keystore, może odszyfrować dane — to nie jest szyfrowanie end-to-end. Klient nie
zainicjalizuje Nigori bez kluczy keystore
(`components/sync/nigori/nigori_sync_bridge_impl.cc`, `kNigoriMissingKeystoreKeysDuringInitialSync`),
więc serwer musi je wydawać.

## Rozważane warianty

| Kryterium | A. Keystore (domyślny Chromium) | B. Hasło synchronizacji (`CUSTOM_PASSPHRASE`) wymagane dla danych wrażliwych | C. Trusted vault (`TRUSTED_VAULT_PASSPHRASE`) |
|---|---|---|---|
| Serwer może odszyfrować hasła | tak | nie (scrypt po stronie klienta, `nigori.cc`) | nie |
| Zmiany w przeglądarce | brak | przepływ ustawienia hasła przy włączaniu Sync (istniejący UI Chromium) | serwer „security domain” + klient `components/trusted_vault` |
| Zmiany w serwerze | brak | wymuszenie typu hasła dla danych wrażliwych | nowa usługa i protokół vault |
| Utrata hasła | brak ryzyka | dane wrażliwe nie do odzyskania (reset Sync) | odzyskiwanie przez zaufane urządzenia |
| Zgodność z wymaganiem E2E | nie | tak | tak |

## Decyzja

Wariant B.

1. Serwer wydaje klucze keystore (wymóg protokołu); przechowuje je zaszyfrowane KEK (ADR-0015) i nie
   używa ich do odczytu danych.
2. Typy wrażliwe — `PASSWORDS`, `WIFI_CONFIGURATIONS`, `AUTOFILL_WALLET_*`, `CONTACT_INFO`,
   `PASSWORD_SHARING_INVITATION` — serwer przyjmuje wyłącznie wtedy, gdy Nigori konta ma
   `passphrase_type = CUSTOM_PASSPHRASE`, a `EntitySpecifics` zawiera tylko pole `encrypted`.
   W przeciwnym razie odpowiedź elementu to `TRANSIENT_ERROR` z komunikatem
   `sync_passphrase_required`: klient zachowuje zmianę lokalnie i ponawia ją po ustawieniu hasła,
   więc nic nie ginie.
3. Serwer odrzuca (`INVALID_MESSAGE`) zmianę Nigori z `CUSTOM_PASSPHRASE` z powrotem na keystore —
   obniżenie ochrony wymaga jawnego wyczyszczenia danych Sync (`CLEAR_SERVER_DATA`) przez właściciela.
4. Przeglądarka (F8): przy włączaniu Sync kontem Nexus pokazuje krok ustawienia hasła synchronizacji
   (`SyncUserSettings::SetEncryptionPassphrase`), z informacją o braku możliwości odzyskania.
5. Wariant C pozostaje kierunkiem rozwoju dla odzyskiwania hasła (nowy ADR, gdy powstanie usługa vault).

## Konsekwencje

- Dobre: hasła i dane wrażliwe są szyfrowane kluczem wyprowadzonym po stronie klienta; wyciek bazy
  ani administrator serwera nie ujawniają ich treści (test bramki F5).
- Dobre: pozostałe typy (zakładki, historia, ustawienia) synchronizują się bez hasła, a po jego
  ustawieniu Chromium szyfruje także je (`encrypt_everything`).
- Złe: użytkownik musi zapamiętać dodatkowe hasło; jego utrata oznacza utratę zsynchronizowanych
  haseł (kopie lokalne na urządzeniach pozostają).
