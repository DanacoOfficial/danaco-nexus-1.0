# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie SemVer.

## [1.0.0] - 2026-09-30

### Dodane

- `@nexus/assistant-adapters`: OpenAI, Anthropic, Gemini, Ollama, OpenRouter; jedna taksonomia błędów;
  fallback przed pierwszym fragmentem tekstu.
- API `assistant`: modele, czat SSE z historią, zadania `summarize`/`translate`/`explain`, analiza
  PDF/DOCX/TXT/MD, rozmowy (stronicowanie kursorem), własne klucze dostawców (szyfrowane), zużycie,
  limity planu, kolejka współbieżności, eksport i usuwanie danych konta.
- Portal: czat ze strumieniowaniem i zatrzymywaniem, historia, strony i dokumenty, modele i klucze.
