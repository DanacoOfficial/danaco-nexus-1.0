# ADR-0042: Strona startowa z rozmową z Nexus i pasek narzędzi Nexus

- Status: zaakceptowana (układ); znak i pasek modułów — czekają na decyzję właściciela
- Data: 2026-10-01

## Kontekst
Właściciel ocenił stronę nowej karty jako nieakceptowalną (brak animacji, brak centralnego
miejsca z logo i rozmową z Nexusem, brak kafelków) i okno jako „gołe” (przyciski Nexus nie były
przypięte). Makieta całego okna `docs/design/propozycje-2026-10-01/okno-przegladarki.html`
(zrzuty `makieta-*.png`) — układ w trybie ciemnym z panelem asystenta właściciel uznał za
„bliski wersji idealnej”.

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

## Czeka na właściciela
- Znak: kierunki Satelita / Przejście / Spirala, gradienty Laguna / Zmierzch. Do decyzji WebUI używa
  Satelity na Lagunie (`webui/src/brand-mark.ts`); zasoby marki (119 plików, ikony Chromium) nie są
  generowane ponownie.
- Pasek modułów po prawej stronie okna (zmiana ramy Views na trzech systemach) — albo przełącznik
  w nagłówku panelu bocznego.
- Karta „Ostatnie w Cloud” — zależy od wyboru chmury (ADR-0041 pkt 3).

## Konsekwencje
- Bramka F9 wymaga odtąd sprawdzenia wyglądu na zbudowanych zasobach w prawdziwej przeglądarce
  (zrzut ekranu), nie tylko testów DOM.
