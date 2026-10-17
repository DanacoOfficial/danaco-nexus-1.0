# Obraz stalwart-init

## Cel

Obraz inicjujący serwer poczty w Compose: uruchamia Stalwart w trybie recovery na wolumenie danych, nakłada plan (`stalwart-plan --container`) i zapisuje klucz API płaszczyzny sterowania w wolumenie `stalwart-credentials`.

## Kto korzysta

Pliki Compose stosu (`infrastruktura/compose`) i kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Dockerfile` | budowa obrazu | zespół (git) | tak |
| `init.sh` | kolejność uruchomienia: recovery, plan, klucz API | zespół (git) | tak |
| `create-api-key.mjs` | tworzenie klucza API konta administracyjnego | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
