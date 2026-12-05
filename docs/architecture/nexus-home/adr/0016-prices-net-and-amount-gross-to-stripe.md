<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0016-prices-net-and-amount-gross-to-stripe.md -->
<!-- Responsibility:   Documents 0016-prices-net-and-amount-gross-to-stripe.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0016: Ceny netto, VAT z konfiguracji i kwota brutto do Stripe

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/payments/{uslugi,plany,konfiguracja,kredyty,zdarzenia}.py`, `api/payments.py`, `zgody.py`, `deploy/stripe-zaloz-produkty.py`, `strona/js/{plany,cennik}.js`, `deploy/documents/content.json` (regulamin 1.5)

## Kontekst

Przed zmianą VAT liczył Stripe Tax z adresu klienta (`automatic_tax`), co wymaga rejestracji VAT w Stripe. Właściciel wyłączył Stripe Tax: cennik ma być netto z dopiskiem „+ VAT”, a przed płatnością użytkownik ma zatwierdzić kwotę brutto.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Sesje Checkout nie niosą `automatic_tax`; zostają zbieranie adresu rozliczeniowego, aktualizacja nazwy i adresu klienta oraz numeru podatkowego (`tax_id_collection`) | kasa nie zależy od rejestracji VAT w Stripe, a dane nabywcy trafiają na fakturę |
| 2 | Stawka VAT pochodzi z konfiguracji (`DANACO_NEXUS_1_HOME_PAYMENTS_RATE_VAT`, domyślnie 23); funkcja `plany.brutto(netto, stawka)` zaokrągla handlowo | jedno źródło stawki dla cennika, ekranu potwierdzenia, cen Stripe i doładowań |
| 3 | Do Stripe idzie kwota brutto jako **cena brutto planu** (obiekt cena w Stripe z kwotą brutto), a nie linia z podatkiem: kwota netto z katalogu plus VAT. Subskrypcja odnawia się tą samą ceną | zgodne z obecnym modelem (cena Stripe wyszukiwana po kluczu, kwota sprawdzana względem katalogu); stała stawka podatku w Stripe wymagałaby obiektów podatkowych i rejestracji |
| 4 | Ceny brutto mają osobne klucze wyszukiwania `nexus_<plan>_month_brutto` i `nexus_<plan>_year_brutto`; `stripe-create-products.py` zakłada je z kwotą brutto (bez `tax_behavior`) | wspólne konto Stripe ma ceny netto Nexus 2.0 pod kluczami bez przyrostka; skrypt ich nie rusza i nie przenosi |
| 5 | `_cena_planu` odmawia kasy (409), gdy cena Stripe różni się od netto z katalogu powiększonego o VAT | kasa nie pobierze kwoty innej niż zatwierdzona |
| 6 | Doładowanie: kwoty z cennika (20, 50, 100, 150, 200 zł) są netto; `price_data.unit_amount` to brutto; kredyty liczone od kwoty netto (30 za złotówkę netto). Webhook zamienia wpłatę brutto na kwotę netto z cennika (`kredyty.kwota_netto_z_brutto`), a wpłata spoza cennika nie daje kredytów | jedna zasada „cena netto + VAT” dla planów i doładowań |
| 7 | Ekran potwierdzenia przed przekazaniem do Stripe (okno `dialog` w `plans.js`): cena netto, VAT (stawka z cennika) i kwota brutto; przycisk „Zatwierdzam kwotę brutto …” oraz „Wróć” | kwotę brutto zatwierdza użytkownik przed kasą |
| 8 | Serwer wymaga trzeciego potwierdzenia `zgoda_kwota_brutto` (422 bez niego); gdy żądanie niesie `kwota_brutto_gr`, musi równać się kwocie liczonej przez serwer (409 przy różnicy). Zatwierdzenie jest zapisane w rejestrze zgód (`kwota-brutto`) z brzmieniem kwoty | dowód, jaką kwotę użytkownik zatwierdził |
| 9 | Regulamin w wersji 1.5 (rozdz. 5): ceny netto, VAT ze stawki obowiązującej w dniu zakupu, zatwierdzenie kwoty brutto, rabat liczony od brutto, faktury z netto, VAT i brutto | zgodność dokumentu z działaniem |

## Konsekwencje

- Subskrypcje założone przed tą decyzją mają ceny netto i `automatic_tax` ustawiony po stronie Stripe; Home nie zmienia ich samodzielnie. Zmiana planu w portalu przenosi subskrypcję na ceny brutto, a konto z subskrypcją na starej cenie pozostaje do decyzji właściciela (migracja nie jest częścią tej zmiany; NIEZNANE, czy są takie konta poza testowymi).
- Kod rabatowy działa na cenie brutto (procentowo bez różnicy, kwotowo — od brutto).
- Raport marży liczy VAT zawarty w fakturach brutto ze stawki parametru `stawka_vat_proc` (domyślnie 23); przy zmianie stawki w konfiguracji parametr należy ustawić tak samo (`nexus-home-cli marza --ustaw stawka_vat_proc=…`).
- Wymaga założenia cen brutto w Stripe (`deploy/stripe-zaloz-produkty.py`) przed wydaniem; bez nich zakup planu odpowiada komunikatem „Ten plan nie jest jeszcze w sprzedaży”.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
