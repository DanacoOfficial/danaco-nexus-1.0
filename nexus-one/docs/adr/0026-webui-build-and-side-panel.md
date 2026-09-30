---
status: accepted
date: 2026-09-30
decision-makers: Nexus One Engineering
---

# ADR-0026. Strony WebUI Nexus: Lit budowany Vite, pakowany przez GRIT; panel boczny na frameworku upstream

## Kontekst i problem

Przeglądarka potrzebuje własnych stron wewnętrznych (asystent, Cloud, Kolekcje, Notatki, Workspaces,
Start/Nowa karta, Konto) oraz sidebaru z modułami (PRD BR-03, BR-08). Strony mają używać komponentów
Nexus Design System (`@nexus/lit`, tokeny) i tych samych adapterów modeli co brama asystenta
(`@nexus/assistant-adapters`, tryb lokalny — ADR-0025). Chromium buduje swoje WebUI szablonem
`build_webui` (tsc + rollup z `//third_party/lit`), który nie zna pakietów spoza drzewa.

## Rozważane warianty

| Kryterium | A. `build_webui` upstream | B. Vite w `nexus-one-browser/webui`, wynik pakowany przez GRIT | C. Strony jako portal webowy w `WebView` |
|---|---|---|---|
| Komponenty DS i adaptery | kopiowanie do drzewa przy każdej zmianie | import pakietów wprost | import pakietów wprost |
| Kanał do przeglądarki (treść karty, token) | Mojo | `WebUIMessageHandler` (pkt 3) | brak |
| Działanie offline, CSP stron wewnętrznych | tak | tak | nie (zależy od sieci) |
| Testy komponentów (Vitest, Playwright, axe) | ograniczone | pełne, jak w portalach | pełne |
| Zależność budowy od `pnpm` | nie | tak (krok przed `ninja`) | nie |

## Decyzja

Wariant B.

1. `nexus-one-browser/webui` to projekt pnpm: strony Lit w `src/pages/<strona>/`, Vite buduje każdą
   stronę do `dist/<strona>/`, a wtyczka budowy zapisuje `dist/nexus_webui_resources.grd` z listą plików.
   `scripts/build.sh` uruchamia `pnpm -C webui build` przed `ninja`; GN (`//nexus/webui`) pakuje wynik
   przez `grit` do `nexus_webui_resources.pak`, dołączanego do `resources.pak`.
2. Każda strona ma kontroler C++ (`WebUIConfig` + `WebUIController`) w `//nexus/browser/ui/webui/`
   z hostem bez kolizji z upstreamem (ADR-0011): `nexus-assistant`, `nexus-cloud`, `nexus-collections`,
   `nexus-notes`, `nexus-workspaces`, `nexus-account`, `nexus-start`. Strony panelu bocznego używają
   `TopChromeWebUIConfig` i sufiksu `.top-chrome`, jak panele upstream.
3. Komunikacja z przeglądarką przez `WebUIMessageHandler` (`chrome.send` z odpowiedzią przez
   `ResolveJavascriptCallback`, typowany po stronie TS w `webui/src/browser-bridge.ts`): treść aktywnej
   karty na jawne żądanie (PRD AI-05), token dostępu konta Nexus dla odbiorcy usługi (ADR-0019), zapis
   notatki do Kolekcji. Mojo odrzucone na tym etapie: bindingi TS powstają w drzewie wyjściowym GN,
   po budowie Vite, co odwróciłoby kolejność kroków; interfejs obsługi jest mały i asynchroniczny,
   więc wiadomości JSON z walidacją argumentów po stronie C++ wystarczają. Wszystkie wiadomości
   wymagają `IsJavascriptAllowed()` i działają tylko na stronach `chrome://nexus-*`.
4. CSP stron: `script-src 'self'`, `connect-src` tylko adresy usług Nexus z `nexus_services.gni` oraz
   `http://127.0.0.1:11434` dla trybu lokalnego asystenta.
5. Sidebar używa frameworku panelu bocznego upstream (`SidePanelRegistry`, `SidePanelEntry`,
   `SidePanelWebUIViewT`): nowe identyfikatory `kNexusAssistant`, `kNexusCloud`, `kNexusCollections`,
   `kNexusNotes`, `kNexusHistory`; Zakładki to panel upstream. Historia jest własnym modułem Nexus
   (panel upstream „by date” jest w przypiętej wersji niedokończony i wywraca przeglądarkę po
   włączeniu). Szerokość, przypinanie do paska narzędzi i jego stan per profil daje framework upstream.
   Skrót `Ctrl+Shift+.` wywołuje polecenie panelu asystenta, które przełącza sidebar (otwiera asystenta
   albo zamyka otwarty panel).
6. Strony są top-chrome WebUI z włączonym `chrome.send` (mostek) i zgłaszają gotowość wiadomością
   `showUI` po pierwszym renderze; panel pokazuje się dopiero wtedy. Pliki strony są serwowane także
   pod ścieżką `<strona>/…`, bo zbudowany HTML odwołuje się do nich jako `../<strona>/…`.

## Konsekwencje

- Dobre: jeden stos front-endowy (Lit, DS, Vitest, axe) dla WebUI i komponentów; tryb lokalny asystenta
  korzysta z tego samego pakietu adapterów.
- Dobre: panele boczne dziedziczą zachowanie upstream (zmiana szerokości, przypinanie, animacje).
- Złe: budowa przeglądarki wymaga `pnpm install` w `webui/` (runnery CI mają Node i pnpm).
