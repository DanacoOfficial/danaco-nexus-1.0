# ADR-0024: Brama modeli i uwierzytelnianie asystenta

- Status: przyjęta; tokeny wywołujących to tokeny Nexus Home (ADR-0031); dostawcy modeli i tryb lokalny (punkty 1 i 6) zmienione przez ADR-0071 i ADR-0072
- Data: 2026-09-30
- Faza: F12 (asystent — w UI „Copilot”, w kodzie `assistant`, ADR-0012)

## Kontekst

F12 wymaga bramy do wielu dostawców modeli (OpenAI, Anthropic, Gemini, OpenRouter, Ollama), w której nowy
dostawca to nowy adapter, ze streamingiem, limitami i przełączaniem awaryjnym. Asystent przetwarza treść
wiadomości, więc musi: działać tylko na jawne żądanie użytkownika, umieć pracować lokalnie (Ollama), nie
wysyłać treści szyfrowanych E2E poza urządzenie oraz odpierać prompt injection zawarte w poczcie.

Webmail trzyma tokeny po stronie serwera (BFF, ADR-0021); aplikacje natywne mają własne tokeny Bearer
(F11, klient `nexus-mobile`).

## Decyzje

1. **Pakiet bramy bez frameworka** — `asystent/packages/model-gateway`: interfejs
   `ProviderAdapter.stream(request) → AsyncIterable<Chunk>`, znormalizowane fragmenty (`text`, `usage`,
   `done`). Adaptery: OpenAI Chat Completions (SSE), Anthropic Messages (SSE), Gemini
   `streamGenerateContent?alt=sse`, Ollama `/api/chat` (NDJSON). OpenRouter to adapter OpenAI z innym
   adresem bazowym — bez osobnej kopii protokołu. Sekrety dostawców wskazywane nazwą zmiennej
   środowiskowej (jak `client_secret_env` w Nexus Accounts).
2. **Brama** — łańcuch dostawców w kolejności z konfiguracji; przełączenie na następnego tylko przed
   wysłaniem pierwszego fragmentu (po rozpoczęciu streamu błąd przerywa odpowiedź, bez sklejania dwóch
   modeli). Limity per użytkownik: kubełek żetonów na żądania.
3. **Usługa `apps/assistant` (NestJS, 127.0.0.1:13003)** — serwer zasobów OIDC: weryfikuje tokeny Nexus
   Accounts przez JWKS (`jose`, jak `access-token.ts` płaszczyzny sterowania), odbiorca = adres zasobu
   asystenta. Odpowiedzi strumieniowe jako `text/event-stream`, błędy RFC 9457, logi bez treści wiadomości.
4. **Topologia** — webmail woła asystenta przez BFF (trasa w tym samym originie, nagłówek CSRF, token
   dołącza serwer; przeglądarka nie widzi tokenu — spójnie z ADR-0021). Aplikacje natywne wołają
   asystenta bezpośrednio tokenem Bearer z zasobem asystenta.
5. **Treść jako dane** — polecenie systemowe zawiera wyłącznie instrukcje Nexus; treść poczty trafia do
   wiadomości użytkownika w ogranicznikach z losowym znacznikiem i z adnotacją, że to dane, nie polecenia.
   Model zwraca tekst albo propozycje akcji w ustalonym schemacie JSON; każdą akcję (wysłanie, przeniesienie,
   wydarzenie) wykonuje klient dopiero po potwierdzeniu użytkownika — asystent sam niczego nie wysyła.
   Korpus prób prompt injection jest częścią testów pakietu.
6. **Prywatność** — asystent działa tylko na jawne żądanie z interfejsu; organizacja może wymusić tryb
   lokalny (tylko Ollama); wiadomości zaszyfrowane E2E nie trafiają do usługi — klient przetwarza je
   lokalnie albo wcale.

## Konsekwencje

- Nowy dostawca = nowy plik adaptera z testem kontraktu na zapisanych fragmentach strumienia.
- BFF webmaila dostaje drugi zasób (asystent) w żądaniu autoryzacji; klient `nexus-mobile` również.
- Test bramki F12 na żywej Ollamie (kontener `nexus-mail-ollama`, 127.0.0.1:11434, dane w `/danaco-nexus/danaco-cache/ollama`).
