# Pomiar: przyjmowanie poczty SMTP (MX)

Data: 2026-09-30. Narzędzie: `nexus-mail-infra/perf/smtp-load.mjs`. Surowe wyniki:
`logs/perf/smtp-10x200.jsonl`.

## Warunki

- Stos deweloperski na danaco-nexus (host współdzielony z usługami produkcyjnymi — wyniki są dolnym
  oszacowaniem): Stalwart 0.16.24 z binarki, listener MX `127.0.0.1:12525`, pełny łańcuch przyjęcia:
  SPF/DKIM/DMARC, filtr antyspamowy z regułami, clamd przez milter, zapis do skrzynki (RocksDB).
- Obciążenie: 200 wiadomości po ~4 KB na przebieg, 10 równoległych sesji, 10 wiadomości na sesję
  (limit Stalwarta), jeden odbiorca lokalny. 10 przebiegów.
- Opóźnienie pojedynczej wiadomości: od `MAIL FROM` do odpowiedzi `250` po `DATA` (wiadomość przyjęta
  i zapisana).

## Wyniki (10 przebiegów)

| Miara | Mediana | p95 z przebiegów | Min–maks |
|---|---|---|---|
| Przepustowość [wiad./s] | **39,9** | — | 13,7–47,4 |
| Opóźnienie — mediana w przebiegu [ms] | **210,3** | — | 204,2–223,6 |
| Opóźnienie — p95 w przebiegu [ms] | **523,4** | — | 229,2–1030,3 |

Przebieg 2 (13,7 wiad./s) zbiegł się z pracą innych procesów hosta; bez niego mediana przepustowości
wynosi 40,4 wiad./s.

## Wnioski

- Stały koszt ~200 ms na wiadomość to łańcuch filtrów (milter ClamAV i reguły antyspamowe), nie zapis:
  przy 10 sesjach daje ~40–47 wiad./s, czyli ~150 tys. wiadomości na godzinę na jednym hoście.
- p95 rośnie do 0,8–1 s przy chwilowym obciążeniu hosta; mieści się w limitach czasu SMTP (RFC 5321:
  10 min na zakończenie DATA).
- Skalowanie: więcej równoległych sesji (nadawcy zewnętrzni otwierają je sami) i osobna instancja clamd.
