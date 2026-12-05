<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0071-assistant-nexus-as-provider-assistant.md -->
<!-- Responsibility:   Documents 0071-assistant-nexus-as-provider-assistant.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0071: Asystent korzysta z asystenta Nexusa, proxy modeli zostaje dla trybu lokalnego

- Uwaga: rozmowy incognito i ich kasowanie zastąpił ADR-0112 (rozmowy poczty są zapisywane jak w Nexusie).
- Status: zastąpiona przez ADR-0073 (11.10.2026): proxy modeli i Ollama usunięte, asystent wyłącznie przez asystenta Nexusa
- Data: 2026-10-11
- Zmienia: ADR-0024 (punkt 1 i 6: dostawcy modeli oraz tryb lokalny); reszta ADR-0024 obowiązuje
- Spełnia: wymóg ADR-0043 repozytorium Nexus One („ten sam asystent we wszystkich aplikacjach”)
- Dotyczy: `asystent/`, `aplikacja/apps/web`, `infrastruktura/compose`

## Kontekst

ADR-0043 (właściciel, 1.10.2026): użytkownik zakłada konto Nexus i ma wszystkie aplikacje spięte — ta sama chmura,
ten sam asystent. Nexus Mail miał własnego proxy modeli (OpenAI, Anthropic, Gemini, OpenRouter, Ollama) z kluczami
dostawców, poza stosem hosta i bez łączności z asystentem Nexusa. To drugi asystent, z osobnymi kluczami,
kosztami, historią i polityką prywatności, a treść poczty szłaby do dostawców, z którymi Nexus nie ma umowy.

Asystent Nexusa (`danaco-nexus.pl`) przyjmuje token Home z zakresem `nexus.assistant` (odbiorca `nexus-api`):
rozmowy `/api/conversations`, wiadomość z polem `kontekst_strony` (przekazywanym agentowi jako dane, nie polecenia),
strumień zdarzeń `/api/runs/{id}/events`, rozmowy incognito bez zapisu historii, usuwanie rozmowy.

## Rozważone warianty

| Kryterium | A. Własne proxy z kluczami dostawców (stan) | B. Proxy jako opakowanie asystenta Nexusa + Ollama | C. BFF woła asystenta Nexusa bezpośrednio, bez usługi |
|---|---|---|---|
| Ten sam asystent co w Nexusie (ADR-0043) | nie | tak | tak |
| Klucze dostawców modeli w Nexus Mail | tak, cztery | brak | brak |
| Prompty, ochrona przed prompt injection, walidacja akcji w jednym miejscu | tak | tak (bez zmian) | trzeba przenieść do BFF (osobny workspace) |
| Tryb lokalny (model na serwerze) | tak | tak, jako dostawca `ollama` | brak |
| Egzekwowanie reguł prywatności po stronie serwera | tak | tak | w BFF |
| Koszt zmiany | — | średni | duży (duplikacja promptów) |

## Decyzja

Wybrany wariant: proxy jako opakowanie asystenta Nexusa wraz z Ollamą.

- Adaptery OpenAI, OpenRouter, Anthropic i Gemini są wycofane razem z konfiguracją kluczy. `asystent/packages/model-gateway`
  zawiera `NexusAdapter` i `OllamaAdapter`; łańcuch domyślny `nexus,ollama`.
- `NexusAdapter` działa tokenem Home osoby (zakres `nexus.assistant`), przekazanym przez BFF: każde żądanie to
  rozmowa **incognito** (Nexus nie zapisuje historii ani wiedzy), treść poczty idzie w `kontekst_strony`, rozmowa jest
  kasowana po odpowiedzi (a jeśli kasowanie się nie uda, wygasa po 120 minutach — zdarzenie `nexus-conversation-not-deleted`).
  401, 402 i 403 przerywają łańcuch (komunikat „zaloguj się ponownie”, „plan nie obejmuje asystenta”); 429 i błędy
  serwera pozwalają przejść do Ollamy, czyli do modelu bardziej prywatnego.
- Webmail prosi Home o zakres `nexus.assistant` przy logowaniu, gdy wdrożenie ma asystenta (`ASSISTANT_URL`). Sesje
  utworzone wcześniej dostają 403 `assistant-sign-in-required` i komunikat o ponownym zalogowaniu.
- Reguły: każdy tekst osób trzecich (wiadomości, załączniki, wpisy kalendarza, zadania, szkice) idzie w jednym bloku
  `DATA-<losowy>`…`END-<losowy>`, znaczniki w treści są usuwane; model proponuje akcje w bloku ```nexus-actions```,
  walidowanym schematem — nieznane rodzaje, odwołania do wydarzeń i kategorii spoza żądania są odrzucane, a każda
  propozycja ma `requiresConfirmation: true`; klient niczego nie zmienia bez potwierdzenia osoby.
- Usunięcie `ONE/asystent` i `ONE/chmura` (wycofane usługi NestJS) należy do repozytorium Nexus One i nie jest
  częścią tej zmiany.

## Konsekwencje

- Wymaga w Nexus Home zgody klienta `nexus-mail-web` (i mobile) na zakres `nexus.assistant` oraz tego, że token
  z zakresami `nexus.mail nexus.assistant` ma obu odbiorców (`aud` jako lista) albo osobnego tokenu dla `nexus-api`
  (`resource=nexus-api`). Jeśli Home wyda odbiorcę wyłącznie dla jednego zasobu, trzeba dodać w BFF drugą wymianę
  tokenu — `docs/architecture/nexus/blokady.md`.
- Agent Nexusa ma własne narzędzia: rozmowa incognito ogranicza zapis wiedzy, ale nie wyłącza narzędzi po stronie Nexusa.
  Treść wiadomości w `kontekst_strony` jest oznaczona jako dane; ryzyko pozostaje po stronie asystenta Nexusa i jest
  osłonięte potwierdzaniem akcji w Nexus Mail.
- Limity: do 55 000 znaków materiału na żądanie (API Nexusa przyjmuje 60 000 w kontekście strony), 20 żądań na minutę
  na osobę.
- Blokada wysyłania treści szyfrowanych E2E do zewnętrznych dostawców czeka na S/MIME i OpenPGP.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
