---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0011. Schemat `nexus://` dla stron wewnętrznych

## Kontekst i problem

Strony wewnętrzne Chromium używają schematu `chrome://` (`content::kChromeUIScheme`). Użytkownik ma widzieć
`nexus://settings` itd. Zmiana stałej `kChromeUIScheme` łamie setki porównań w kodzie, testy upstreamu
i rozszerzenia oczekujące `chrome://`.

## Rozważane warianty

1. Zmiana stałej `content::kChromeUIScheme` na `nexus`.
2. Alias wyświetlania: wewnętrznie `chrome://`, w omniboksie i w wejściu użytkownika `nexus://`
   (wzorzec Brave `brave://`, Edge `edge://`).

## Decyzja

Wariant 2:
- `URLFixerUpper` i `AutocompleteInput` przepisują wejście `nexus://X` na `chrome://X`
  (`components/url_formatter/url_fixer.cc`),
- `LocationBarModelImpl`/`ChromeLocationBarModelDelegate` wyświetla `chrome://` jako `nexus://`
  (`components/omnibox/browser/location_bar_model_impl.cc`),
- schemat `nexus` rejestrowany jako `kSecureSchemes`/`kNoAccessSchemes` identycznie jak `chrome`,
- własne strony Nexus używają hostów bez kolizji z upstreamem: `assistant`, `cloud`, `collections`,
  `workspaces`, `nexus-account`.

## Konsekwencje

- Dobre: zerowa zmiana semantyki bezpieczeństwa WebUI, zgodność z testami upstreamu i rozszerzeniami.
- Złe: rozszerzenia widzą `chrome://` w `tabs.Tab.url` — identycznie jak w Edge i Brave.
