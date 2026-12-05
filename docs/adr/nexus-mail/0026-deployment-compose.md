<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0026-deployment-compose.md -->
<!-- Responsibility:   Documents 0026-deployment-compose.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0026: Wdrożenie jednohostowe w Docker Compose

Status: przyjęta (2026-09-30); kopie zapasowe, Helm i Terraform nie obowiązują (ADR-0034, decyzja właściciela z 11.10.2026)

## Kontekst

Zlecenie (faza infrastruktury) wymaga uruchomienia całości jednym poleceniem, z sekretami poza obrazami i zmiennymi,
kopią zapasową z testem odtworzenia i monitoringiem. Stalwart 0.16 trzyma konfigurację w bazie
(RocksDB), a plan Nexusa nakładaliśmy dotąd przez API zarządzania uruchomionego serwera
(`stalwart-plan` + `stalwart-cli apply`). Katalog OIDC jako domyślny wyłącza Basic administratora.

## Decyzja

1. **Repozytorium `infrastruktura/compose`**: jeden `compose.yaml` z nakładkami
   `compose.dev.yaml` (porty 127.0.0.1 z tabeli CLAUDE.md), `compose.test.yaml` (bez portów, do testu
   dymnego), `compose.assistant.yaml` (asystent; bez nakładki webmail nie ma `ASSISTANT_URL`)
   i `compose.observability.yaml`.
2. **Sekrety wyłącznie jako pliki**: każda usługa czyta `NAZWA_FILE` (`withFileSecrets`), Compose montuje
   `secrets:` z `compose/secrets` (0600, `make secrets`). Nic tajnego w `environment`, `.env` ani warstwach.
3. **`stalwart-init`**: obraz na bazie oficjalnego `stalwartlabs/stalwart:v0.16.24` z Node, `stalwart-plan`
   i zweryfikowanym (SHA-256) `stalwart-cli`. Uruchamia serwer w trybie recovery na pętli zwrotnej,
   nakłada plan (`--container`), przeładowuje ustawienia i zapisuje nowy klucz API płaszczyzny sterowania
   w wolumenie `stalwart-credentials`. Stalwart startuje po `service_completed_successfully`. Ten sam obraz
   (z podniesionym OpenSSL) uruchamia serwer — jedna wersja binarki, zero High/Critical w Trivy.
4. **Brzeg**: Caddy (TLS ACME, HSTS, nagłówki), JMAP i DAV kierowane wprost do Stalwarta.
5. **Kopie**: nie ma ani kopii production, ani narzędzia kopii i testu odtworzenia (ADR-0034, decyzja właściciela z 11.10.2026).
6. **Monitoring**: Prometheus z blackbox (zdrowie usług, powitanie SMTP, ważność certyfikatów), reguły
   alertów, Loki przez Alloy (logi JSON kontenerów), Grafana z pulpitem jako kod.

## Konsekwencje

- Każda zmiana planu Stalwarta trafia do production przez ponowne uruchomienie `stalwart-init`
  (idempotentne `apply`) — bez ręcznych zmian w panelu.
- Klucz API płaszczyzny sterowania rotuje się przy każdym starcie inicjalizatora.
- Wariantu Kubernetes (Helm) nie ma; obrazy, zmienne i konwencja `*_FILE` pozostają wspólne dla Compose i stosu na serwerze produkcyjnym.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
