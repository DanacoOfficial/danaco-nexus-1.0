# ADR-0095: Skany bezpieczeństwa w kontroli wydań za przełącznikiem

- Status: przyjęta
- Data: 2026-10-11
- Uzupełnia: ADR-0038 (kontrola lokalna zamiast CI, przyjęta decyzją właściciela 47)
- Dotyczy: `infrastruktura/deploy/wydania/aplikacja.sh`, `.gitleaksignore`, `osv-scanner.toml`, `.trivyignore`

## Kontekst

Zlecenie (faza bezpieczeństwa) wymaga skanów (sekrety, zależności, obrazy). Plan realizacji zabrania uruchamiania skanów w etapie realizacji, etapie weryfikacji i etapie debugowania (zasada jednego uruchomienia testów i bezpieczeństwa na ostatnim miejscu).

## Rozważone warianty

| Kryterium | Brak skanów w kontroli | Skany zawsze w kontroli | Skany w kontroli za przełącznikiem |
|---|---|---|---|
| Wymaganie fazy bezpieczeństwa | niespełnione | spełnione | spełnione po włączeniu |
| Zgodność z zakazem uruchamiania skanów w etapach realizacji | tak | nie, gdy kontrola jest uruchamiana | tak, gdy ustawiono przełącznik |

## Decyzja

Kontrola ma przygotowane kroki skanowania: gitleaks (drzewo i historia), osv-scanner (pliki blokad składników) i trivy (konfiguracja wdrożenia oraz obrazy wersji), z wyjątkami zapisanymi w plikach z powodem i datą.
`NEXUS_MAIL_BEZ_SKANOW=1` pomija wszystkie skany i wymaganie programów. Żaden etap realizacji skanów nie uruchamia; decyzję o ich uruchomieniu podejmuje etap zamknięcia wydania.

## Konsekwencje

- Wyjątki `ignoreUntil` 2026-11-15 w `osv-scanner.toml` dotyczą zależności aplikacji mobilnej i należą do zakresu klientów.
- Odciski gitleaks z numerami wierszy wymagają odświeżenia po zmianach pliku `config.ts`.
