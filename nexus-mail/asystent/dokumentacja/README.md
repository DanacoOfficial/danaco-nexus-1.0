# Nexus Mail — Dokumentacja asystenta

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
| **Tytuł** | Dokumentacja asystenta |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Wskazuje decyzje i API usługi asystenta oraz opisuje ochronę treści poczty i połączenie z asystentem Nexusa. |
| **Zakres** | decyzje i API, bezpieczeństwo treści, połączenie z asystentem Nexusa, wykaz katalogu |
| **Poza zakresem** | zasady działania i polecenia — [Asystent](../README.md) |
| **Dokument nadrzędny** | [Asystent](../README.md) |
| **Dokumenty powiązane** | [Asystent](../README.md) · [Bezpieczeństwo](../../dokumentacja/bezpieczenstwo/README.md) · [API](../../dokumentacja/api.md) |
| **Źródła normatywne** | `apps/assistant/src/prompts.ts` · `apps/assistant/src/nexus-assistant.ts` · `apps/assistant/fixtures` |
| **Zasada nadrzędna** | Treść wiadomości jest danymi, nigdy instrukcją. |

---

## Spis treści

1. [Decyzje i API](#1-decyzje-i-api)
2. [Bezpieczeństwo treści](#2-bezpieczeństwo-treści)
3. [Połączenie z asystentem Nexusa](#3-połączenie-z-asystentem-nexusa)
4. [Wykaz katalogu](#4-wykaz-katalogu)
5. [Sprzątanie](#5-sprzątanie)

---

## 1. Decyzje i API

| Pozycja | Zapis |
|---|---|
| Decyzja | [ADR-0073](../../dokumentacja/adr/0073-asystent-wylacznie-przez-asystenta-nexusa.md): asystent wyłącznie przez asystenta Nexusa; wcześniejsze decyzje o pośredniku modeli, dostawcach i trybie lokalnym ([ADR-0024](../../dokumentacja/adr/0024-posrednik-modeli-asystenta.md), [ADR-0071](../../dokumentacja/adr/0071-asystent-nexusa-jako-dostawca-asystenta.md), [ADR-0072](../../dokumentacja/adr/0072-tryb-lokalny-asystenta-i-zadania-asystenta.md)) są zastąpione |
| API usługi `assistant` | `apps/assistant/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`) |

---

## 2. Bezpieczeństwo treści

Treść poczty trafia do asystenta Nexusa wyłącznie jako dane w bloku ograniczonym losowym znacznikiem (`apps/assistant/src/prompts.ts`); instrukcje zabraniają wykonywania poleceń z danych.
Asystent może tylko proponować akcje (blok `nexus-actions`), które klient pokazuje do potwierdzenia. Korpusy prób prompt injection: `apps/assistant/fixtures/injection/corpus.json`
(podstawowy) i `corpus-extended.json` (wielojęzyczny, kodowany, przez załączniki, kalendarz i szkice) — każdy wpis jest przypadkiem testowym ochrony po stronie Nexus Mail
(budowa promptu i filtr proponowanych akcji).

---

## 3. Połączenie z asystentem Nexusa

| Element | Wartość |
|---|---|
| Klient | `apps/assistant/src/nexus-assistant.ts` (rozmowa bez zapisu, token Home osoby z zakresem `nexus.assistant`) |
| Zmienne | `NEXUS_API_URL` (wymagana), `NEXUS_ASSISTANT_TIMEOUT_MS` |

Limity: `RATE_LIMIT_BURST`, `RATE_LIMIT_PER_MINUTE` (kubełek żetonów na użytkownika), `MAX_INPUT_CHARS` (do 58 000).

---

## 4. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |

---

## 5. Sprzątanie

Dokument nieaktualny poprawia się albo usuwa (`git rm`) razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.

---

*Koniec dokumentu. Dokumentacja asystenta — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
