# Trivy — obrazy kontenerów

Data: 2026-09-30. `aquasec/trivy image --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed`
(logi: `logs/security/trivy/*.txt`). W bramce lokalnej wydań ta sama komenda z `--exit-code 1` blokuje wydanie (decyzja właściciela 47).

## Pierwszy skan

| Obraz | High | Critical | Źródło |
|---|---|---|---|
| accounts, control-plane, assistant, admin-api, web, account-center, admin | 7 | 0 | npm i corepack dołączone do `node:24-bookworm-slim` (`tar`, `undici`, `ip-address` w `/usr/local/lib/node_modules/npm`) |
| stalwart-init (na bazie `stalwartlabs/stalwart:v0.16.24`, Debian 13) | 6 | 0 | OpenSSL 3.5.7-1~deb13u2 (CVE-2026-75804, CVE-2026-84782; poprawka w deb13u3) |

Żaden z pakietów npm nie jest używany w czasie działania — usługi uruchamia sam `node`.

## Poprawki

- Obrazy Node: etap końcowy usuwa npm, npx i corepack (`rm -rf /usr/local/lib/node_modules/{npm,corepack}`).
- `stalwart-init`: `apt-get install --only-upgrade libssl3t64 openssl openssl-provider-legacy` jako root,
  potem `USER stalwart`. Ten sam obraz uruchamia serwer Stalwart w Compose i Helm (ADR-0026), więc
  poprawka obejmuje też serwer.

## Wynik po poprawkach

| Obraz | High | Critical |
|---|---|---|
| accounts, control-plane, assistant, admin-api, stalwart-init | 0 | 0 |
| web, account-center, admin | 0 | 0 |
