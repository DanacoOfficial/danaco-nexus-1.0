# Pomiar: skrzynka 10 000 wiadomości

Data: 2026-09-30. `nexus-mail/tests/perf/mailbox.perf.ts` (`pnpm test:perf`), surowe dane:
`logs/perf/mailbox.jsonl`. Stos E2E na danaco-nexus; 10 000 wiadomości dostarczonych przez SMTP (MX),
zapytania JMAP przez BFF webmaila (jak zalogowana przeglądarka), 10 powtórzeń.

| Operacja | Mediana | p95 |
|---|---|---|
| Pierwsza strona listy (Email/query 50 + Email/get) | 13,4 ms | 22,0 ms |
| To samo z wątkami (`collapseThreads`) | 13,8 ms | 17,1 ms |
| Wyszukiwanie pełnotekstowe (`filter.text`) | 16,8 ms | 26,5 ms |

Wniosek: przy 10 000 wiadomości otwarcie folderu i wyszukiwanie mieszczą się w kilkudziesięciu
milisekundach po stronie serwera i BFF; odczuwalny czas zależy od renderu klienta (lista wirtualizowana).
