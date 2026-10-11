# ADR-0025: Brama modeli asystenta — adaptery, fallback, strumień SSE, klucze użytkowników

- Status: zastąpiona przez ADR-0043 (2026-10-01) — usługa wycofana
- Data: 2026-09-30
- Dotyczy: `nexus-copilot` (moduł `assistant`, ADR-0009), WebUI przeglądarki (F9)

## Kontekst

PRD AI-01…AI-06 wymaga bramy do pięciu dostawców (OpenAI, Anthropic, Gemini, Ollama, OpenRouter),
kluczy serwerowych i kluczy użytkowników, strumieniowania SSE, zadań na treści strony i dokumentach,
limitów, kolejkowania, timeoutów i fallbacku między modelami, a także trybu lokalnego (Ollama na
urządzeniu, bez ruchu poza nie). Środowisko nie ma kluczy dostawców komercyjnych (`BLOCKERS.md`).

## Decyzje

### 1. Adaptery jako izomorficzny pakiet `@nexus/assistant-adapters`

Jeden interfejs `Adapter { listModels(signal), stream(request, signal): AsyncIterable<StreamEvent> }`,
wyłącznie `fetch` i Web Streams, bez zależności Node.js. Ten sam kod działa w bramie (NestJS) i w
WebUI przeglądarki, gdzie tryb lokalny woła Ollamę użytkownika bezpośrednio (AI-05) — bez drugiej
implementacji protokołów. Zdarzenia są znormalizowane do `delta` + jednego `done` z `finishReason`
(`stop|length|content_filter|other`) i `usage` (tokeny wejścia/wyjścia). Błędy dostawców mapowane na
jedną taksonomię `ProviderError.kind` (`unavailable`, `rate_limited`, `quota_exceeded`,
`unauthorized`, `model_not_found`, `bad_request`, `timeout`, `protocol`) z flagą `retryable`
i `retryAfterSeconds` z nagłówka `Retry-After`.

Alternatywy: SDK dostawców (`openai`, `@anthropic-ai/sdk`, `@google/genai`) — odrzucone: pięć
różnych modeli błędów i strumieni, zależności Node-only, większy rozmiar w WebUI; biblioteki
agregujące (Vercel AI SDK, LangChain) — odrzucone: duża powierzchnia, własne abstrakcje nieprzydatne
tutaj, tempo zmian API.

### 2. Fallback tylko przed pierwszym fragmentem tekstu

Modele serwerowe mają kolejność z `ASSISTANT_SERVER_MODELS`. Żądany model idzie pierwszy, pozostałe
za nim. Przełączenie na kolejny model następuje wyłącznie przy błędzie `retryable` **zanim** do
klienta trafi jakakolwiek `delta`. Po pierwszej delcie błąd kończy strumień zdarzeniem `error`:
kontynuacja innym modelem zdublowałaby lub pomieszała treść. Częściowa odpowiedź jest zapisywana
w historii z `finishReason = error`. Modele z kluczy użytkownika nie mają fallbacku — użytkownik
wybrał konkretnego dostawcę i płaci za niego sam.

### 3. Strumień: `text/event-stream` ze zdarzeniami `meta`, `delta`, `error`, `done`

`meta` (dostawca, model, numer próby, `conversationId`) jest wysyłane przy każdej próbie, więc
klient widzi fallback. Błędy przed otwarciem strumienia (walidacja, limity, kolejka, nieznany model)
są zwykłymi odpowiedziami RFC 9457; błędy w trakcie — zdarzeniem `error` z kodem Problem Details
(`provider_unavailable`, `provider_rate_limited`, `provider_quota_exceeded`, `provider_key_invalid`,
`model_not_found`, `provider_bad_request`, `provider_timeout`, `provider_protocol_error`). Schemat
zdarzeń (`StreamEvent`) jest w kontrakcie OpenAPI 3.1. Komentarz `: keep-alive` co 15 s utrzymuje
połączenie przez proxy. Zamknięcie połączenia przez klienta przerywa żądanie do dostawcy
(`AbortSignal`), a odpowiedź zapisuje się z `finishReason = aborted`.

### 4. Limity i kolejka (AI-06)

- żądania na minutę wg planu (`assistantRequestsPerMinute`, limiter przesuwnego okna w Valkey),
- miesięczny limit tokenów modeli hostowanych (`assistantMonthlyTokens`); żądania na własnym kluczu
  nie zużywają limitu (liczone osobno jako `ownKeyTokens`),
- współbieżność: globalna i na konto, liczniki w Valkey (skrypt Lua, wygasanie po 2× timeout, więc
  awaria repliki nie blokuje slotów na stałe); żądanie czeka na slot do `ASSISTANT_QUEUE_WAIT_MS`,
  potem 429 `queue_timeout` z `Retry-After`,
- timeout jednej próby `ASSISTANT_TIMEOUT_MS`, limit tokenów odpowiedzi `ASSISTANT_MAX_OUTPUT_TOKENS`.

### 5. Klucze użytkowników

Szyfrowane `Keyring` (AES-256-GCM, KEK z rotacją, ADR-0015) z danymi powiązanymi
`assistant_provider_keys:<konto>:<dostawca>`. API zwraca tylko etykietę i cztery ostatnie znaki.
Klucz jest sprawdzany zapytaniem o listę modeli przed zapisem (błędny → 422, dostawca niedostępny →
502, nic nie zapisujemy). Adresy dostawców pochodzą wyłącznie z konfiguracji wdrożenia — użytkownik
nie może podać własnego URL (SSRF). Lista modeli klucza jest buforowana w Valkey przez 10 minut.
Nagłówki `x-api-key` i `x-goog-api-key` są maskowane w logach.

### 6. Treść stron i dokumentów

Zadania (`summarize`, `translate`, `explain`) i analiza dokumentów nie trafiają do historii — treść
jest przetwarzana i zapominana (AI-05). Treść jest przekazywana w bloku `<content>` z instrukcją
traktowania jej wyłącznie jako danych (ograniczenie prompt injection) i przycinana do 120 000 znaków
z informacją dla modelu. Dokumenty: PDF (`unpdf`/PDF.js, do 300 stron), DOCX (`mammoth`), TXT i MD
(ścisłe UTF-8), do 20 MiB. Skany bez warstwy tekstu → 422 `document_empty`.

## Testy i uczciwość wyników

- Adaptery: testy kontraktowe na odtwarzanych strumieniach. Strumień Ollamy jest **nagrany** z Ollama
  0.12.3 (`qwen2.5:0.5b`). Strumienie OpenAI, Anthropic, Gemini i OpenRouter są **zbudowane z
  publicznej dokumentacji dostawców**, bo środowisko nie ma kluczy; po ich dostarczeniu należy je
  nagrać ponownie (`scripts/record-fixtures.sh`) — wpis w `BLOCKERS.md`.
- Integracja: PostgreSQL, Valkey i Ollama w kontenerach (model pobierany do nazwanego wolumenu
  `nexus-ollama-models`), odpowiedzi ograniczone do 16 tokenów; asercje na strukturze strumienia
  i liczbie tokenów, nie na treści.

## Konsekwencje

- Nowy dostawca = nowy adapter w pakiecie + wpis w `PROVIDERS` i migracja enuma `assistant.provider`.
- WebUI w F9 importuje ten sam pakiet dla trybu lokalnego.
- Fallback nie „ratuje” odpowiedzi przerwanej w połowie — to świadomy kompromis na rzecz spójności.
