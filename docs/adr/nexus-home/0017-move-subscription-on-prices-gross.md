<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-home/0017-move-subscription-on-prices-gross.md -->
<!-- Responsibility:   Documents 0017-move-subscription-on-prices-gross.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0017: Przeniesienie subskrypcji ze Stripe Tax na ceny brutto

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela: subskrypcje sprzed wyłączenia Stripe Tax przenieść od razu, nie przy odnowieniu); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `services/nexus-api/nexus_home/payments/prices_stripe.py`, `cli.py` (`subskrypcje-brutto`), `deploy/stripe-zaloz-produkty.py`, `docs/architecture/nexus/runbook.md` (rozdz. „Przeniesienie subskrypcji na ceny brutto bez Stripe Tax”)

## Kontekst

[ADR-0016](0016-prices-net-and-amount-gross-to-stripe.md) wyłączył Stripe Tax i zostawił subskrypcje założone wcześniej (cena netto, `automatic_tax` włączony po stronie Stripe) do osobnej decyzji. Właściciel zdecydował o przeniesieniu ich od razu. Konto Stripe jest wspólne z innymi produktami, a ceny netto Nexus 2.0 mają klucze `nexus_<plan>_month`/`_year`.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Polecenie `nexus-home-cli subskrypcje-brutto`: domyślnie tryb próbny, zmiany tylko z `--wykonaj` | zgodnie z wzorcem `plany-platformy`; administrator widzi liczbę i identyfikatory przed zmianą |
| 2 | Zakładanie cen brutto jest w module `ceny_stripe` i używają go polecenie oraz `stripe-create-products.py` | jedno miejsce logiki; skrypt zostaje dla samych cen |
| 3 | Kandydatów daje baza Home (konto z płatnym planem i identyfikatorem subskrypcji), nie lista subskrypcji Stripe | wspólne konto Stripe ma subskrypcje innych produktów, których nie wolno ruszyć |
| 4 | Subskrypcja przechodzi na cenę brutto tego samego planu i interwału (`items[0][price]`), z `automatic_tax[enabled]=false` i `proration_behavior=none`; po zmianie sprawdzany jest koniec okresu | zmiana ceny o tym samym interwale nie przesuwa terminu odnowienia ani nie nalicza proporcji |
| 5 | Przeniesienie wymaga jednej pozycji, miesiąca albo roku, braku harmonogramu i kwoty równej netto albo brutto z katalogu; inne subskrypcje trafiają do „do ręcznego sprawdzenia” (kod wyjścia 1) | nie zmieniamy subskrypcji o nietypowej cenie, na przykład umówionej z klientem |
| 6 | Klucz idempotencji z identyfikatorów subskrypcji i ceny; ponowne uruchomienie pomija subskrypcje na cenie brutto bez podatku | powtórka po błędzie sieci nie daje drugiej zmiany |
| 7 | Dziennik: wpis `ceny_brutto` w `administracja_czynnosci` (identyfikatory subskrypcji i cen); wynik polecenia bez adresów i nazwisk | wpis znika razem z kontem jak inne wpisy administracyjne |
| 8 | Doładowania nie mają cen w Stripe (kwotę składa kasa przez `price_data`, już brutto), więc nie ma czego zakładać | stan kodu |
| 9 | Kolejność: wdrożenie Home z `main`, tryb próbny, `--wykonaj` | wersja z `main` zna klucze `_brutto` i zapamiętuje identyfikatory cen; wersja produkcyjna `927a35f6` zna tylko klucze netto (szczegóły w runbooku, rozdz. „Przeniesienie subskrypcji na ceny brutto bez Stripe Tax”) |

| 10 | Powrót: `subskrypcje-brutto --cofnij` (próbny; zmiany z `--cofnij --wykonaj`) przywraca subskrypcje wyłącznie z dziennika na cenę netto i dawny `automatic_tax` (zapisywany w wpisie jako `podatek_przed`), `proration_behavior=none`, ten sam okres; idempotentny; cena zmieniona od przeniesienia, harmonogram, kilka pozycji albo nieaktywna dawna cena nie są cofane i dają kod 1; wpis `ceny_brutto_cofniete` | każdy krok listy wydania ma polecenie powrotu, a powrót nie dotyka subskrypcji spoza dziennika |

## Konsekwencje

- Polecenie wymaga klucza Stripe w pliku (`DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE`) i uruchomienia przez administratora z uprawnieniami do plików sekretów etapu; w tej wersji nie uruchomiono go na żadnym etapie.
- Subskrypcje odrzucone przez regułę 5 wymagają zmiany w panelu Stripe albo zmiany planu w portalu rozliczeń.
- Cena brutto planu zmieniona w katalogu wymaga ponownego `stripe-create-products.py`; dotychczasowe subskrypcje zostają przy cenie, którą płacą.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
