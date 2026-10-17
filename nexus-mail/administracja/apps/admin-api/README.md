# API panelu administratora

## Cel

Usługa NestJS (127.0.0.1:13004) panelu administratora: weryfikacja tokenów Nexus Home klienta `nexus-mail-admin`, sprawdzenie roli przed wykonaniem, audyt, operacje w płaszczyźnie sterowania. Opis, trasy i konfiguracja: [README administracji](../../README.md).

## Kto korzysta

Portal administratora (`aplikacja/apps/admin`), zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod i testy (kontrolery, usługa portalu, klient płaszczyzny sterowania, magazyny ról i audytu) | zespół (git) | tak |
| `openapi.json` | kontrakt OpenAPI 3.1 | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
