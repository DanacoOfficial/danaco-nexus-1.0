# ADR-0096: Szyfrowanie wiadomości w klientach (OpenPGP i S/MIME) przez client-core; licencja biblioteki openpgp

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core/src/crypto`, `aplikacja/packages/domain/src/protection.ts`, `aplikacja/apps/web`, `aplikacja/apps/desktop`, `aplikacja/apps/mobile`
- Powiązane: ADR-0011 (szyfrowanie at rest i end-to-end), ADR-0073 i ADR-0085 (asystent), ADR-0097, ADR-0098, ADR-0099; rejestr R-W2-29, R-W2-30, MK-056

## Kontekst

ADR-0011 przyjął OpenPGP (Autocrypt, WKD) i S/MIME jako szyfrowanie end-to-end, ale klienci nie miały żadnej
implementacji: wiadomość zaszyfrowana była dla nich nieczytelnym blokiem, a asystent mógł dostać jej treść. Zależności
`openpgp`, `pkijs` i `asn1js` weszły do `client-core` wcześniej (`bf87c17`) bez kodu, który z nich korzysta.

## Decyzja

1. **Jedna warstwa w `client-core`** (`src/crypto`): `pgp.ts` (openpgp 6, klucze v4 curve25519, szyfrowanie, podpis
   odłączony, weryfikacja, Autocrypt, Setup Message), `smime.ts` (pkijs: CMS `SignedData` i `EnvelopedData`, import
   PKCS#12), `mime.ts` i `protect.ts` (budowa PGP/MIME wg RFC 3156 i S/MIME), `open.ts` (odszyfrowanie i raport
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
   (kod aplikacji jest otwarty w repozytorium). Wykaz licencji składników przy wydaniu należy do bramki wydań.

## Decyzje szczegółowe (przyjęte świadomie)

- Temat (`Subject`) pozostaje jawny: brak „protected headers”, bo serwer i listy wiadomości potrzebują tematu.
- S/MIME szyfruje tylko kluczem RSA (klucze krzywych eliptycznych służą do podpisu); łańcuch certyfikatów nie jest
  sprawdzany względem zaufanych urzędów, bo klienci nie niosą listy korzeni, o czym raport podpisu mówi wprost.
- **Załączniki i obrazy w treści trafiają na serwer jawnie** (są wysyłane jako bloby, zanim klient włoży je do zaszyfrowanej
  części) i znikają po wygaśnięciu niewykorzystanych blobów. Serwer widzi je więc przejściowo. Pełna ochrona wymaga
  trzymania bajtów załączników u klienta do chwili szyfrowania (zmiana modelu załączników we wszystkich trzech
  klientach); to otwarta decyzja, zgłoszona w `debugowanie-W2.md` i opisana w tekście ustawień szyfrowania.
- Klucz bez potwierdzonej kopii nie jest używany (ADR-0097).
- Setup Message (Autocrypt) jest tekstem z hasłem przeniesienia, bez wysyłki wiadomością.
- Mobile: Hermes nie ma WebCrypto, dlatego telefon używa `react-native-quick-crypto` (ADR-0097); działanie nie było
  sprawdzone na urządzeniu w tym etapie.

## Skutki

- Błąd w szyfrowaniu poprawia się w jednym miejscu dla trzech klientów.
- Utrata klucza i hasła oznacza utratę treści; interfejs wymusza kopię (ADR-0097).
- Rozmiar paczki webmaila rośnie o openpgp i pkijs.
