# ADR-0060: Kontrola czasu u dziecka

- Status: proponowana (decyzja właściciela)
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

## Rekomendacja
Opcja 1 dla wydania 1.0 i zapis w dokumentacji produktu, że czas ograniczają narzędzia systemu; opcja 2 jako
następna funkcja po wydaniu, jeśli właściciel chce spełnić PRD (szacunek: M, dotyka kontraktu Nexusa, przeglądarki
i panelu). Opcji 3 nie rekomenduję przed zbudowaniem pomiaru czasu na wielu urządzeniach.

## Pytanie do właściciela
Czy kontrola czasu jest w zakresie wydania 1.0 (opcja 2 lub 3), czy wymaganie PRD wykreślamy (opcja 1)?
Do czasu decyzji panel rodzica nie pokazuje żadnych ustawień czasu.
