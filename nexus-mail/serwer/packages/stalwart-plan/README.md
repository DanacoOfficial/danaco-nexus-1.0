# Generator planu Stalwarta

## Cel

Generator deklaratywnego planu konfiguracji Stalwarta (NDJSON dla `stalwart-cli apply`): listenery, TLS, DKIM, SPF, DMARC, antyspam, ClamAV, webhooki, konta systemowe. Plan dla Compose powstaje ze zmiennych środowiska (`--container`), plan hosta danaco-nexus z pliku `serwer/stalwart/environments/host-production.json`. Plan nie ustawia limitów na konto ani progu nowych kont ([ADR-0101](../../../dokumentacja/adr/0101-mail-without-plan-limits.md)).

## Kto korzysta

`serwer/docker/stalwart-init`, `serwer/scripts/render-host-plan.sh` i testy pakietu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | generator (`plan.ts`), schemat środowiska (`environment.ts`), tryb kontenerowy (`container.ts`) i testy | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
