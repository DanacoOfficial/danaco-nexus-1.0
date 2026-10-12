# ADR-0060: Kontrola czasu u dziecka

- Status: zaakceptowana w wariancie 2 (okno godzin dostępu; decyzja właściciela 12.10.2026, pozycja 50 rejestru); kod i testy napisane, niezbudowane; Nexus nie wysyła jeszcze pola `access_windows`
- Data: 2026-10-11
- Powiązane: ADR-0028, ADR-0059; PRD §2 „Rodzic: kontrola czasu”; rejestr NO-038

## Kontekst
PRD wymienia „kontrolę czasu” w potrzebach persony Rodzic, ale żaden ADR ani kryterium akceptacji jej nie opisuje, a
w kodzie jej nie ma. Sprawdzono, czy da się ją oprzeć na zasadach Chromium (kod Chromium 154.0.8037.57):

- zasada `UsageTimeLimit` (limity dzienne, okna czasowe) ma `supported_on: chrome_os:69-` — nie dotyczy Linuksa,
  Windowsa ani macOS;
- w katalogu zasad Chromium nie ma innej zasady ograniczającej czas pracy przeglądarki na komputerze (dzienny limit,
  godziny działania);
- Family Link ma tę funkcję po stronie usług Google (system operacyjny Android i ChromeOS), niedostępnych dla
  przeglądarki bez usług Google (ADR-0028).

## Rozważone opcje
1. **Brak kontroli czasu w 1.0.** Panel rodzica ma filtr stron, bezpieczne wyszukiwanie i blokadę incognito;
   czas ogranicza system operacyjny (Czas przed ekranem w systemie, Family Safety, Family Link na Androidzie).
   Zero nowego kodu; wymaganie PRD „kontrola czasu” zostaje niespełnione i trzeba je wykreślić albo przenieść.
2. **Okno godzin przez filtr nawigacji.** Rodzic ustawia dni i godziny, w których dziecko może otwierać strony; poza
   nimi nowy filtr nawigacji w przeglądarce (poprzedni `FamilyNavigationThrottle` usunięto w ADR-0059) blokuje nawigację (strona błędu z godziną zakończenia blokady). Nowy kod w
   przeglądarce (nowe prefy z zasad, zegar), dostarczanie przez nowe pole zasad `nexus_*`, które nie jest zasadą
   Chromium — wymaga rozszerzenia kontraktu `zasady-profilu` o pole spoza `policies`. Czas wg zegara komputera dziecka
   (łatwo go przestawić).
3. **Dzienny limit czasu aktywności.** Przeglądarka liczy czas aktywnych kart i po limicie blokuje nawigację do
   północy. Więcej kodu (licznik w profilu, odporność na restart, wiele urządzeń dziecka — suma po stronie Nexusa).

## Decyzja (12.10.2026)
Wariant 2, bez wariantu 3 (limit dzienny). Rodzic ustawia dni i godziny, w których dziecko może otwierać strony.
- **Zasada** żyje w profilu rodzinnym: odpowiedź `GET /api/nexus-one/zasady-profilu` ma opcjonalne pole najwyższego poziomu
  `access_windows` (nie zasada Chromium, więc poza `policies`):
  `[{"days": [1,2,3,4,5], "from": "15:00", "to": "20:30"}]`; dni ISO 1 (poniedziałek) do 7 (niedziela), godziny `HH:MM`
  czasu urządzenia (`to` do `24:00`; okno przez północ to dwa okna), do 28 okien. Brak pola albo `null` = bez limitu;
  puste lub uszkodzone pole odrzuca całą odpowiedź (zostają poprzednie godziny), żeby uszkodzenie nigdy nie zdejmowało
  ograniczenia.
- **Przeglądarka:** `ProfilePolicyProvider` przechowuje godziny w pliku profilu razem z zasadami (działają od pierwszej
  nawigacji po starcie, także offline); `NexusAccessWindowThrottle` (łatka 090, hak `CreateThrottlesForNavigation`) poza
  oknem anuluje nawigację głównej ramki i pokazuje `chrome://access-blocked/?next=<ms>` (`nexus://access-blocked`) z
  godziną najbliższego otwarcia; ramki wewnątrz strony są blokowane (`ERR_BLOCKED_BY_CLIENT`). Wyjątki: strony Nexus
  (nowa karta, ustawienia, powitanie, strona blokady), `about:blank`, strony błędów przeglądarki.
- **Strefa czasowa i zegar:** czas urządzenia dziecka (zmiana zegara lub strefy obchodzi limit; to ograniczenie wariantu 2,
  znane z opisu opcji). Strona otwarta przed końcem okna zostaje otwarta (filtr decyduje o nawigacjach, nie zamyka kart).
- **Panel rodzica** po stronie Nexusa i Home, zgodnie z dotychczasowym podziałem: ustawienia dziecka w Nexusie
  (`ZasadyDziecka`) i widok w panelu konta Home; kontrakt `rodzina-firma` musi dostać pole godzin.

## Co potrzeba od innych zakresów
- **W5 (Nexus):** dodać do ustawień dziecka (`ZasadyDziecka`, `PUT` ustawień w `rodzina-firma`) pole godzin dostępu i oddawać je
  jako `access_windows` w `zasady_profilu` dla `kind: "family"`. Kontrakt z `main` Nexusa `1664f715` takiego pola nie ma
  (`zasady_chromium` zwraca tylko zasady Chromium).
- **W6 (Nexus Home):** edytor godzin w panelu rodzica, zapis przez punkt wewnętrzny Nexusa.

## Konsekwencje
- Wymaganie PRD „kontrola czasu” jest spełnione w wersji „godziny dostępu”; dzienny limit czasu nie jest w zakresie.
- Niesprawdzone budową: łatka, filtr, strona i testy (`access_windows_unittest`, `NexusAccessWindowBrowserTest`,
  `access-blocked.test.ts`) nie były uruchomione.
