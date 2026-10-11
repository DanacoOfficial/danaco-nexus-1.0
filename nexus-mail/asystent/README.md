# Nexus Mail — asystent (Copilot)

Asystent AI Nexus Mail. W interfejsie nazywa się „Copilot”, w kodzie `assistant` (ADR-0012). Decyzje
projektowe: ADR-0024 w repozytorium koordynacji.

| Katalog                  | Zawartość                                                                                                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/model-gateway` | adaptery (asystent Nexusa, Ollama), brama z przełączaniem i limitami, budowa promptów z materiałem osób trzecich jako danymi, schemat proponowanych akcji, korpusy prób prompt injection (`fixtures/injection`) |
| `apps/assistant`         | usługa HTTP (NestJS, 127.0.0.1:13003)                                                                                                                                                                                                 |

## Zasady

- Treść poczty trafia do modelu wyłącznie jako dane w bloku z losowym znacznikiem; reguły Nexus są jedyną
  treścią roli systemowej.
- Model może jedynie proponować akcje (`draft_reply`, `create_event`, `quick_reply`, `classify`, `create_task`,
  `set_reminder`, `reschedule_event`); każdą wykonuje klient po potwierdzeniu. Inne rodzaje akcji, niepoprawne propozycje
  i odwołania do wydarzeń lub kategorii spoza żądania są odrzucane. Odbiorcy spoza rozmowy są oznaczani ostrzeżeniem.
- Dostawcy: asystent Nexusa (token Home osoby) i Ollama; reguła trybu lokalnego osoby i organizacji (ADR-0072) zawęża łańcuch.
- Brama przełącza dostawcę tylko przed pierwszym fragmentem odpowiedzi.
- Logi i metryki nie zawierają treści wiadomości ani odpowiedzi modelu.

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov            # testy jednostkowe z progiem 95%
pnpm test:integration    # streaming na żywej Ollamie (OLLAMA_URL, OLLAMA_MODEL; domyślnie 127.0.0.1:11434, qwen2.5:0.5b)
pnpm lint && pnpm typecheck
```

Ollama w stosie deweloperskim: kontener `nexus-mail-ollama` (127.0.0.1:11434, modele w `/danaco-nexus/danaco-cache/ollama`):

```bash
sudo docker run -d --name nexus-mail-ollama -p 127.0.0.1:11434:11434 -v /danaco-nexus/danaco-cache/ollama:/root/.ollama ollama/ollama
sudo docker exec nexus-mail-ollama ollama pull qwen2.5:0.5b
```
