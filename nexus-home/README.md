# Nexus Home

Aplikacja domeny głównej `danaco-nexus.pl`: konta, logowanie (dostawca OIDC) dla aplikacji Nexus, Nexus One i Nexus Mail oraz plany i płatności.

## Układ repozytorium

| Katalog | Rola |
|---|---|
| `backend/` | API kont i dostawca OIDC (Python, FastAPI, PostgreSQL) |
| `strona/` | strona główna `danaco-nexus.pl` oraz logowanie, zakładanie konta i panel konta |
| `e2e/` | testy przeglądarkowe stron konta (Playwright, Caddy, zaplecze na tymczasowej bazie SQLite): `e2e/uruchom.sh` |
