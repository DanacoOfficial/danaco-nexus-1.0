# panel-dane-sync

## Cel
Sekcja „Synchronizacja Nexus One” panelu konta Nexus Home (wymagania Nexus One: wyczyszczenie danych synchronizacji z poziomu konta oraz urządzenia i aktywne sesje z unieważnianiem): ile elementów każdego rodzaju przechowuje serwer
Sync, które przeglądarki się synchronizują i wyczyszczenie danych po podaniu hasła. Dane: `GET|DELETE /api/konto/sync`
(Home woła wewnętrzne punkty serwera Sync, `umowy/sync`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-dane-sync"]` strony `konto.html`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-dane-sync.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-dane-sync.css` | reguły z przedrostkiem `panel-dane-sync-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych.
