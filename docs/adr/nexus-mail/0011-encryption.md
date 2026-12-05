<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0011-encryption.md -->
<!-- Responsibility:   Documents 0011-encryption.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0011. Szyfrowanie at rest i end-to-end

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Rozważone warianty (E2E)

| Kryterium | OpenPGP (+ Autocrypt, WKD) | S/MIME | Szyfrowanie at rest Stalwarta (`encryptionAtRest`) |
|---|---|---|---|
| Kto trzyma klucz prywatny | klient | klient | nikt (klucz publiczny na serwerze, prywatny u użytkownika) |
| Interoperacyjność | Thunderbird, Proton, GnuPG | Outlook, Apple Mail, organizacje | przezroczyste dla IMAP po odszyfrowaniu u klienta |
| Wyszukiwanie serwerowe | niemożliwe | niemożliwe | niemożliwe dla treści |

## Decyzja

- **At rest**: opcjonalne `encryptionAtRest` Stalwarta per konto (OpenPGP/S/MIME kluczem publicznym użytkownika; plan serwera włącza opcję, ADR-0082). Dysk serwera (wolumeny magazynu poczty i baz) nie jest szyfrowany — decyzja właściciela z 12.10.2026 (ADR-0082); szyfrowanie
  poczty zostaje na życzenie osoby. Kopii zapasowych nie ma (decyzja właściciela z 11.10.2026, ADR-0034), więc nie ma też szyfrowania kopii.
- **E2E**: OpenPGP (openpgp.js) z Autocrypt (nagłówki, Setup Message) i WKD (publikacja przez
  płaszczyznę sterowania pod `openpgpkey.<domena>`, ADR-0078), S/MIME (pkijs) — per skrzynka lub per wiadomość.
  Klucze prywatne szyfrowane hasłem, w keychainie urządzenia.
- **Konflikt z wyszukiwaniem i asystentem**: dla wiadomości E2E wyszukiwanie pełnotekstowe
  działa na indeksie lokalnym klienta (`packages/sync` — IndexedDB/SQLite, odwrócony indeks),
  a asystent nie dostaje treści oznaczonej `e2e` (ADR-0073: jedynym źródłem odpowiedzi jest asystent Nexusa) —
  klient przetwarza ją lokalnie albo wcale (faza asystenta).

## Realizacja w klientach (2026-10-12)

Wdrożona w web, desktopie i telefonie przez `client-core`: szczegóły i decyzje w ADR-0096 (szyfrowanie i licencja
`openpgp`), ADR-0097 (ochrona kluczy), ADR-0098 (klucze rozmówców i WKD), ADR-0099 (kopia lokalna zapieczętowana).
Indeks lokalny dla wiadomości E2E obejmuje wiadomości otwarte na urządzeniu (nie całą historię: serwer nie odda treści).

## Konsekwencje

Utrata klucza prywatnego = utrata dostępu do treści E2E; UI wymusza eksport kopii klucza.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
