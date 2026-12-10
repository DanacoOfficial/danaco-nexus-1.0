<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/js/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# js

## Cel

Moduły ES stron `danaco-nexus.pl`: żądania do `/api/account/*`, formularze konta, panel konta, plany i płatności, cennik oraz strona Nexus One. Bez zależności zewnętrznych; skrypty komponentów leżą przy komponentach (`../components/`).

## Kto korzysta

Strony z `strona/` (HTML ładuje moduły przez `<script type="module">`) i testy przeglądarkowe w `e2e/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `api.js` | żądania do `/api/account/*` z nagłówkiem `X-Nexus-Request`, komunikaty błędów, bezpieczne przejście na adres powrotu | zespół (git) | tak |
| `pricing.js` | wspólny moduł cennika: karty planów z katalogu serwera, przełącznik okresu, plan obecny i wybrany | zespół (git) | tak |
| `elements.js` | budowa elementów DOM, odmiana, potwierdzenie dwuklikiem, formaty czasu dla komponentów panelu | zespół (git) | tak |
| `form.js` | walidacja pól, stan „w toku”, komunikaty formularza, pokazywanie hasła | zespół (git) | tak |
| `contact.js` | formularz kontaktowy na stronie `/contact` | zespół (git) | tak |
| `account-forms.js` | formularze logowania i zakładania konta | zespół (git) | tak |
| `menu-session.js` | menu nawigacji i przełączenie „Zaloguj się” na „Twoje konto” | zespół (git) | tak |
| `nexus-one.js`, `nexus-one-index.js`, `nexus-one-state.js` | strona produktu Nexus One: lista pobrań z sumami, odczyt wykazu pobrań, etykieta „Dostępny” | zespół (git) | tak |
| `nexus-mail-state.js` | etykieta „Dostępna” przy Nexus Mail na stronie głównej, gdy konfiguracja etapu (`GET /api/account/apps`) podaje adres wejścia poczty | zespół (git) | tak |
| `new-password.js`, `recover-password.js`, `confirm-address.js`, `confirm-change-address.js`, `token-odsylacza.js` | strony z odsyłaczy w wiadomościach; `token-odsylacza.js` czyta token z fragmentu adresu i usuwa go z paska adresu | zespół (git) | tak |
| `panel.js`, `panel-apps.js` | panel konta i jego sekcja „Aplikacje” | zespół (git) | tak |
| `administration.js` | strona `/administration`: montaż panelu „Lejek” (komponent `panel-funnel`) | zespół (git) | tak |
| `plans.js` | strona planów i płatności: plan, doładowanie, zmiana planu, kupon, zgody, faktury, podświetlenie planu z rejestracji | zespół (git) | tak |
| `product-card.js` | karty produktów strony głównej | zespół (git) | tak |
| `page.js` | strona główna: menu, okno logowania i zakładania konta, cennik, karty produktów | zespół (git) | tak |
| `webauthn.js` | konwersja danych WebAuthn między przeglądarką a API kluczy dostępu | zespół (git) | tak |
| `login.js`, `create-account.js` | strony `/login` i `/create-account` (montaż komponentów formularza) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny moduł usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
