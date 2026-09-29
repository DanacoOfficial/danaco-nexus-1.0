# Blokady zewnętrzne

Każda pozycja: co jest gotowe, czego brakuje, jedyny brakujący krok.

## B-01. Środowisko kontenerowe na hoście (docker)
- **Stan:** na `danaco-nexus` brak `docker`, `podman`, `containerd`. Instalacja to zmiana systemowa (demon,
  reguły iptables obok WireGuard i usług produkcyjnych) — zgodnie z zasadami konta wymaga polecenia właściciela.
- **Gotowe:** stos lokalny bez kontenerów (`nexus-infra/scripts/native-stack.sh`: PostgreSQL 18, Valkey 9, MinIO),
  na którym działają testy integracyjne; pliki `compose.yaml`, `Dockerfile` i Helm do uruchomienia po instalacji.
- **Brakuje:** zainstalowanego silnika kontenerów (Testcontainers, `docker compose up`, skan obrazów Trivy).
- **Jedyny brakujący krok:** właściciel wydaje polecenie instalacji; skrypt: `nexus-infra/scripts/host-prereqs.sh docker`.
