<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0025-assistant-gateway.md -->
<!-- Responsibility:   Documents 0025-assistant-gateway.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Proxy modeli asystenta (zastąpione)

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Proxy modeli asystenta (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) (2026-10-01): usługa wycofana |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje decyzje projektowe wycofanego proxy modeli asystenta jako materiał historyczny. |
| **Zakres** | adaptery dostawców, fallback, strumień zdarzeń, limity i kolejka, klucze użytkowników, treść stron i dokumentów, testy |
| **Poza zakresem** | obecny asystent — [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) i [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) · [Identyfikatory techniczne asystenta](0009-assistant-naming.md) |
| **Źródła normatywne** | historia gałęzi repozytorium (usługa asystenta usunięta 2026-10-11) |
| **Zasada nadrzędna** | Modele i ich dostawców wybiera Nexus; przeglądarka nie ma proxy modeli, własnych kluczy dostawców ani trybu lokalnego. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Zasady projektowe wycofanego proxy](#2-zasady-projektowe-wycofanego-proxy)
3. [Testy](#3-testy)
4. [Co zastąpiło decyzję](#4-co-zastąpiło-decyzję)

---

## 1. Kontekst

Pierwotne wymagania asystenta obejmowały proxy do pięciu dostawców (OpenAI, Anthropic, Gemini, Ollama, OpenRouter),
klucze serwerowe i klucze użytkowników, strumieniowanie, zadania na treści strony i dokumentach, limity, kolejkowanie,
przekroczenia czasu, przełączanie między modelami oraz tryb lokalny (Ollama na urządzeniu bez ruchu poza nie).

---

## 2. Zasady projektowe wycofanego proxy

| Obszar | Zasada |
|---|---|
| Adaptery | jeden izomorficzny pakiet `@nexus/assistant-adapters` z interfejsem `Adapter { listModels, stream }`, tylko `fetch` i Web Streams; zdarzenia znormalizowane do `delta` i `done` z przyczyną zakończenia i zużyciem tokenów; błędy dostawców w jednej taksonomii z flagą `retryable` |
| Przełączanie modeli | tylko przy błędzie `retryable` przed pierwszym fragmentem tekstu; po pierwszym fragmencie błąd kończy strumień zdarzeniem `error`; modele z kluczy użytkownika bez przełączania |
| Strumień | `text/event-stream` ze zdarzeniami `meta`, `delta`, `error`, `done`; błędy przed otwarciem strumienia jako RFC 9457; sygnał `: keep-alive` co 15 sekund |
| Limity i kolejka | limit żądań na minutę według planu (okno przesuwne w Valkey), miesięczny limit tokenów modeli hostowanych, współbieżność globalna i na konto z licznikami Lua, przekroczenie czasu oczekiwania w kolejce kończy się kodem 429 |
| Klucze użytkowników | szyfrowane AES-256-GCM z kluczem KEK, widoczna tylko etykieta i cztery ostatnie znaki, adresy dostawców wyłącznie z konfiguracji wdrożenia (ochrona przed SSRF), klucz sprawdzany zapytaniem o listę modeli przed zapisem |
| Treść stron i dokumentów | zadania (podsumowanie, tłumaczenie, wyjaśnienie) nie trafiają do historii; treść w bloku `<content>` z instrukcją traktowania jej jako danych, przycięta do 120 000 znaków; dokumenty PDF (do 300 stron), DOCX, TXT i MD do 20 MiB |

---

## 3. Testy

- Strumień Ollamy był nagrany z Ollama 0.12.3; strumienie pozostałych dostawców zbudowano z publicznej dokumentacji, bo
  środowisko nie miało kluczy komercyjnych, i po ich dostarczeniu należało je nagrać ponownie.
- Testy integracyjne korzystały z PostgreSQL, Valkey i Ollamy w kontenerach z odpowiedziami ograniczonymi do 16 tokenów.

---

## 4. Co zastąpiło decyzję

Asystent przeglądarki to rozmowy aplikacji Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)).
Przeglądarka nie udostępnia wyboru modelu, bo API Nexusa go nie ma ([Asystent w przeglądarce](0054-assistant-models-documents-plan.md)).

---

*Koniec dokumentu. Proxy modeli asystenta (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
