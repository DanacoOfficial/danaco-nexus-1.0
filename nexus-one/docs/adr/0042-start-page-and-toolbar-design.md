# ADR-0042: Strona startowa z rozmową z Nexus i pasek narzędzi Nexus

- Status: zaakceptowana (1.10.2026: układ, znak, pasek modułów)
- Data: 2026-10-01

## Kontekst
Właściciel ocenił stronę nowej karty jako nieakceptowalną (brak animacji, brak centralnego
miejsca z logo i rozmową z Nexusem, brak kafelków) i okno jako „gołe” (przyciski Nexus nie były
przypięte). Makieta całego okna (`okno-przegladarki.html`, zrzuty `makieta-*.png`) — układ w trybie ciemnym z
panelem asystenta właściciel uznał za „bliski wersji idealnej”. Oryginałów makiet nie ma w repozytorium ani na
serwerze (audyt 11.10.2026). Od 11.10.2026 obowiązującym wzorcem wizualnym jest zaimplementowana nowa karta:
opis w `docs/design/wzorzec-nowa-karta.md`, zrzuty w `docs/design/zrzuty-2026-10/` (ADR-0053).

## Decyzja
- **Nowa karta** (`chrome://nexus-newtab`, ADR-0030): animowane tło w kolorach gradientu
  (wyłączane przy `prefers-reduced-motion`), znak z krążącym satelitą i napis „nexus one”,
  powitanie zależne od pory dnia, jedno pole z trybami „Zapytaj Nexus” / „Szukaj w sieci”,
  rozmowa z asystentem wyświetlana w tym polu (strumień SSE, ta sama usługa co panel), podpowiedzi,
  kafelki najczęściej odwiedzanych stron, karty Kolekcji i Przestrzeni roboczych.
- **Dostęp do sieci:** strona nowej karty dołącza do listy `IsWebUIAllowedToMakeNetworkRequests`
  (uzupełnienie ADR-0035); `connect-src` bez zmian (API asystenta i Cloud), CORS API asystenta
  przyjmuje `chrome://nexus-newtab`. Test `OnlyServicePagesMayUseTheNetwork` pilnuje listy.
- **Pasek narzędzi:** Asystent, Cloud i Kolekcje przypięte domyślnie (łatka 100,
  `prefs::kPinnedActions`); pasek „Google API keys are missing” usunięty (łatka 110, ADR-0010).
- **Budowa WebUI:** komponenty Design Systemu rejestruje `startPage`; budowa przerywa się, gdy paczka
  zawiera więcej niż jedną kopię Lit (dwie polityki Trusted Types `lit-html` = pusta strona).

## Decyzje właściciela z 1.10.2026
Wybrana wersja makiety: tryb ciemny z otwartym panelem asystenta (`makieta-ciemna-panel.png`), razem
z logo i paskiem modułów.
- **Znak:** kierunek „Satelita” na gradiencie „Laguna” — zastępuje „Bramę” (ADR-0020); zasoby marki
  (ikony aplikacji, favicony, ikony Chromium, sklepy) generuje się z geometrii w pakiecie brand.
- **Pasek modułów** (Asystent, Cloud, Kolekcje, Notatki, Historia, ustawienia) przy krawędzi okna,
  jak w makiecie — zmiana ramy przeglądarki (Views).
- **Ustawienia użytkownika:** strona paska modułów i panelu asystenta — prawa albo lewa (ta sama
  preferencja co strona panelu bocznego Chromium, `prefs::kSidePanelHorizontalAlignment`); zwijanie
  rozmowy na nowej karcie i panelu asystenta; pasek modułów można ukryć.
- Tryb „Szukaj w plikach” w polu nowej karty i karta „Ostatnie w Cloud” — po wyborze chmury
  (ADR-0041 pkt 3).

## Konsekwencje
- Bramka F9 wymaga odtąd sprawdzenia wyglądu na zbudowanych zasobach w prawdziwej przeglądarce
  (zrzut ekranu), nie tylko testów DOM.
