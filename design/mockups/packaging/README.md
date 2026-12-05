# materialy/mockupy/opakowania

## Cel
Makiety marki na opakowaniach: butelka, kubek, pudełko, torba.

## Kto korzysta
Projekt makiet, strony produktu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | opis katalogu | admin | tak |
| `butelka/` | scena makiety „butelka” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `kubek/` | scena makiety „kubek” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `podglady/` | podglądy gotowych renderów (PNG) używane w przeglądach i na stronach | usługa / narzędzie wskazane w roli | tak |
| `pudelko/` | scena makiety „pudelko” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `torba/` | scena makiety „torba” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `wspolne` | dowiązanie do `../wspolne` — wspólne narzędzia i zasoby renderów | wydania | tak |

## Sprzątanie
Nie sprzątać ręcznie: zawartością zarządzają usługi i skrypty wydań (`deploy/server-release/prune.sh`). Kasowanie wyłącznie przez kosz.
