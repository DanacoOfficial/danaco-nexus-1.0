<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/e2e/nexus-home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# e2e

## Cel
Testy przeglądarkowe ścieżek konta Nexus Home (rejestracja, logowanie, panel, strona planu, wylogowanie, logowanie z adresem powrotu `/oauth/authorize`, założenie konta z powrotem do aplikacji) na prawdziwym zapleczu i stronach statycznych.

## Kto korzysta
Autorzy zmian w `strona/` i `services/nexus-api/nexus_home/api`; uruchamiane ręcznie przed scaleniem.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `uruchom.sh` | zakłada tymczasowy katalog w `$TMPDIR` (z certyfikatem TLS i kontem SMTP dla Mailpita), uruchamia `playwright test`, po testach sprząta; argumenty trafiają do `playwright test` | ręcznie | tak |
| `playwright.config.mjs` | projekty `chromium` i `telefon` (Pixel 7), serwery pomocnicze: zaplecze na SQLite (adres aplikacji `http://localhost:19102` na liście `DANACO_NEXUS_1_HOME_RETURN_ALLOWED`), Caddy na `127.0.0.1:19100` i Mailpit (SMTP ze STARTTLS na `19103`, API na `19104`) przyjmujący pocztę systemową | ręcznie | tak |
| `Caddyfile` | testowy serwer Caddy: pliki z `strona/`, `/api` i `/oauth` do zaplecza, nagłówek CSP `default-src 'self'` | ręcznie | tak |
| `tests/` | scenariusze (`account.spec.mjs` — konto, `plans.spec.mjs` — strona planu i płatności, `page.spec.mjs` — cennik i karty produktów na stronie głównej oraz formularz kontaktowy, `family-company.spec.mjs` — sekcje Rodzina, Organizacja i Synchronizacja panelu (odpowiedzi usług podstawione przez `page.route`), `mail.spec.mjs` — odzyskanie hasła, potwierdzenie adresu i usunięcie konta odsyłaczami z poczty) i pomocnicy (`help.mjs`) | ręcznie | tak |
| `package.json`, `package-lock.json` | zależność `@playwright/test` w wersji serwerowej | ręcznie | tak |
| `node_modules/` | Zawartość zarządzana przez npm. | npm | nie |

## Sprzątanie
Tymczasowa baza, klucze i artefakty testów są w katalogu `$TMPDIR/nexus-home-e2e.*` usuwanym przez `uruchom.sh`. Wymaga zbudowanego środowiska zaplecza w `../.venv` (`cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync --extra test`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
