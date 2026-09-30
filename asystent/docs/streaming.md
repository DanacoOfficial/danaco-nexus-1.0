# Strumień odpowiedzi asystenta

`POST /v1/assistant/chat`, `POST /v1/assistant/tasks/{summarize|translate|explain}` i
`POST /v1/assistant/documents` odpowiadają `text/event-stream` (ADR-0025). Każde zdarzenie to
wiersz `event:` i jeden wiersz `data:` z JSON-em; zdarzenia rozdziela pusty wiersz.

```text
event: meta
data: {"provider":"ollama","model":"qwen2.5:0.5b","attempt":0,"conversationId":"0199…"}

event: delta
data: {"text":"Dzień "}

event: delta
data: {"text":"dobry!"}

event: done
data: {"finishReason":"stop","usage":{"inputTokens":31,"outputTokens":4},"messageId":"0199…"}
```

| Zdarzenie | Kiedy                                                                | Pola                                                                                      |
| --------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `meta`    | na początku każdej próby (drugie `meta` = fallback na kolejny model) | `provider`, `model`, `attempt`, `conversationId` (czat)                                   |
| `delta`   | fragment tekstu (Markdown)                                           | `text`                                                                                    |
| `done`    | koniec odpowiedzi                                                    | `finishReason` (`stop`, `length`, `content_filter`, `other`), `usage`, `messageId` (czat) |
| `error`   | awaria po otwarciu strumienia; strumień się kończy                   | `code`, `title`, `retryable`, `retryAfterSeconds`                                         |

Wiersze zaczynające się od `:` (co 15 s `: keep-alive`) to komentarze — klient je pomija.

## Błędy przed strumieniem

Walidacja (422), nieznany model (422 `model_not_found`), brak zakresu `nexus.assistant` (403),
limit żądań na minutę (429 `rate_limited`), wyczerpany miesięczny limit (429
`assistant_quota_exceeded`), brak wolnego slotu w czasie oczekiwania (429 `queue_timeout`) — zwykłe
odpowiedzi `application/problem+json` z `Retry-After` tam, gdzie ma sens.

## Przerwanie

Zamknięcie połączenia przez klienta (przycisk „Zatrzymaj”) przerywa żądanie do dostawcy. W historii
rozmowy zostaje dotychczasowy tekst z `finishReason = aborted`.

## Dokumenty

Ciało żądania to bajty dokumentu z nagłówkiem `Content-Type`: `application/pdf`,
`application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `text/plain`,
`text/markdown` (UTF-8). Parametry zapytania: `instruction` (pytanie; bez niego — streszczenie),
`language` (BCP 47), `filename`, `model`. Limit 20 MiB i 300 stron PDF.
