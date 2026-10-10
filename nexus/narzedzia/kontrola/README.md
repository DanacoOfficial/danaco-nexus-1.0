# Kontrole bramki

## Cel

Kontrole repozytorium uruchamiane przez bramkę wydań.

## Kto korzysta

`deploy/wydania/aplikacja.sh`, `deploy/wydania/testy-klientow.sh`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dryf-node-modules.mjs` | Czy zainstalowane node_modules odpowiadają blokadzie package-lock.json (Z43, dryf zależności) | zespół (git) | tak |
| `komentarze-historia.prog` | próg dopuszczalnej liczby komentarzy z historią zmian | zespół (git) | tak |
| `komentarze-historia.py` | Komentarze z narracją historii i datami w kodzie klientów (Z87) — zapadka w bramce wydań | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
