<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0024-proxy-models-assistant.md -->
<!-- Responsibility:   Documents 0024-proxy-models-assistant.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0024: Uwierzytelnianie asystenta i treść poczty jako dane (pierwotnie: proxy modeli)

- Status: przyjęta; tokeny wywołujących to tokeny Nexus Home (ADR-0031); proxy modeli, dostawcy i tryb lokalny (punkty 1, 2 i 6) zastąpione przez ADR-0073 — asystent odpowiada wyłącznie przez asystenta Nexusa (po ADR-0071 i ADR-0072)
- Data: 2026-09-30
- Faza: asystent (w UI „Nexus”, w kodzie `assistant`, ADR-0012 i ADR-0073)

## Kontekst

Faza asystenta pierwotnie wymagała proxy do wielu dostawców modeli (OpenAI, Anthropic, Gemini, OpenRouter, Ollama) ze streamingiem,
limitami i przełączaniem awaryjnym. Decyzja właściciela z 11.10.2026 (ADR-0073) wykreśliła proxy z wieloma dostawcami
i tryb lokalny: asystent korzysta wyłącznie z asystenta Nexusa. Asystent przetwarza treść wiadomości, więc musi: działać
tylko na jawne żądanie użytkownika, nie wysyłać treści szyfrowanych E2E poza urządzenie oraz odpierać prompt injection
zawarte w poczcie.

Webmail trzyma tokeny po stronie serwera (BFF, ADR-0021); aplikacje natywne mają własne tokeny Bearer
(faza klientów desktop i mobile, klient `nexus-mobile`).

## Decyzje

1. ~~Pakiet proxy bez frameworka z adapterami dostawców.~~ Zastąpione przez ADR-0073: pakiet `model-gateway` i jego
   adaptery usunięte; zostaje klient asystenta Nexusa w usłudze `assistant` (`nexus-assistant.ts`).
2. ~~Proxy z łańcuchem dostawców i przełączaniem.~~ Zastąpione przez ADR-0073: jedno źródło odpowiedzi. Limity per
   użytkownik: kubełek żetonów na żądania (bez zmian).
3. **Usługa `apps/assistant` (NestJS, 127.0.0.1:13003)** — serwer zasobów OIDC: weryfikuje tokeny Nexus
   Accounts przez JWKS (`jose`, jak `access-token.ts` płaszczyzny sterowania), odbiorca = adres zasobu
   asystenta. Odpowiedzi strumieniowe jako `text/event-stream`, błędy RFC 9457, logi bez treści wiadomości.
4. **Topologia** — webmail woła asystenta przez BFF (trasa w tym samym originie, nagłówek CSRF, token
   dołącza serwer; przeglądarka nie widzi tokenu — spójnie z ADR-0021). Aplikacje natywne wołają
   asystenta bezpośrednio tokenem Bearer z zasobem asystenta.
5. **Treść jako dane** — polecenie systemowe zawiera wyłącznie instrukcje Nexus; treść poczty trafia do
   wiadomości użytkownika w ogranicznikach z losowym znacznikiem i z adnotacją, że to dane, nie polecenia.
   Asystent zwraca tekst albo propozycje akcji w ustalonym schemacie JSON; każdą akcję (wysłanie, przeniesienie,
   wydarzenie) wykonuje klient dopiero po potwierdzeniu użytkownika — asystent sam niczego nie wysyła.
   Korpus prób prompt injection jest częścią testów usługi.
6. **Prywatność** — asystent działa tylko na jawne żądanie z interfejsu; wiadomości zaszyfrowane E2E nie trafiają
   do usługi — klient przetwarza je lokalnie albo wcale. Wymuszanie trybu lokalnego (osoba, organizacja) zostało
   usunięte decyzją ADR-0073.

## Konsekwencje

- Asystent Nexusa jest jedynym źródłem odpowiedzi; jego dostępność i plan konta decydują o dostępności funkcji.
- BFF webmaila dostaje drugi zasób (asystent) w żądaniu autoryzacji; klient `nexus-mobile` również.
- Test E2E stosu używa atrapy API asystenta Nexusa (`aplikacja/tests/e2e/nexus-assistant-double.mjs`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
