<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0096-encryption-messages-in-clients.md -->
<!-- Responsibility:   Documents 0096-encryption-messages-in-clients.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0096: Szyfrowanie wiadomości w klientach (OpenPGP i S/MIME) przez client-core; licencja biblioteki openpgp

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core/src/crypto`, `aplikacja/packages/domain/src/protection.ts`, `aplikacja/apps/web`, `aplikacja/apps/desktop`, `aplikacja/apps/mobile`
- Powiązane: ADR-0011 (szyfrowanie at rest i end-to-end), ADR-0073 i ADR-0085 (asystent), ADR-0097, ADR-0098, ADR-0099

## Kontekst

ADR-0011 przyjął OpenPGP (Autocrypt, WKD) i S/MIME jako szyfrowanie end-to-end, ale klienci nie miały żadnej
implementacji: wiadomość zaszyfrowana była dla nich nieczytelnym blokiem, a asystent mógł dostać jej treść. Zależności
`openpgp`, `pkijs` i `asn1js` weszły do `client-core` wcześniej (`bf87c17`) bez kodu, który z nich korzysta.

## Decyzja

1. **Jedna warstwa w `client-core`** (`src/crypto`): `pgp.ts` (openpgp 6, klucze v4 curve25519, szyfrowanie, podpis
   odłączony, weryfikacja, Autocrypt, Setup Message), `smime.ts` (pkijs: CMS `SignedData` i `EnvelopedData`, import
   PKCS#12), `mime.ts` i `protect.ts` (budowa PGP/MIME według RFC 3156 i S/MIME), `open.ts` (odszyfrowanie i raport
   podpisu), `service.ts` (`CryptoService`: klucze własne i rozmówców, hasła, publikacja, ochrona i otwieranie).
   Web, desktop i mobile mają własne widoki (design-system) nad tą samą logiką i tymi samymi tekstami (`crypto.*`,
   `errors.crypto*` w katalogu tekstów `client-core`).
2. **Wysyłka wiadomości chronionej** nie idzie przez `Email/set` z `bodyStructure`, bo serwer musiałby widzieć
   strukturę. Klient buduje pełny MIME, wysyła go jako blob (`Email/import`) i zgłasza wysyłkę z kopertą podaną wprost
   (nadawca i adresaci, także tych na UDW), bo bajty nie mówią, kto jest na UDW. Szkic zaszyfrowanej wiadomości jest
   szyfrowany wyłącznie dla nadawcy. Kolejka wychodząca trzyma tylko bajty zapieczętowane (`sealed`), nigdy tekst jawny.
3. **Czytanie**: wiadomość zaszyfrowana lub podpisana jest rozpoznawana (`protection.ts`; przypadek niejasny liczy się
   jako chroniony). Odszyfrowanie dzieje się na żądanie, na urządzeniu; wynik żyje w pamięci ekranu (załączniki
   z pamięci, ramka bez zdalnych zasobów). Raport podpisu mówi: poprawny, niepoprawny, klucz nieznany, podpisał inny
   adres niż nadawca, łańcuch certyfikatów S/MIME niesprawdzony.
4. **Asystent nigdy nie dostaje treści zaszyfrowanej ani podpisanej wiadomości** (blokada w `assistant.ts` i panelach
   trzech klientów działa także po odszyfrowaniu: ekran nie przekazuje wyniku odszyfrowania dalej).
5. **Wyszukiwanie** w zaszyfrowanych wiadomościach: serwer znajduje je po temacie i nadawcy; treść otwartych na
   tym urządzeniu wiadomości trafia do lokalnego indeksu (`ProtectedIndex`), pieczętowanego razem z kopią lokalną na
   desktopie i w telefonie (ADR-0099), a w przeglądarce trzymanego tylko w pamięci karty.
6. **Licencja `openpgp`**: openpgp.js jest na LGPL-3.0-or-later; `pkijs` i `asn1js` na BSD-3-Clause. Biblioteka jest
   osobną zależnością (nie kopią w naszych plikach), używaną przez publiczny interfejs; nasz kod pozostaje na
   licencji repozytorium. Warunki LGPL spełniamy przez: pozostawienie biblioteki jako wymienialnego pakietu
   (zależność w `package.json` i `pnpm-lock.yaml`, bez zmian jej kodu), podanie jej licencji i adresu źródeł w wykazie
   licencji składników przy wydaniu oraz umożliwienie zastąpienia jej własną wersją przez przebudowanie aplikacji
   (kod aplikacji jest otwarty w repozytorium). Wykaz licencji składników przy wydaniu należy do kontroli wydań.

## Decyzje szczegółowe (przyjęte świadomie)

- Temat (`Subject`) pozostaje jawny: brak „protected headers”, bo serwer i listy wiadomości potrzebują tematu.
- S/MIME szyfruje tylko kluczem RSA (klucze krzywych eliptycznych służą do podpisu); łańcuch certyfikatów nie jest
  sprawdzany względem zaufanych urzędów, bo klienci nie niosą listy korzeni, o czym raport podpisu mówi wprost.
- **Załączniki i obrazy w treści zaszyfrowanej wiadomości nie trafiają na serwer jawnie.** Przy zaznaczonym „Szyfruj”
  klient trzyma bajty plików u siebie (`LocalBlobs` w `client-core`, w pamięci okna wiadomości, pod identyfikatorem
  `local:…`) i wysyła tylko zaszyfrowaną całość jednym blobem (`Email/import`). Po wyłączeniu szyfrowania pliki
  lokalne są wgrywane zwykłą drogą przed zapisem lub wysłaniem; wiadomość niezaszyfrowana nigdy nie niesie
  identyfikatora lokalnego. Plik wgrany, zanim osoba zaznaczyła „Szyfruj”, leży już na serwerze: wiadomość zaszyfrowana
  go nie używa (bajty ma klient), a JMAP nie ma usuwania blobów, więc serwer zwolni go po wygaśnięciu niewykorzystanego
  bloba. Zaszyfrowana wiadomość czekająca w kolejce wychodzącej niesie wszystko w zapieczętowanych bajtach.
- Nagłówek `Autocrypt` w zwykłych wiadomościach jest dołączany tylko po zgodzie osoby (ustawienia szyfrowania, domyślnie
  wyłączona) i tylko dla adresu, dla którego osoba ma klucz OpenPGP; w wiadomościach szyfrowanych i podpisywanych jest
  zawsze, bo odbiorca ma wtedy już ich treść.
- Parametr `micalg` podpisu PGP/MIME jest odczytywany z podpisu, a nie zakładany. Plik `.p12` z wieloma certyfikatami:
  certyfikat osoby wybiera próbny podpis kluczem prywatnym; stare szyfrowanie PKCS#12 (RC2, 3DES) nie jest czytane, a
  komunikat mówi to wprost (hasło jest kodowane jak chce specyfikacja: UTF-8 dla PBES2, BMPString dla sumy kontrolnej).
- Klucz bez potwierdzonej kopii nie jest używany (ADR-0097).
- Setup Message (Autocrypt) jest tekstem z hasłem przeniesienia, bez wysyłki wiadomością.
- Mobile: Hermes nie ma WebCrypto, dlatego telefon używa `react-native-quick-crypto` (ADR-0097); działanie nie było
  sprawdzone na urządzeniu w tym etapie.

## Skutki

- Błąd w szyfrowaniu poprawia się w jednym miejscu dla trzech klientów.
- Utrata klucza i hasła oznacza utratę treści; interfejs wymusza kopię (ADR-0097).
- Rozmiar paczki webmaila rośnie o openpgp i pkijs.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
