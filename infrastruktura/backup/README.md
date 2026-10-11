# Zrzut i odtworzenie stosu Compose (narzędzie ręczne)

## Cel

Dwa skrypty do ręcznego zrzutu i odtworzenia lokalnej instalacji Compose na czystych wolumenach: używa ich wyłącznie
test dymny `scripts/smoke.sh` (zrzut do katalogu tymczasowego, usunięcie instalacji, odtworzenie, porównanie
znaczników w bazach) oraz programista, który chce przenieść stos deweloperski.

## Kto korzysta

Test dymny i programiści stosu lokalnego.

## Czego ten katalog nie jest

Produkcja Nexus Mail nie ma kopii zapasowych: właściciel nie wyraził na nie zgody (decyzja z 11.10.2026), więc nie
ma harmonogramu, retencji kopii, celu RPO ani RTO, szyfrowanego magazynu poza hostem ani procedury odtwarzania
produkcji. Skrypty nie są uruchamiane przez żadną usługę, jednostkę ani zadanie okresowe. Utrata danych etapu
oznacza utratę poczty i ustawień; ograniczeniem są tylko zabezpieczenia samych dysków hosta.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `backup.sh` | zrzut stosu Compose do katalogu: `pg_dump` baz `control` i `admin`, wolumen Stalwarta przy wstrzymanym kontenerze, sekrety, sumy kontrolne | zespół (git) | tak |
| `restore.sh` | odtworzenie z takiego katalogu na zatrzymanym albo czystym stosie, z weryfikacją sum | zespół (git) | tak |

## Sprzątanie

Katalog zrzutu powstaje tylko na czas próby i jest usuwany przez wywołującego (`smoke.sh` robi to sam); zrzutów nie
zostawia się w repozytorium ani na hoście.
