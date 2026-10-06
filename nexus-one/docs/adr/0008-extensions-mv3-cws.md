---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0008. Rozszerzenia: pełna zgodność z Manifest V3 i instalacja z Chrome Web Store

## Kontekst i problem

Użytkownicy oczekują rozszerzeń z Chrome Web Store (CWS). Chromium obsługuje MV3 natywnie
(`extensions/`, `chrome/browser/extensions/`). Usuwanie usług Google (ADR-0010) nie może wyłączyć CWS.

## Decyzja

- System rozszerzeń Chromium pozostaje bez zmian funkcjonalnych.
- Adres aktualizacji rozszerzeń (`extension_urls::GetWebstoreUpdateUrl`,
  `https://clients2.google.com/service/update2/crx`) i strona sklepu pozostają — to jedyna
  dozwolona komunikacja z Google, uruchamiana tylko przy instalacji/aktualizacji rozszerzenia.
- Instalacja z `chromewebstore.google.com` działa przez `webstorePrivate` API — dozwolone dla domeny CWS.
- Weryfikacja: test E2E (`nexus/test/e2e/extension_install_test.py`, Chrome DevTools Protocol) instaluje
  rozszerzenie z pliku CRX pobranego z CWS i sprawdza działanie service workera MV3.

## Konsekwencje

- Dobre: pełna zgodność z ekosystemem rozszerzeń.
- Złe: pobranie rozszerzenia kontaktuje serwer Google — opisane w polityce prywatności;
  przedsiębiorstwa mogą wskazać własny serwer przez politykę `ExtensionInstallSources`/`ExtensionSettings`.
