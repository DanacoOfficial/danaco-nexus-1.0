# ADR-0026: Wdrożenie jednohostowe w Docker Compose

Status: przyjęta (2026-09-30); kopie zapasowe, Helm i Terraform nie obowiązują (ADR-0034, decyzja właściciela z 11.10.2026)

## Kontekst

Zlecenie (F15) wymaga uruchomienia całości jednym poleceniem, z sekretami poza obrazami i zmiennymi,
kopią zapasową z testem odtworzenia i monitoringiem. Stalwart 0.16 trzyma konfigurację w bazie
(RocksDB), a plan Nexusa nakładaliśmy dotąd przez API zarządzania uruchomionego serwera
(`stalwart-plan` + `stalwart-cli apply`). Katalog OIDC jako domyślny wyłącza Basic administratora.

## Decyzja

1. **Repozytorium `infrastruktura/compose`**: jeden `compose.yaml` z nakładkami
   `compose.dev.yaml` (porty 127.0.0.1 z tabeli CLAUDE.md), `compose.test.yaml` (bez portów, do testu
   dymnego), `compose.assistant.yaml` (asystent i Ollama; bez nakładki webmail nie ma `ASSISTANT_URL`)
   i `compose.observability.yaml`.
2. **Sekrety wyłącznie jako pliki**: każda usługa czyta `NAZWA_FILE` (`withFileSecrets`), Compose montuje
   `secrets:` z `compose/secrets` (0600, `make secrets`). Nic tajnego w `environment`, `.env` ani warstwach.
3. **`stalwart-init`**: obraz na bazie oficjalnego `stalwartlabs/stalwart:v0.16.24` z Node, `stalwart-plan`
   i zweryfikowanym (SHA-256) `stalwart-cli`. Uruchamia serwer w trybie recovery na pętli zwrotnej,
   nakłada plan (`--container`), przeładowuje ustawienia i zapisuje nowy klucz API płaszczyzny sterowania
   w wolumenie `stalwart-credentials`. Stalwart startuje po `service_completed_successfully`. Ten sam obraz
   (z podniesionym OpenSSL) uruchamia serwer — jedna wersja binarki, zero High/Critical w Trivy.
4. **Brzeg**: Caddy (TLS ACME, HSTS, nagłówki), JMAP i DAV kierowane wprost do Stalwarta.
5. **Kopie**: narzędzie ręczne `backup/backup.sh` (zrzut baz i wolumenu Stalwarta) zostaje dla stosu lokalnego; produkcja nie ma kopii zapasowych (ADR-0034).
6. **Monitoring**: Prometheus z blackbox (zdrowie usług, powitanie SMTP, ważność certyfikatów), reguły
   alertów, Loki przez Alloy (logi JSON kontenerów), Grafana z pulpitem jako kod.

## Konsekwencje

- Każda zmiana planu Stalwarta trafia do produkcji przez ponowne uruchomienie `stalwart-init`
  (idempotentne `apply`) — bez ręcznych zmian w panelu.
- Klucz API płaszczyzny sterowania rotuje się przy każdym starcie inicjalizatora.
- Wariantu Kubernetes (Helm) nie ma; obrazy, zmienne i konwencja `*_FILE` pozostają wspólne dla Compose i stosu na danaco-nexus.
