# UX — Nexus One

Opis doświadczenia użytkownika w stanie zaimplementowanym. Źródła: PRD (`prd.md`), plan widoków
(`f9-webui-plan.md`), Design System (`nexus-design-system`), ADR-0026, 0028, 0030–0033.

## Zasady
- Jeden język wizualny: tokeny W3C z `nexus-design-system` (4 motywy: `light`, `dark`, `midnight`,
  `amoled`), komponenty w Lit (przeglądarka; wariant React pakietu jest używany poza przeglądarką). Motyw
  przeglądarki powstaje z tych tokenów (mikser kolorów, ADR-0026); wariant ciemny wybiera się w
  „Kolekcjach” albo na stronie ustawień Nexus.
- Tam, gdzie Chromium ma dojrzałą stronę (hasła, historia, zakładki, rozszerzenia, pobrania),
  zostaje ona — z motywem i tekstami Nexus. Własne strony powstają tylko dla funkcji Nexus.
- Dostępność: pełna obsługa klawiaturą, role i nazwy ARIA, widoczny fokus, `prefers-reduced-motion`;
  każda strona testowana axe bez naruszeń serious/critical.
- Języki: polski i angielski (GRIT w przeglądarce); język strony = język przeglądarki.
- Każdy widok danych ma stany: ładowanie, pusty, błąd (z ponowieniem) i treść.

## Przebieg pierwszego uruchomienia
1. `chrome://nexus-welcome`: logowanie kontem Nexus (PKCE) albo pominięcie, „Załóż konto” otwiera rejestrację w Nexus Home
   (konto z adresem `@nexus.mail.pl` to konto, skrzynka i konto przeglądarki, ADR-0072); wybór rodzaju profilu
   (osobisty, służbowy, rodzinny — ADR-0028). Zmiana rodzaju możliwa tylko z profilu osobistego.
2. Po zalogowaniu Sync (zakładki, hasła, passkeys, kolekcje, Workspaces) i panele Cloud/asystenta
   działają bez dodatkowej konfiguracji.

## Okno przeglądarki
- Nowa karta `chrome://nexus-newtab` (ADR-0030, makieta ADR-0042): u góry data oraz stan
  synchronizacji i miejsca w Cloud; znak Nexus z pozdrowieniem; pole z trybami „Zapytaj Nexus”,
  „Szukaj w sieci”, „Szukaj w plikach” (ikony), przełącznikiem incognito i podpowiedziami; rozmowa
  z Nexusem w polu (zwijana); kafelki skrótów — własne (kafelek „Dodaj”) przed najczęściej
  odwiedzanymi; karty „Dziś w kalendarzu”, „Ostatnie w Cloud” (typ pliku, czas zmiany), „Kolekcje”,
  „Przestrzenie robocze” z odnośnikami „Otwórz”, „Wszystkie”, „Nowa”. `@nexus <pytanie>` w pasku
  adresu otwiera nową kartę z pytaniem (ADR-0049).
  Pasek adresu pokazuje `chrome://newtab/` jak w Chromium.
- Sidebar (ADR-0026): Asystent, Cloud, Kolekcje, Notatki, Historia. `Ctrl+Shift+.` pokazuje i
  chowa panel; `Alt+Shift+1…5` otwiera kolejno Asystenta, Cloud, Kolekcje, Notatki i Historię (Windows, Linux;
  macOS po budowie na Macu, ADR-0038); moduły są też w menu panelu bocznego.
  - Asystent: rozmowy Nexusa strumieniowane, historia rozmów, rozmowa incognito, podsumowanie strony i
    otwartych kart, notatka do Kolekcji. Otwarty PDF i pliki z komputera (PDF, dokumenty biurowe, tekst) idą do
    rozmowy jako pliki przez Cloud, bo tekst z nich czyta Nexus (ADR-0054). Akcje „Zapamiętaj w Nexusie”, „Zapisz
    stronę w plikach”, „Dodaj do kalendarza” i „Otwórz w Nexusie” (`docs/integration/przenikanie-aplikacji.md`).
    Wyboru modelu nie ma: modele wybiera Nexus, a jego API nie udostępnia wyboru (ADR-0043, ADR-0054).
  - Cloud: pliki Nexusa (API `/api/cloud`), przesyłanie, „Zapisz w Cloud” dla ostatnich pobrań, kopia
    ustawień profilu w jednym pliku JSON bez szyfrowania i bez przywracania (ADR-0032).
  - Kolekcje: kolekcje stron, Workspaces (zapis kart okna, otwarcie w nowym oknie), motyw ciemny.
- Menu aplikacji: pod „Ustawieniami” wpis „Nexus settings” → `chrome://nexus-settings`: konto, rodzaj
  profilu, plan i kredyty (stan „Bez planu” z przyciskiem zakupu), Sync (stan), asystent, układ okna, motyw
  ciemny (Ciemny, AMOLED, Północ), ochrona, przeglądarka domyślna, język, wersja i aktualizacje, odnośnik do
  pełnych ustawień.
- Strona ostrzeżenia ochrony `nexus://protection-warning`: „Wróć”, „Przejdź mimo to” (wyjątek dla hosta w danym profilu do
  zamknięcia profilu), „Zgłoś błąd” (ADR-0053).
- Wygląd stron: `docs/design/wzorzec-nowa-karta.md`, zrzuty `docs/design/zrzuty-2026-10/`.
- Profil rodzinny: strona z listy filtra rodzica kończy się błędem
  `ERR_BLOCKED_BY_ADMINISTRATOR` (strona błędu Chromium).

## Konto, pliki i asystent poza przeglądarką
Portali `my.nexus-one.app` (Account, Cloud, asystent) nie ma: konto prowadzi Nexus Home (ADR-0051), a pliki i
rozmowy aplikacja Nexus (ADR-0041, ADR-0043). Strona produktu z pobieraniem to `danaco-nexus.pl/nexus-one`
(repozytorium Nexus Home, `strona/nexus-one.html`).

## Weryfikacja
- WebUI przeglądarki: testy Lit + axe (`pnpm -C przegladarka/webui test`), `browser_tests Nexus*`.
- Wygląd stron WebUI wymaga zrzutów zbudowanych zasobów (bramka F9, `docs/validation/gates.md`).
- Pomiar wydajności widoków: `przegladarka/docs/performance.md`.
