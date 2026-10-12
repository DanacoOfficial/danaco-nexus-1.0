# pole-adresu

## Cel
Pole „Nazwa adresu” w formularzu zakładania konta: część przed `@<domena kont>` (domyślnie `@nexus.mail.pl`), podgląd
pełnego adresu i sprawdzanie dostępności w tle (`GET /api/konto/adres/dostepnosc?nazwa=…`, odpowiedź `dostepny`
i `powod`: `zajety`, `zastrzezony`, `zla_nazwa`). Adres konta jest jednocześnie loginem, skrzynką w Nexus Mail
i kontem przeglądarki Nexus One (decyzja 33). Odpowiedź dostępności jest podpowiedzią; o zajęciu rozstrzyga zaplecze
przy rejestracji (409).

## Kto korzysta
`js/zaloz-konto.js` montuje komponent w kontenerze `[data-komponent="pole-adresu"]`, gdy `GET /api/konto/stan`
zwraca niepuste `domena_kont`. Bez domeny kont (etap bez Nexus Mail) kontener zostaje ukryty, a formularz używa pola
„Adres e-mail”.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `pole-adresu.js` | `zamontuj(korzen, { domena, zadanie })`; buduje pole `nazwa` (`#r-nazwa`) | ręcznie | tak |
| `pole-adresu.css` | reguły z przedrostkiem `pole-adresu-` | ręcznie | tak |

## Punkty styku
Używa ogólnych klas formularza z `css/strona.css` (`pole`, `podpowiedz`, `blad`) i zmiennych motywu. Zasady nazwy
(3–40 znaków, nazwy zastrzeżone) powtarza zaplecze (`nexus_home/skrzynki_kont.py`) za Nexus Mail.

## Sprzątanie
Brak plików tymczasowych.
