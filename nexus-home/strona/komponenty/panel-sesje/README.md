# panel-sesje

## Cel
Sekcja „Zalogowane przeglądarki” panelu konta Nexus Home: lista sesji w przeglądarkach (urządzenie, adres IP, daty), zakończenie jednej sesji i wszystkich poza bieżącą. Zakończenie sesji kończy też logowania aplikacji wydane z niej. Dane: `/api/konto/sesje…` (`nexus_accounts/api/sessions.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-sesje"]` strony `konto.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-sesje.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-sesje.css` | reguły z przedrostkiem `panel-sesje-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy list i komunikatów pochodzą z `css/strona.css` i `css/konto.css`.
