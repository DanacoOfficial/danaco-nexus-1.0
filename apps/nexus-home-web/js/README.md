<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# js

## Cel

Moduły ES stron `danaco-nexus.pl`: żądania do `/api/konto/*`, formularze konta, panel konta, plany i płatności, cennik oraz strona Nexus One. Bez zależności zewnętrznych; skrypty komponentów leżą przy komponentach (`../komponenty/`).

## Kto korzysta

Strony z `strona/` (HTML ładuje moduły przez `<script type="module">`) i testy przeglądarkowe w `e2e/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `api.js` | żądania do `/api/konto/*` z nagłówkiem `X-Nexus-Request`, komunikaty błędów, bezpieczne przejście na adres powrotu | zespół (git) | tak |
| `cennik.js` | wspólny moduł cennika: karty planów z katalogu serwera, przełącznik okresu, plan obecny i wybrany | zespół (git) | tak |
| `elementy.js` | budowa elementów DOM, odmiana, potwierdzenie dwuklikiem, formaty czasu dla komponentów panelu | zespół (git) | tak |
| `formularz.js` | walidacja pól, stan „w toku”, komunikaty formularza, pokazywanie hasła | zespół (git) | tak |
| `kontakt.js` | formularz kontaktowy na stronie `/kontakt` | zespół (git) | tak |
| `konto-formularze.js` | formularze logowania i zakładania konta | zespół (git) | tak |
| `menu-sesja.js` | menu nawigacji i przełączenie „Zaloguj się” na „Twoje konto” | zespół (git) | tak |
| `nexus-one.js`, `nexus-one-wykaz.js`, `nexus-one-stan.js` | strona produktu Nexus One: lista pobrań z sumami, odczyt wykazu pobrań, etykieta „Dostępny” | zespół (git) | tak |
| `nowe-haslo.js`, `odzyskaj-haslo.js`, `potwierdz-adres.js`, `potwierdz-zmiane-adresu.js`, `token-odsylacza.js` | strony z odsyłaczy w wiadomościach; `token-odsylacza.js` czyta token z fragmentu adresu i usuwa go z paska adresu | zespół (git) | tak |
| `panel.js`, `panel-aplikacje.js` | panel konta i jego sekcja „Aplikacje” | zespół (git) | tak |
| `administracja.js` | strona `/administracja`: montaż panelu „Lejek” (komponent `panel-lejek`) | zespół (git) | tak |
| `plany.js` | strona planów i płatności: plan, doładowanie, zmiana planu, kupon, zgody, faktury, podświetlenie planu z rejestracji | zespół (git) | tak |
| `produkt-karta.js` | karty produktów strony głównej | zespół (git) | tak |
| `strona.js` | strona główna: menu, okno logowania i zakładania konta, cennik, karty produktów | zespół (git) | tak |
| `webauthn.js` | konwersja danych WebAuthn między przeglądarką a API kluczy dostępu | zespół (git) | tak |
| `zaloguj.js`, `zaloz-konto.js` | strony `/zaloguj` i `/zaloz-konto` (montaż komponentów formularza) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny moduł usuwa się poleceniem `git rm` razem z wpisem w wykazie.
