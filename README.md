# Nexus Home

Aplikacja domeny głównej `danaco-nexus.pl`: konta, logowanie (dostawca OIDC) dla aplikacji Nexus, Nexus One i Nexus Mail oraz plany i płatności.

## Układ repozytorium

| Katalog | Rola |
|---|---|
| `backend/` | API kont, planów i płatności (Stripe), kredytów oraz dostawca OIDC (Python, FastAPI, PostgreSQL) |
| `strona/` | strona główna `danaco-nexus.pl` oraz logowanie, zakładanie konta i panel konta |
| `e2e/` | testy przeglądarkowe stron konta (Playwright, Caddy, zaplecze na tymczasowej bazie SQLite): `e2e/uruchom.sh` |
| `dokumentacja/platnosci/` | plany, płatności i kredyty: trasy, zdarzenia Stripe, zmienne środowiskowe, oświadczenia planu |
| `dokumentacja/` | konta i sesje, dostawca OIDC, integracja aplikacji, runbook (`dokumentacja/README.md`) |
| `deploy/` | wdrożenie etapów i haki wydań (`deploy/README.md`) oraz `stripe-zaloz-produkty.py` — produkty i ceny planów w Stripe |
