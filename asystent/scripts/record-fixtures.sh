#!/usr/bin/env bash
# Records provider stream fixtures used by the adapter contract tests.
# Providers whose key variable is unset are skipped. Usage:
#   OLLAMA_URL=http://127.0.0.1:11434 OPENAI_API_KEY=… scripts/record-fixtures.sh
set -euo pipefail

out="$(dirname "$0")/../packages/assistant-adapters/test/fixtures"
prompt='Say hello in five words.'

if [[ -n "${OLLAMA_URL:-}" ]]; then
  curl -sfN "$OLLAMA_URL/api/chat" -H 'content-type: application/json' \
    -d "{\"model\":\"${OLLAMA_MODEL:-qwen2.5:0.5b}\",\"messages\":[{\"role\":\"user\",\"content\":\"$prompt\"}],\"stream\":true,\"options\":{\"num_predict\":12,\"temperature\":0,\"seed\":7}}" \
    > "$out/ollama-chat.ndjson"
  curl -sf "$OLLAMA_URL/api/tags" > "$out/ollama-tags.json"
fi

if [[ -n "${OPENAI_API_KEY:-}" ]]; then
  curl -sfN https://api.openai.com/v1/chat/completions -H "authorization: Bearer $OPENAI_API_KEY" \
    -H 'content-type: application/json' \
    -d "{\"model\":\"${OPENAI_MODEL:-gpt-4o}\",\"messages\":[{\"role\":\"user\",\"content\":\"$prompt\"}],\"stream\":true,\"stream_options\":{\"include_usage\":true}}" \
    > "$out/openai-chat.sse"
fi

if [[ -n "${ANTHROPIC_API_KEY:-}" ]]; then
  curl -sfN https://api.anthropic.com/v1/messages -H "x-api-key: $ANTHROPIC_API_KEY" \
    -H 'anthropic-version: 2023-06-01' -H 'content-type: application/json' \
    -d "{\"model\":\"${ANTHROPIC_MODEL:-claude-opus-5-5}\",\"max_tokens\":64,\"stream\":true,\"messages\":[{\"role\":\"user\",\"content\":\"$prompt\"}]}" \
    > "$out/anthropic-messages.sse"
fi

if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  curl -sfN "https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL:-gemini-2.5-flash}:streamGenerateContent?alt=sse" \
    -H "x-goog-api-key: $GEMINI_API_KEY" -H 'content-type: application/json' \
    -d "{\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"$prompt\"}]}]}" \
    > "$out/gemini-stream.sse"
fi
