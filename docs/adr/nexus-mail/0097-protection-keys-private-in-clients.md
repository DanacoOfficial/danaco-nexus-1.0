<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0097-protection-keys-private-in-clients.md -->
<!-- Responsibility:   Documents 0097-protection-keys-private-in-clients.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0097: Ochrona kluczy prywatnych w klientach — hasło klucza, klucz urządzenia i wymuszona kopia

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core/src/crypto/{vault,keyring,service}.ts`, `aplikacja/apps/desktop/src-tauri/src/secrets.rs`, `aplikacja/apps/desktop/src/crypto.ts`, `aplikacja/apps/web/src/client/crypto.ts`, `aplikacja/apps/mobile/src/runtime/{crypto,secure-values}.ts`
- Powiązane: ADR-0011, ADR-0096, ADR-0099

## Kontekst

ADR-0011 mówi: „klucze prywatne szyfrowane hasłem, w keychainie urządzenia”. Trzeba było rozstrzygnąć, co dokładnie
leży w którym magazynie, kiedy pytamy o hasło i jak wymusić kopię.

## Decyzja

1. **Podwójne zabezpieczenie.** Klucz prywatny jest zapisany w pamięci aplikacji zaszyfrowany dwukrotnie: hasłem osoby
   (OpenPGP natywnie, S/MIME przez PBKDF2 600 000 iteracji i AES-GCM) i kluczem urządzenia (`deviceVault`: losowy klucz
   256 bitów). Kopia pliku profilu bez klucza urządzenia nie ujawnia klucza, a klucz urządzenia bez hasła niczego nie
   otwiera.
2. **Klucz urządzenia leży w magazynie systemowym platformy**:
   - desktop: pęk kluczy systemu (wpis `key-wrap`, komendy `secret_get`/`secret_set` w `secrets.rs`; dozwolone nazwy
     są wyliczone: `tokens`, `key-wrap`, `local-key`),
   - telefon: `expo-secure-store` (Keychain / Keystore) z `WHEN_UNLOCKED_THIS_DEVICE_ONLY`,
   - przeglądarka: nieeksportowalny `CryptoKey` w IndexedDB (strona nie odczyta jego wartości, a skrypt wstrzyknięty
     w stronę może go tylko użyć). Przeglądarka jest najsłabszym z trzech magazynów; w opisie ustawień mówimy to wprost.
3. **Hasło** jest pytane przy pierwszym użyciu klucza (okno hasła ekranu), trzymane wyłącznie w pamięci procesu do
   zablokowania kluczy lub zamknięcia aplikacji i nigdy nie jest zapisywane. Anulowanie okna oznacza „klucze
   zablokowane”, nie „złe hasło”.
4. **Wymuszona kopia.** Nowy lub zaimportowany klucz ma `backedUp = false` i nie jest używany do szyfrowania, podpisu
   ani odszyfrowania, dopóki osoba nie pobierze kopii (klucz zabezpieczony hasłem) i nie potwierdzi jej zapisania.
   Błąd mówi, czego brakuje (`errors.cryptoBackup`).
5. **Telefon**: `react-native-quick-crypto` jest wpięty na starcie ścieżki szyfrowania (`install()`), a PKIJS dostaje
   jego `crypto.subtle` (`useWebCrypto`). Wtyczka Expo jest dopisana w `app.config.ts`.
6. **Tokeny sesji** (punkt „sprawdź i popraw”): desktop trzyma je w pęku kluczy (wpis `tokens`); telefon w
   `expo-secure-store`. Poprawka: wartości zapisywane są z `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` (nie przechodzą na
   inne urządzenie z kopią zapasową) i dzielone na kawałki, gdy są dłuższe niż limit magazynu (~2 KB na części
   systemów). Token poczty (JMAP) żyje tylko w pamięci.

## Skutki

- Wylogowanie nie usuwa kluczy osoby (to jej tożsamość długoterminowa); usuwa kopię lokalną i jej klucz (ADR-0099).
  Zmiana urządzenia = import klucza z kopii.
- Sesje uruchomione przed tą zmianą na telefonie mogą wymagać ponownego logowania, jeśli system nie odczyta wpisu
  zapisanego z innym poziomem dostępności.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
