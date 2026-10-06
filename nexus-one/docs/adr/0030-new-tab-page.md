# ADR-0030: Strona nowej karty Nexus One

- Status: zaakceptowana
- Data: 2026-09-30
- Powiązane: ADR-0002 (Views + WebUI), ADR-0010 (bez usług Google), ADR-0026 (WebUI Nexus), F9

## Kontekst

Upstream `chrome://new-tab-page` korzysta z usług Google (moduły, doodle, OneGoogleBar, szablony tła),
a przy wyszukiwarce innej niż Google Chromium i tak pokazuje „third-party NTP” z domyślnego silnika.
Zlecenie wymaga widoków New Tab i Home spójnych z Nexus Design System.

## Rozważone opcje

1. Upstream NTP z wyłączonymi modułami — dalej wymaga łatek w wielu miejscach i zostaje zależny od
   kodu Google (OneGoogleBar, moduły).
2. Nadpisanie przez rozszerzenie (`chrome_url_overrides`) — widoczne jako rozszerzenie, słabsza
   integracja z przeglądarką.
3. Własna strona WebUI `chrome://nexus-newtab` (Lit + DS, jak panele) ustawiona jako
   `chrome://newtab` przez łatkę mapowania NTP.

## Decyzja

Opcja 3. Strona w `webui/src/pages/newtab`: pole wyszukiwania (domyślny silnik, zapytanie wysyłane jak
z omniboxa), skróty (najczęściej odwiedzane z `TopSites`), Workspaces, ostatnie kolekcje, wejście do
asystenta. Dane przez ten sam most (`NexusBridgeHandler`) rozszerzony o `topSites` i `search`. Home =
nowa karta.

## Konsekwencje

- Łatka zmienia URL NTP dla profili (`search::GetNewTabPageURL`) na stronę Nexus.
- Testy: Vitest + axe dla strony, `browser_tests` sprawdzający, że nowa karta otwiera stronę Nexus.
