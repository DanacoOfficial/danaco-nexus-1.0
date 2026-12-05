# materialy/mockupy/wspolne

## Cel
Wspólne narzędzia i zasoby wszystkich scen makiet.

## Kto korzysta
Sceny w `przestrzen/`, `opakowania/`, `papier/`, `przedmioty/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | opis katalogu | admin | tak |
| `BRIEF.md` | założenia makiet (co i jak renderujemy) | usługa / narzędzie wskazane w roli | tak |
| `bin/` | pomocnicze polecenia renderów | usługa / narzędzie wskazane w roli | tak |
| `grafiki-testowe-zrodla/` | źródła grafik testowych nakładanych na makiety | usługa / narzędzie wskazane w roli | tak |
| `mk.py` | wspólna biblioteka scen Blendera | usługa / narzędzie wskazane w roli | tak |
| `przyklady/` | przykładowe sceny | usługa / narzędzie wskazane w roli | tak |
| `render.sh` | uruchamia render sceny | usługa / narzędzie wskazane w roli | tak |

## Sprzątanie
Nie sprzątać ręcznie: zawartością zarządzają usługi i skrypty wydań (`deploy/server-release/prune.sh`). Kasowanie wyłącznie przez kosz.
