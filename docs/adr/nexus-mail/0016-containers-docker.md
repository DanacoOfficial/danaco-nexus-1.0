<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0016-containers-docker.md -->
<!-- Responsibility:   Documents 0016-containers-docker.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0016. Kontenery: Docker Engine na hoście z danymi na `/danaco`; porty tylko na 127.0.0.1

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

Kontrole fazy kont (Testcontainers), fazy bezpieczeństwa (Trivy dla obrazów) i fazy infrastruktury (`docker compose up`) wymagają silnika
kontenerów. Host jest produkcyjny, z UFW; partycja `/` ma 6,8 GB wolnego.

## Rozważone warianty

| Kryterium | Docker Engine (`data-root` na `/danaco`, `ip: 127.0.0.1`) | Podman bez roota | Procesy natywne bez kontenerów |
|---|---|---|---|
| `docker compose up`, Testcontainers | natywnie | przez gniazdo zgodności, Ryuk wyłączony | niemożliwe |
| Ryzyko ominięcia UFW publikacją portu | wyeliminowane domyślnym `ip: 127.0.0.1` | brak | brak |
| Miejsce na `/` | brak zużycia (`$DANACO_NEXUS_1_HOST_CACHE_DIR/docker`, `$DANACO_NEXUS_1_HOST_CACHE_DIR/containerd`) | brak | brak |

## Decyzja

Docker Engine 29 z pakietu dystrybucji, `data-root` `$DANACO_NEXUS_1_HOST_CACHE_DIR/docker`, magazyn containerd
`$DANACO_NEXUS_1_HOST_CACHE_DIR/containerd`, domyślny adres publikacji `127.0.0.1`, logi `local` z rotacją.
Testy integracyjne szybkiej pętli używają procesów natywnych (Stalwart, PostgreSQL, Valkey z plików
binarnych na hoście) na portach z `CLAUDE.md`; `docker compose` jest ścieżką pełnego stosu i kontroli lokalnej wydania.

## Konsekwencje

Konto `admin` dopisane do grupy `docker`; w sesjach sprzed zmiany `sg docker -c`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
