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

- **At rest**: wolumeny magazynu poczty i baz na szyfrowanych dyskach (LUKS/dostawca), kopie
  zapasowe szyfrowane `restic` (AES-256), blob store S3 z SSE; dodatkowo opcjonalne
  `encryptionAtRest` Stalwarta per konto (OpenPGP/S/MIME kluczem publicznym użytkownika).
- **E2E**: OpenPGP (openpgp.js) z Autocrypt (nagłówki, Setup Message) i WKD (publikacja przez
  płaszczyznę sterowania pod `openpgpkey.<domena>`), S/MIME (pkijs) — per skrzynka lub per wiadomość.
  Klucze prywatne szyfrowane hasłem, w keychainie urządzenia.
- **Konflikt z wyszukiwaniem i asystentem**: dla wiadomości E2E wyszukiwanie pełnotekstowe
  działa na indeksie lokalnym klienta (`packages/sync` — IndexedDB/SQLite, odwrócony indeks),
  a asystent nie dostaje treści oznaczonej `e2e` (ADR-0073: jedynym źródłem odpowiedzi jest asystent Nexusa) —
  klient przetwarza ją lokalnie albo wcale (F12).

## Realizacja w klientach (2026-10-12)

Wdrożona w web, desktopie i telefonie przez `client-core`: szczegóły i decyzje w ADR-0096 (szyfrowanie i licencja
`openpgp`), ADR-0097 (ochrona kluczy), ADR-0098 (klucze rozmówców i WKD), ADR-0099 (kopia lokalna zapieczętowana).
Indeks lokalny dla wiadomości E2E obejmuje wiadomości otwarte na urządzeniu (nie całą historię: serwer nie odda treści).

## Konsekwencje

Utrata klucza prywatnego = utrata dostępu do treści E2E; UI wymusza eksport kopii klucza.
