# materialy/mockupy/przestrzen

## Cel
Makiety marki w przestrzeni: billboard, citylight, plakat, recepcja, szyld.

## Kto korzysta
Projekt makiet (renderowanie Blenderem), strony produktu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | opis katalogu | admin | tak |
| `billboard/` | scena makiety „billboard” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `citylight/` | scena makiety „citylight” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `plakat/` | scena makiety „plakat” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `podglady/` | podglądy gotowych renderów (PNG) używane w przeglądach i na stronach | usługa / narzędzie wskazane w roli | tak |
| `recepcja/` | scena makiety „recepcja” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `szyld/` | scena makiety „szyld” (plik Blendera, render całości i detalu) | usługa / narzędzie wskazane w roli | tak |
| `wspolne` | dowiązanie do `../wspolne` — wspólne narzędzia i zasoby renderów | wydania | tak |

## Sprzątanie
Nie sprzątać ręcznie: zawartością zarządzają usługi i skrypty wydań (`deploy/server-release/prune.sh`). Kasowanie wyłącznie przez kosz.
