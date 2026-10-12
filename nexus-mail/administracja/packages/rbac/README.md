# Role i uprawnienia portalu

## Cel

Macierz czterech ról (`owner`, `admin`, `helpdesk`, `auditor`) i 22 operacji portalu, granica organizacji oraz zasady nadawania ról bez eskalacji. Opis modelu: [dokumentacja administracji](../../dokumentacja/README.md).

## Kto korzysta

`administracja/apps/admin-api` oraz testy pakietu (każda para roli i operacji).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | macierz (`rbac.ts`) i testy | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
