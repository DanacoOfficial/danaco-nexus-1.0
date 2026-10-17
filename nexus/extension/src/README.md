# Kod rozszerzenia

## Cel

Kod rozszerzenia: skrypt tła, skrypty treści, panel, opcje i moduły wspólne.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `opcje/` | strona opcji rozszerzenia | zespół (git) | tak |
| `panel/` | panel boczny Nexusa | zespół (git) | tak |
| `tresc/` | skrypty treści wstrzykiwane w strony | zespół (git) | tak |
| `wspolne/` | moduły wspólne: ustawienia, połączenie, komunikaty | zespół (git) | tak |
| `styl.css` | style panelu i opcji | zespół (git) | tak |
| `tlo.ts` | Tło rozszerzenia (service worker): ikona na pasku, skróty, menu kontekstowe, zrzut karty | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
