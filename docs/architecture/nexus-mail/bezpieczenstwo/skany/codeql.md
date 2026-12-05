# Nexus Mail — Skan CodeQL

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Skan CodeQL |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu CodeQL z 2026-09-30 i ocenę każdego alertu. |
| **Zakres** | zestaw javascript-security-extended, 19 alertów, ocena i działanie |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | logi skanu poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Data: 2026-09-30. Zestaw `javascript-security-extended` na wszystkich sześciu repozytoriach
(logi: `logs/security/codeql/`, podsumowanie `summary-all.log`). 19 alertów; poniżej ocena
każdego. Po poprawkach nie zostaje żaden alert High/Critical możliwy do wykorzystania.

| Reguła | Miejsce | Ocena | Działanie |
|---|---|---|---|
| js/request-forgery (9.1) | `aplikacja/apps/web/src/server/image-proxy.ts` | Zamierzone pobieranie obrazów z wiadomości (ADR-0020) z blokadą sieci prywatnych. **Realne ryzyko rezydualne**: DNS rebinding między sprawdzeniem adresu a połączeniem. | **Poprawione**: połączenie idzie przez agenta undici z `guardedLookup` — gniazdo łączy się tylko z adresem sprawdzonym w chwili połączenia. Testy `guardedLookup (DNS rebinding)`. |
| js/reflected-xss (7.8) | `asystent/apps/assistant/src/problem.ts` | Odpowiedź to JSON `application/problem+json`; `instance` odbija ścieżkę żądania. Przeglądarka nie renderuje go jako HTML. | Zabezpieczenie: nagłówek `X-Content-Type-Options: nosniff`. |
| js/user-controlled-bypass (7.8) ×3 | control-plane `service-auth.ts`, assistant `assistant.controller.ts`, admin-api `portal.controller.ts` | Fałszywie dodatnie: warunek zależy od obecności nagłówka `Authorization`, ale decyzję podejmuje kryptograficzna weryfikacja tokenu (JWKS, `aud`, `iss`, zakres). Brak nagłówka = 401. | Brak. |
| js/remote-property-injection (7.5) | `serwer/packages/stalwart-client/src/client.ts` `update` | `{ [id]: patch }` — klucz obliczany w literale tworzy własną właściwość (także dla `__proto__`); identyfikatory pochodzą z uwierzytelnionej płaszczyzny sterowania i trafiają do JMAP Stalwarta, który je waliduje. | Brak. |
| js/polynomial-redos (7.5) — dane od użytkownika | `packages/domain/src/compose.ts` (3), `sieve.ts`, `model-gateway/src/prompts.ts` | Realne (kwadratowe): walidator adresu z nakładającymi się klasami, `^(.*?)<([^>]+)>$`, `\s*(\[\d+\])?\s*` w temacie (temat pochodzi z obcej wiadomości), `\s*\n` w odpowiedzi modelu. | **Poprawione**: jednoznaczne wyrażenia, parsowanie `Nazwa <adres>` przez `lastIndexOf`. Test „hostile input” (50 000 znaków < 1 s). |
| js/polynomial-redos (7.5) — konfiguracja | `/\/+$/` w `bff/oidc.ts`, `bff/auth.ts` (2), `stalwart-client/transport.ts` (2), `dns-zone/verify.ts` | Wejście to adresy z konfiguracji (issuer, `PUBLIC_URL`, bazowy URL) albo stałe ścieżki API — nie dane od atakującego. | Brak. |
| js/polynomial-redos (7.5) | `packages/domain/src/search.ts` `TOKEN` | Wyrażenie globalne konsumuje całe słowo; zapytanie wpisuje sam użytkownik w swojej przeglądarce. | Brak. |
| js/file-access-to-http (6.5) | `serwer/tests/integration/jmap.test.ts` | Kod testowy. | Brak. |

---

*Koniec dokumentu. Skan CodeQL — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
