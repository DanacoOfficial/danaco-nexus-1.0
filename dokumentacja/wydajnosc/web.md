# Pomiar: punkty wejścia aplikacji web i OIDC (k6)

Data: 2026-09-30. Scenariusz `infrastruktura/perf/web.k6.js` (uruchamiany przez `perf/run-web.sh`),
surowe wyniki: `logs/perf/web-k6-clean.jsonl`.

## Warunki

- Stos E2E na danaco-nexus (host współdzielony z usługami produkcyjnymi): webmail, Account Center
  i portal w trybie produkcyjnym Next.js, usługa kont (wówczas Nexus Accounts, usunięta w ADR-0031) z PostgreSQL i Valkey.
- 20 wirtualnych użytkowników bez przerw przez 20 s; w każdej iteracji równolegle 5 żądań: strony
  wylogowania trzech aplikacji (render serwerowy) oraz dokument discovery i JWKS OIDC.
- 10 przebiegów; niżej mediana z przebiegów, w nawiasie zakres.

## Wyniki

| Miara | Mediana z 10 przebiegów | Zakres |
|---|---|---|
| Przepustowość [żądań/s] | **3622** | 1947–4942 |
| Błędy | **0** z 710 550 żądań | — |
| Discovery i JWKS OIDC — mediana [ms] | **0,29** | 0,13–0,79 |
| Discovery i JWKS OIDC — p95 [ms] | **0,95** | 0,40–3,57 |
| Strony aplikacji — mediana [ms] | **18,0** | 13,5–34,1 |
| Strony aplikacji — p95 [ms] | **34,9** | 21,4–64,5 |

Progi scenariusza (p95 discovery < 200 ms, p95 stron < 500 ms, błędy < 1%) spełnione we wszystkich
przebiegach. Rozrzut przepustowości wynika z obciążenia współdzielonego hosta (przebiegi 3–4 zbiegły się
z budową obrazów).

## Wnioski

- Dokumenty OIDC są serwowane z pamięci (poniżej 1 ms p95) — weryfikacja tokenów w usługach
  (pobieranie JWKS) nie jest wąskim gardłem.
- Render serwerowy stron Next.js: ~18 ms mediany przy ~3,6 tys. żądań/s na jednym hoście — zapas
  wielokrotnie większy niż ruch logowania przy 10 tys. skrzynek.
