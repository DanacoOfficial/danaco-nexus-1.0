# UX — Nexus One

Opis doświadczenia użytkownika w stanie zaimplementowanym. Źródła: PRD (`prd.md`), plan widoków
(`f9-webui-plan.md`), Design System (`nexus-design-system`), ADR-0026, 0028, 0030–0033.

## Zasady
- Jeden język wizualny: tokeny W3C z `nexus-design-system` (4 motywy: `light`, `dark`, `midnight`,
  `amoled`), te same komponenty w Lit (przeglądarka) i React (portale). Motyw
  przeglądarki powstaje z tych tokenów (mikser kolorów, ADR-0026); wariant ciemny wybiera się w
  „Kolekcjach” albo na stronie ustawień Nexus.
- Tam, gdzie Chromium ma dojrzałą stronę (hasła, historia, zakładki, rozszerzenia, pobrania),
  zostaje ona — z motywem i tekstami Nexus. Własne strony powstają tylko dla funkcji Nexus.
- Dostępność: pełna obsługa klawiaturą, role i nazwy ARIA, widoczny fokus, `prefers-reduced-motion`;
  każda strona i portal testowane axe bez naruszeń serious/critical.
- Języki: polski i angielski (GRIT w przeglądarce, słowniki w portalach); język strony = język
  przeglądarki.
- Każdy widok danych ma stany: ładowanie, pusty, błąd (z ponowieniem) i treść.

## Przebieg pierwszego uruchomienia
1. `chrome://nexus-welcome`: logowanie kontem Nexus (PKCE) albo pominięcie; wybór rodzaju profilu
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
  chowa panel; moduły są też w menu panelu bocznego.
  - Asystent: rozmowa strumieniowana, wybór modelu, podsumowanie strony, notatka do Kolekcji.
  - Cloud: pliki, przesyłanie, „Zapisz w Cloud” dla ostatnich pobrań, kopia danych profilu
    (ADR-0032).
  - Kolekcje: kolekcje stron, Workspaces (zapis kart okna, otwarcie w nowym oknie), motyw ciemny.
- Menu aplikacji: pod „Ustawieniami” wpis „Nexus settings” → `chrome://nexus-settings` (konto,
  rodzaj profilu, wygląd, odnośnik do pełnych ustawień).
- Profil rodzinny: strona z listy filtra rodzica kończy się błędem
  `ERR_BLOCKED_BY_ADMINISTRATOR` (strona błędu Chromium).

## Portale (`my.nexus-one.app`)
Jeden origin (ADR-0023): Account `/` (profil, bezpieczeństwo, MFA, passkeys, sesje, rodzina,
subskrypcja), Cloud `/cloud/` (pliki, kosz, kopie przeglądarki, udostępnianie: podgląd, pobieranie lub podmiana pliku przez link — ADR-0037), asystent
`/assistant/` (rozmowy, ustawienia, klucze dostawców). Wspólny nagłówek z przejściem między
portalami, link „Przejdź do treści”, komunikaty stanu w regionach `role=status`/`alert`.

## Weryfikacja
- WebUI przeglądarki: testy Lit + axe (`pnpm -C nexus-one-browser/webui test`), `browser_tests Nexus*`.
- Portale: testy komponentów w Chromium, Playwright E2E z axe (Account; stos przez bramę portali).
- Pomiar wydajności widoków: `nexus-one-browser/docs/performance.md`.
