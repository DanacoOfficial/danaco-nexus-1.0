# ADR-0035: Dostęp paneli WebUI Nexus do sieci

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
Panele Cloud i asystenta (ADR-0026) wołają usługi Nexus przez `fetch` ze strony `chrome://…`.
Chromium domyślnie nie pozwala procesom WebUI na żądania sieciowe: żądanie `http(s)` trafia do
fabryki `chrome://` (`WebUIURLLoaderFactory`), która zgłasza „bad Mojo message: Incorrect scheme”
i przeglądarka zabija renderer panelu. Testy `browser_tests` tego nie wykryły (panele nie wysyłały
w nich żądań); wykrył to E2E F14 z prawdziwą przeglądarką — panel asystenta ginął po wysłaniu
pytania. Chromium ma na takie przypadki listę wyjątków
`ChromeWebUIControllerFactory::IsWebUIAllowedToMakeNetworkRequests`.

## Decyzja
- Wyjątek dostają wyłącznie `chrome://nexus-cloud.top-chrome` i
  `chrome://nexus-assistant.top-chrome` (`nexus::IsNexusWebUIAllowedToMakeNetworkRequests`,
  łatka 040). Pozostałe strony Nexus (kolekcje, notatki, historia, nowa karta, powitalna,
  ustawienia) korzystają tylko z mostu i nie mają dostępu do sieci.
- Zakres żądań ogranicza CSP stron: `connect-src 'self'` + API usług z konfiguracji
  (ADR-0034, `CspSourceFor`) + lokalny model `http://127.0.0.1:11434`; tokeny dostają z mostu per
  usługa (`nexus.cloud`, `nexus.assistant`).

## Konsekwencje
- Panele działają w przeglądarce z prawdziwymi usługami (dowód: E2E panelu asystenta).
- Proces panelu może łączyć się z siecią; kompromitacja renderera panelu daje dostęp do tego, na
  co pozwala CSP i token usługi — tak samo jak w portalu tej usługi. Wpis w modelu zagrożeń.
- Test `OnlyServicePanelsMayUseTheNetwork` pilnuje, by lista się nie rozrosła.

## Uzupełnienie 2026-10-01 (ADR-0042)
Strona nowej karty `chrome://nexus-newtab` dołącza do listy: odpowiada na pytania przez API
asystenta bez otwierania panelu. Zakres celów nadal ogranicza `connect-src`; test nazywa się teraz
`OnlyServicePagesMayUseTheNetwork`.
