<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_home/payments/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# platnosci

## Cel

Plany, subskrypcje, faktury, kupony, kredyty i obsługa zdarzeń Stripe (bez biblioteki `stripe`, przez REST). Opis tras, zdarzeń i zmiennych: `dokumentacja/platnosci/`.

## Kto korzysta

`api/payments.py` (trasy), `nexus_accounts/api/account.py` (plan konta w profilu), `aplikacje.py` (rozliczenie dla aplikacji), `behavior_data.py` i `plans_manual.py`, polecenia `nexus-home-cli platnosci` i `marza`, testy `test_platnosci*.py`, `test_kredyty.py`, `test_margin.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `prices_stripe.py` | ceny brutto planów w Stripe i przeniesienie subskrypcji ze Stripe Tax (`nexus-home-cli subskrypcje-brutto`, `deploy/stripe-zaloz-produkty.py`) | zespół (git) | tak |
| `alarm_allocation.py` | alarm: wpłata bez przydziału w księdze kredytów | zespół (git) | tak |
| `klient.py` | protokół operacji Stripe i klient HTTP (`httpx`), w tym natychmiastowe zakończenie subskrypcji | zespół (git) | tak |
| `konfiguracja.py` | klucze Stripe, klucze wyszukiwania cen, okresy rozliczeniowe | zespół (git) | tak |
| `kredyty.py` | saldo, przydziały, obciążenia i historia kredytów oraz doładowanie dostępu | zespół (git) | tak |
| `marza.py` | tygodniowy raport marży planów | zespół (git) | tak |
| `model.py` | tabele: plany, subskrypcje, faktury, kupony, dziennik zdarzeń Stripe | zespół (git) | tak |
| `plans.py` | katalog planów, plany ręczne (`bez_limitu`, `pro_goscinny`) i ceny | zespół (git) | tak |
| `signature.py` | weryfikacja podpisu webhooka Stripe | zespół (git) | tak |
| `notifications.py` | wiadomości o planie i płatnościach | zespół (git) | tak |
| `states.py` | stany sprzedaży i subskrypcji z komunikatami dla interfejsu | zespół (git) | tak |
| `sync_buyers.py` | dane konta w kliencie Stripe po zmianie profilu lub adresu | zespół (git) | tak |
| `uprawnienia.py` | plan konta, usługi i limity rozstrzygane po stronie serwera | zespół (git) | tak |
| `uslugi.py` | zakup planu, portal rozliczeniowy, subskrypcja, faktury, kupony | zespół (git) | tak |
| `zdarzenia.py` | zdarzenia webhooka Stripe: dziennik, idempotencja, zmiana stanu, ponowienia | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
