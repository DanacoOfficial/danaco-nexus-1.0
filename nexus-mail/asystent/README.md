# Nexus Mail — asystent

Usługa asystenta Nexus Mail. W interfejsie asystent nazywa się „Nexus”, w kodzie `assistant` (ADR-0012, ADR-0073).
Wszystkie odpowiedzi pochodzą wyłącznie z asystenta Nexusa; decyzja: ADR-0073 w repozytorium koordynacji.

| Katalog                   | Zawartość                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/assistant`          | usługa HTTP (NestJS, 127.0.0.1:13003): weryfikacja tokenu Home, limity, budowa promptów z materiałem osób trzecich jako danymi, klient asystenta Nexusa, schemat proponowanych akcji |
| `apps/assistant/fixtures` | korpusy prób prompt injection (`injection/corpus.json`, `injection/corpus-extended.json`), używane przez testy ochrony po stronie Maila                                              |

## Zasady

- Treść poczty trafia do asystenta Nexusa wyłącznie jako dane w bloku z losowym znacznikiem (pole kontekstu strony);
  reguły Nexus Mail są jedyną treścią instrukcji.
- Asystent może jedynie proponować akcje (`draft_reply`, `create_event`, `quick_reply`, `classify`, `create_task`,
  `set_reminder`, `reschedule_event`); każdą wykonuje klient po potwierdzeniu. Inne rodzaje akcji, niepoprawne propozycje
  i odwołania do wydarzeń lub kategorii spoza żądania są odrzucane. Odbiorcy spoza rozmowy są oznaczani ostrzeżeniem.
- Usługa działa w imieniu osoby: wymaga tokenu Home z zakresami `nexus.mail` i `nexus.assistant`; bez drugiego odpowiada
  403 (`assistant-sign-in-required`). Każde zapytanie to rozmowa incognito w asystencie Nexusa, usuwana po odpowiedzi.
- Odmowy Nexusa usługa rozróżnia dla klienta: 402 z `kod: brak_kredytow` to 402 `credits-exhausted`, każde inne 402 (brak planu, plan bez usługi
  `agent`) to 402 `plan-required`; 409 (limit zadań naraz planu) to 409 `assistant-busy`; 429 (limit otwartych strumieni) to 429 `assistant-rate-limited`
  z `Retry-After` Nexusa (domyślnie 5 s); pozostałe błędy to 503 `assistant-unavailable`.
- Logi i metryki nie zawierają treści wiadomości ani odpowiedzi.

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov            # testy jednostkowe z progiem 95%
pnpm lint && pnpm typecheck
```
