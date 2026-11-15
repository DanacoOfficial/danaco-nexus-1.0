# panel-drugi-skladnik

## Cel
Sekcja „Drugi składnik logowania” panelu konta Nexus Home: włączenie aplikacji uwierzytelniającej (TOTP) po haśle i pierwszym
kodzie, jednorazowe pokazanie kodów zapasowych, ponowne wygenerowanie kodów i wyłączenie (hasło i ważny kod). Dane:
`/api/konto/mfa…` (`nexus_accounts/api/two_factor.py`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-drugi-skladnik"]` strony `konto.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-drugi-skladnik.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-drugi-skladnik.css` | reguły z przedrostkiem `panel-drugi-skladnik-`, kolory i kroje wyłącznie ze zmiennych `css/strona.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy i przycisków pochodzą z `css/strona.css` i `css/konto.css`.
