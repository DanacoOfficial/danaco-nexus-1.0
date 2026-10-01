# ADR-0049: „@nexus” w pasku adresu zamiast „@gemini”

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
Makieta okna (ADR-0042) ma w pasku adresu „Zapytaj Nexus albo wpisz adres”. Chromium ma pakiet
startowy słów kluczowych (`@bookmarks`, `@history`, `@tabs`, `@gemini`…) z gotowym interfejsem
„Zapytaj <nazwa>” dla wpisów do zadawania pytań; wpis `@gemini` otwierał usługę Google, czego
Nexus One nie chce (ADR-0010).

## Decyzja
- Wpis `@gemini` pakietu startowego staje się `@nexus` (łatka 170): nazwa „Nexus”, adres
  `chrome://nexus-newtab/?ask={searchTerms}`. Pasek adresu pokazuje „@nexus – Zapytaj Nexus”,
  a po wyborze — „Zapytaj Nexus” przed polem.
- Nowa karta z `?ask=` od razu zadaje pytanie asystentowi Nexusa (ta sama rozmowa co w polu
  nowej karty) i usuwa parametr z adresu, żeby odświeżenie nie pytało ponownie.
- Wersja danych pakietu startowego 14 (także pierwsza zgodna), więc istniejące profile dostają
  `@nexus` zamiast zapisanego `@gemini`.
- Domyślna wyszukiwarka zostaje DuckDuckGo: tekst bez `@nexus` szuka w sieci.

## Konsekwencje
- Pytanie do Nexusa z paska adresu bez nowego dostawcy podpowiedzi; łatka dotyka trzech plików.
- Ikona wpisu to upstreamowa ikona „iskry” Gemini — do podmiany na znak Nexusa w kolejnym kroku.

## Uzupełnienie 1.10.2026 (łatka 190, gałąź `feat/omnibox-ask`)
- Makieta ma w pustym pasku „Zapytaj Nexus albo wpisz adres”. Pasek mówi „Zapytaj Nexus, szukaj
  w <wyszukiwarka> albo wpisz adres” (`IDS_NEXUS_OMNIBOX_PLACEHOLDER`, `omnibox_placeholder_util.cc`),
  bo Enter nadal szuka w domyślnej wyszukiwarce.
- Do każdego wpisanego pytania (nie adresu, nie `@…`, nie pole wyszukiwania nowej karty upstream)
  `FeaturedSearchProvider` dodaje wiersz „<pytanie> – Zapytaj Nexus” (typ wyszukiwania ze słowem
  kluczowym `@nexus`, opis z `IDS_AUTOCOMPLETE_ASK_DESCRIPTION`) z trafnością 450 — pod domyślnym
  wyszukiwaniem i historią, nigdy domyślny. Bez nowego typu dostawcy (`AutocompleteProvider::Type`
  i metryki bez zmian).
