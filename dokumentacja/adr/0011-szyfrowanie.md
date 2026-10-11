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

- **At rest**: opcjonalne `encryptionAtRest` Stalwarta per konto (OpenPGP/S/MIME kluczem publicznym użytkownika; włączenie w planie serwera
  należy do części bezpieczeństwa). Szyfrowanie wolumenów magazynu poczty i baz (LUKS/dostawca) jest decyzją otwartą właściciela i nie jest
  wdrożone. Kopii zapasowych nie ma (decyzja właściciela z 11.10.2026, ADR-0034), więc nie ma też szyfrowania kopii.
- **E2E**: OpenPGP (openpgp.js) z Autocrypt (nagłówki, Setup Message) i WKD (publikacja przez
  płaszczyznę sterowania pod `openpgpkey.<domena>`, ADR-0078), S/MIME (pkijs) — per skrzynka lub per wiadomość.
  Klucze prywatne szyfrowane hasłem, w keychainie urządzenia.
- **Konflikt z wyszukiwaniem i asystentem**: dla wiadomości E2E wyszukiwanie pełnotekstowe
  działa na indeksie lokalnym klienta (`packages/sync` — IndexedDB/SQLite, odwrócony indeks),
  a asystent nie dostaje treści oznaczonej `e2e` (ADR-0073: jedynym źródłem odpowiedzi jest asystent Nexusa) —
  klient przetwarza ją lokalnie albo wcale (F12).

## Konsekwencje

Utrata klucza prywatnego = utrata dostępu do treści E2E; UI wymusza eksport kopii klucza.
