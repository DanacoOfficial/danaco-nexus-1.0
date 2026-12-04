<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# e2e

## Cel
Testy przeglądarkowe ścieżek konta Nexus Home (rejestracja, logowanie, panel, strona planu, wylogowanie, logowanie z adresem powrotu `/oauth/authorize`, założenie konta z powrotem do aplikacji) na prawdziwym zapleczu i stronach statycznych.

## Kto korzysta
Autorzy zmian w `strona/` i `backend/nexus_home/api`; uruchamiane ręcznie przed scaleniem.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `uruchom.sh` | zakłada tymczasowy katalog w `$TMPDIR` (z certyfikatem TLS i kontem SMTP dla Mailpita), uruchamia `playwright test`, po testach sprząta; argumenty trafiają do `playwright test` | ręcznie | tak |
| `playwright.config.mjs` | projekty `chromium` i `telefon` (Pixel 7), serwery pomocnicze: zaplecze na SQLite (adres aplikacji `http://localhost:19102` na liście `NEXUS_HOME_POWROT_DOZWOLONE`), Caddy na `127.0.0.1:19100` i Mailpit (SMTP ze STARTTLS na `19103`, API na `19104`) przyjmujący pocztę systemową | ręcznie | tak |
| `Caddyfile` | testowy serwer Caddy: pliki z `strona/`, `/api` i `/oauth` do zaplecza, nagłówek CSP `default-src 'self'` | ręcznie | tak |
| `tests/` | scenariusze (`konto.spec.mjs` — konto, `plany.spec.mjs` — strona planu i płatności, `strona.spec.mjs` — cennik i karty produktów na stronie głównej oraz formularz kontaktowy, `rodzina-firma.spec.mjs` — sekcje Rodzina, Organizacja i Synchronizacja panelu (odpowiedzi usług podstawione przez `page.route`), `poczta.spec.mjs` — odzyskanie hasła, potwierdzenie adresu i usunięcie konta odsyłaczami z poczty) i pomocnicy (`pomoc.mjs`) | ręcznie | tak |
| `package.json`, `package-lock.json` | zależność `@playwright/test` w wersji serwerowej | ręcznie | tak |
| `node_modules/` | Zawartość zarządzana przez npm. | npm | nie |

## Sprzątanie
Tymczasowa baza, klucze i artefakty testów są w katalogu `$TMPDIR/nexus-home-e2e.*` usuwanym przez `uruchom.sh`. Wymaga zbudowanego środowiska zaplecza w `../.venv` (`cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync --extra test`).
