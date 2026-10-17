# pobieranie

## Cel

Wykaz pobrań Nexus One dla strony produktu `/nexus-one` (wersje, sumy SHA-256, adresy, zmiany). Leży poza `/nexus-one/*`, bo serwer Caddy przedsionka odpowiada tam 404.

## Kto korzysta

`js/nexus-one-wykaz.js` (strona produktu i etykieta „Dostępny” na stronie głównej), skrypty wydań Nexus One.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `nexus-one.json` | wykaz pobrań; pusty, dopóki nie ma wydania (wtedy pobieranie jest niedostępne, a etykieta produktu zostaje „W przygotowaniu”); po wydaniu kopia `repo/wydania.json` z repozytorium Nexus One, zapisana i sprawdzona skryptem `deploy/wykaz-nexus-one.py`. Strona pokazuje pliki rodzajów `metainstalator` i `instalator` (Windows x64) oraz `apk` i `sklep` (Android; `sklep` niesie adres https Google Play); innych rodzajów nie pokazuje | skrypty wydań Nexus One | tak |

## Sprzątanie

Plik zmienia się wyłącznie razem z wydaniem Nexus One; ręcznych poprawek nie robi się.
