# Klient API Stalwarta

## Cel

Typowany klient API zarządzania Stalwarta 0.16 (JMAP z obiektami `x:*`): konta, grupy, domeny, klucze DKIM, listy dystrybucyjne, kolejka, ustawienia serwera.

## Kto korzysta

`serwer/apps/control-plane` oraz testy pakietu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | klient, transport, błędy i testy | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | konfiguracja pakietu | zespół (git) | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
