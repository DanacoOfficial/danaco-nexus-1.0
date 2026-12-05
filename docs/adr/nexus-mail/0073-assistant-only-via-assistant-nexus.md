<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md -->
<!-- Responsibility:   Documents 0073-assistant-only-via-assistant-nexus.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0073: Asystent wyłącznie przez asystenta Nexusa — decyzja właściciela z 11.10.2026

- Status: przyjęta (decyzja właściciela)
- Data: 2026-10-11
- Zastępuje: ADR-0071 (proxy modeli zostaje dla Ollamy), ADR-0072 (reguła trybu lokalnego, część o regule prywatności; zadania i korpus prompt injection obowiązują dalej), ADR-0012 (nazwa „Copilot”)
- Aktualizuje: ADR-0024 (punkty 1, 2 i 6)
- Dotyczy: `asystent/`, `serwer/apps/control-plane`, `administracja/apps/admin-api`, `aplikacja/apps/web`, `aplikacja/apps/admin`, `infrastruktura/compose`

## Kontekst

ADR-0071 przeniósł asystenta na asystenta Nexusa, ale zostawił proxy modeli z Ollamą jako trybem lokalnym, a ADR-0072
dodał regułę trybu lokalnego osoby i organizacji. Właściciel zdecydował (11.10.2026):

1. asystent w Nexus Mail korzysta wyłącznie z asystenta Nexusa (token Home osoby z zakresem `nexus.assistant`);
   Ollama, tryb lokalny i wszystkie inne usługi pośredniczące oraz adaptery modeli (OpenAI, Anthropic, Gemini, OpenRouter, Ollama,
   własne proxy modeli) zostają usunięte;
2. w Nexus Mail nie ma nazwy „Copilot” ani „Nexus Mail Copilot”: asystentem jest po prostu Nexus. Identyfikator w kodzie
   zostaje `assistant`.

## Rozważone warianty

| Kryterium | A. Usługa `assistant` zostaje jako cienkie proxy | B. Webmail (BFF) woła asystenta Nexusa bezpośrednio |
|---|---|---|
| Budowa promptów z materiałem osób trzecich jako danymi, schemat i filtr proponowanych akcji, korpusy prompt injection | bez zmian, w jednym miejscu | trzeba przenieść do `aplikacja` i do klientów natywnych |
| Weryfikacja tokenu Home, limit żądań na osobę, limity rozmiaru | bez zmian | duplikacja w BFF i w aplikacjach natywnych |
| Klienty natywne (mobile, desktop) | wołają ten sam interfejs `/v1/assistant/:task` | każdy klient własna implementacja |
| Koszt zmiany | mały | duży, bez zysku dla użytkownika |

## Decyzja

Wybrany wariant: usługa `assistant` zostaje cienkim proxy. Usługa `asystent/apps/assistant` zostaje cienkim proxy do asystenta Nexusa; usunięty jest cały
pozostały mechanizm modeli.

### Usunięte

- pakiet `asystent/packages/model-gateway` (proxy, łańcuch dostawców, adapter Ollamy, ponawianie na następnym dostawcy,
  `restrictedTo`), katalog `asystent/packages` i `asystent/tests` (test integracyjny na żywej Ollamie), zależności
  i wpisy w `pnpm-lock.yaml`;
- zmienne `ASSISTANT_PROVIDERS`, `ASSISTANT_LOCAL_ONLY`, `OLLAMA_URL`, `OLLAMA_MODEL`, `MAX_OUTPUT_TOKENS`
  i `CONTROL_PLANE_URL` usługi `assistant`; `DANACO_NEXUS_1_API_URL` jest wymagana;
- polityka trybu lokalnego: `serwer/apps/control-plane/src/assistant-policy`, trasy `/v1/me/assistant-policy`
  i `/v1/organizations/{id}/assistant-policy`, migracja `0009_assistant_local_only` (nigdy nie weszła do wydania, więc
  nie ma migracji wycofującej), trasy `organizations/:org/assistant-policy` w `admin-api`, formularz w portalu
  administratora, sekcja ustawień asystenta w webmailu i jej klient `assistant-policy`, wpisy proxy;
- Ollama w `infrastruktura/compose/compose.assistant.yaml` i `compose.host-assistant.yaml`, port 11434 w `CLAUDE.md`;
- pole `provider` i `localOnly` w zdarzeniu `start` strumienia asystenta (teraz `start` ma puste dane) oraz komunikat
  „odpowiedź przygotował model lokalny”.

### Zostaje

- `NexusAssistantClient` (`asystent/apps/assistant/src/nexus-assistant.ts`): zwykła rozmowa konta (zapisywana, ADR-0112),
  treść poczty w polu `kontekst_strony`;
- budowa promptów, schemat i filtr proponowanych akcji (`prompts.ts`), limit żądań, weryfikacja tokenu Home;
- korpusy prompt injection (`apps/assistant/fixtures/injection`): nadal chronią Nexus Mail przed wykonaniem poleceń
  zawartych w poczcie (treść jako dane w bloku z losowym znacznikiem, akcje tylko po potwierdzeniu); nie służą już do
  oceny modeli lokalnych;
- wszystkie zadania z ADR-0072: pytania do skrzynki, ton, tłumaczenie, szybkie odpowiedzi, klasyfikacja, kalendarz
  i zadania z potwierdzaniem akcji, pomoc w redaktorze.

### Połączenie Maila z asystentem Nexusa

Przeglądarka prowadzi do BFF webmaila (`/api/assistant/:task`, nagłówek CSRF, token dołącza serwer) prowadzi do usługa `assistant`
(`POST /v1/assistant/:task`, token Home z zakresami `nexus.mail` i `nexus.assistant`) prowadzi do API Nexusa (`/api/conversations`,
`/api/conversations/{id}/messages`, `/api/runs/{id}/events`) tym samym tokenem. Token bez zakresu `nexus.assistant`
kończy się odpowiedzią 403 `assistant-sign-in-required` przed wywołaniem Nexusa; 402 Nexusa to `plan-required`, pozostałe
błędy Nexusa to 503 `assistant-unavailable`.

### Nazwa

W interfejsie (webmail, panel asystenta, Account Center, portal administratora) i w dokumentach asystent nazywa się
„Nexus” („Zapytaj Nexusa”, panel „Nexus”). Klucz i18n `assistant` ma wartość „Nexus”. Badanie zdolności rejestrowej znaku
„Copilot” (`blokady.md`) przestaje być potrzebne.

## Konsekwencje

- Treść wiadomości, o które osoba prosi asystenta, trafia zawsze do asystenta Nexusa; nie ma trybu, w którym zostaje na
  serwerze poczty. Osoba i organizacja nie mogą tego ograniczyć w Nexus Mail; wymaganie prywatności należy do polityki
  samego Nexusa.
- Bez zakresu `nexus.assistant` w sesji asystent jest niedostępny; sesje sprzed zmiany wymagają ponownego logowania.
- E2E stosu (`aplikacja/tests/e2e/stack.sh`) uruchamia atrapę API asystenta Nexusa zamiast Ollamy.
- Blokada wysyłania treści szyfrowanych E2E poza urządzenie pozostaje.
- Repozytoria i gałęzie, które odwołują się do usuniętych elementów, poprawia się przy scaleniu (lista w raporcie zadania).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
