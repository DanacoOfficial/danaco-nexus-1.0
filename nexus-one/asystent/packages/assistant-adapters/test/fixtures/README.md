# Nagrane odpowiedzi dostawców

Pliki `*.sse` i `*.ndjson` to strumienie odpowiedzi w formacie przewodowym dostawców, odtwarzane
w testach kontraktowych adapterów.

- `ollama-*.ndjson` — nagrane z Ollama 0.12.3 (`qwen2.5:0.5b`), tym samym obrazem co testy integracyjne.
- `openai-*`, `anthropic-*`, `gemini-*`, `openrouter-*` — zbudowane z publicznej dokumentacji
  i przykładów strumieni dostawców (OpenAI Chat Completions streaming, Anthropic Messages streaming,
  Gemini `streamGenerateContent?alt=sse`, OpenRouter streaming). Środowisko nie ma kluczy tych
  dostawców (`BLOCKERS.md`); po ich dostarczeniu pliki należy nagrać ponownie skryptem
  `scripts/record-fixtures.sh`, a testy muszą przejść bez zmian w adapterach.
