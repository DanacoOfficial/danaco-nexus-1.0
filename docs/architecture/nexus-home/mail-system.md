<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/mail-system.md -->
<!-- Responsibility:   Documents mail-system.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Poczta systemowa

| | |
|---|---|
| **Produkt** | Danaco Nexus Home |
| **Rodzaj** | Konta, logowanie, plany i płatności platformy Danaco Nexus |
| **Opis** | Nexus Home prowadzi konta użytkowników platformy Danaco Nexus, loguje je do aplikacji jako dostawca OpenID Connect oraz obsługuje plany, płatności Stripe i kredyty. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| Pole | Wartość |
|---|---|
| **Tytuł** | Poczta systemowa |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, administrator Nexus Home |
| **Przeznaczenie** | Opisuje wiadomości e-mail wysyłane przez Home, ich wyzwalacze, kolejkę i szablony, żeby dodać albo zmienić wiadomość bez naruszenia zasad dostarczania. |
| **Zakres** | zasady kolejki, katalog wiadomości i wyzwalaczy, adres odbiorcy, zestawienie z listą kontrolną Nexusa, obrazy i kroje wiadomości |
| **Poza zakresem** | skrzynki użytkowników (prowadzi je Nexus Mail), konfiguracja konta SMTP ([Runbook](runbook.md), rozdz. „Poczta systemowa”) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [Konta i sesje](accounts-and-sessions.md) · [Plany i płatności](payments/plans-and-payments.md) · [Runbook](runbook.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_accounts/mail/` (szablony w `templates/`, opisy i zmienne w `templates/messages.json`), `services/nexus-api/nexus_home/payments/notifications.py`, `services/nexus-api/nexus_home/payments/events.py`, `services/nexus-api/nexus_home/apps.py`, `services/nexus-api/nexus_accounts/admin.py`; lista kontrolna Nexusa `nexus/dokumentacja/mail/list-control.md` (27 wierszy, 14 dotyczy kont, planów i płatności) |
| **Zasada nadrzędna** | Wiadomość o koncie wychodzi niezależnie od zgód marketingowych; błąd kolejkowania nie cofa operacji, której dotyczy. |

## Spis treści

1. [Zasady](#1-zasady)
2. [Wiadomości wysyłane przez Home](#2-wiadomości-wysyłane-przez-home)
3. [Adres odbiorcy](#3-adres-odbiorcy)
4. [Zestawienie z listą kontrolną Nexusa](#4-zestawienie-z-listą-kontrolną-nexusa)
5. [Obrazy i kroje wiadomości](#5-obrazy-i-kroje-wiadomości)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Zasady

Wiadomość trafia do kolejki `poczta_kolejka` i wychodzi przez konto `noreply` ([Runbook](runbook.md),
rozdz. „Poczta systemowa”). Wiadomości zdarzeń planu i dostępu kolejkuje `kolejka.zakolejkuj_raz` z kluczem
deduplikacji: ponowione zdarzenie Stripe albo ponowione obciążenie nie wysyła drugiej wiadomości. Błąd
kolejkowania nie cofa obsługi płatności i trafia do dziennika. Wysłane wiadomości znikają z kolejki po
30 dniach. Wszystkie wiadomości są informacjami o koncie, więc wychodzą niezależnie od zgód
marketingowych.

---

## 2. Wiadomości wysyłane przez Home

| Kod | Zdarzenie | Klucz deduplikacji |
|---|---|---|
| `potwierdzenie-adresu` | rejestracja konta z adresem spoza domeny kont, ponowne wysłanie odsyłacza | kolejka bez klucza |
| `reset-hasla` | prośba o odzyskanie hasła | kolejka bez klucza |
| `haslo-zmienione` | zmiana hasła | kolejka bez klucza |
| `zabezpieczenia-zmienione` | zmiana drugiego składnika albo kluczy dostępu | kolejka bez klucza |
| `zmiana-adresu-potwierdz`, `zmiana-adresu-prosba`, `zmiana-adresu-wykonana` | zmiana adresu konta spoza domeny kont | kolejka bez klucza |
| `konto-usuniete` | usunięcie konta; tylko gdy konto ma adres kontaktowy albo adres spoza domeny kont | kolejka bez klucza |
| `konto-zablokowane`, `konto-odblokowane` | blokada i odblokowanie konta; wychodzą zawsze, bez powodu czynności ([ADR-0014](../../adr/nexus-home/0014-messages-about-lock-default-enabled.md)) | kolejka bez klucza |
| `zmiana-dokumentow` | `nexus-home-cli zmiana-dokumentow --wyslij`: informacja o nowej wersji regulaminu lub polityki prywatności, bez wymaganego wyprzedzenia | jeden raz na konto i zmianę |
| `wiadomosc-z-formularza` | formularz kontaktowy (do pomocy) | kolejka bez klucza |
| `plan-aktywny` | `invoice.paid`: zakup albo zmiana planu | `plan-aktywny:{faktura}` |
| `odnowienie-zapowiedz` | `invoice.upcoming`: kwota i dzień pobrania z podglądu faktury | `odnowienie-zapowiedz:{subskrypcja}:{termin}` |
| `platnosc-przyjeta` | `invoice.paid` odnowienia, doładowanie dostępu | `platnosc-przyjeta:{faktura lub sesja}` |
| `platnosc-nieudana` | `invoice.payment_failed`; przy `invoice.payment_action_required` wariant „potwierdź płatność” | `platnosc-nieudana:{faktura}:{wariant}` |
| `rezygnacja-przyjeta` | rezygnacja na koniec okresu | `rezygnacja:{subskrypcja}:{koniec}` |
| `plan-zakonczony` | `customer.subscription.deleted` | `plan-zakonczony:{subskrypcja}` |
| `dostep-konczy-sie` | obciążenie w księdze kredytów przenosi wykorzystanie przydziału przez 85% (`kredyty.PROG_OSTRZEZENIA`), dostęp jeszcze jest | `dostep-konczy-sie:{konto}:{okres}`; okres to koniec okresu subskrypcji albo miesiąc kalendarzowy |
| `dostep-wyczerpany` | obciążenie zmniejsza saldo poniżej progu zlecenia | `dostep-wyczerpany:{konto}:{klucz obciążenia}` |
| `nowe-logowanie` | logowanie z przeglądarki i sieci nieużywanych od 90 dni; pierwsze logowanie konta nie wysyła; wychodzi domyślnie; przełącznik `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL=false` ją wyłącza | kolejka bez klucza |
| `plan-wznowiony` | `customer.subscription.updated`, w którym `cancel_at_period_end` przestało być prawdą; wychodzi domyślnie, tym samym przełącznikiem da się ją wyłączyć | zależy od zdarzenia |

`odnowienie-zapowiedz` wychodzi tylko przy rozpoznanej subskrypcji planu i koncie Home; termin to
`next_payment_attempt`, a bez niego `period_end` podglądu. Stripe wysyła `invoice.upcoming` na ustawioną
liczbę dni przed odnowieniem; ustawienie jest w panelu Stripe i należy do właściciela.

Przełącznik `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL` (domyślnie włączony) zapisuje też skróty urządzeń kont
(`portal_znane_urzadzenia`). Odcisk nieużywany od 90 dni przestaje być uznawany za znany.

---

## 3. Adres odbiorcy

Wiadomość kolejkowana na adres konta (login) wychodzi na **adres kontaktowy** konta
(`portal_users.adres_kontaktowy`), jeżeli jest ustawiony; w przeciwnym razie na adres konta. Dotyczy to
odzyskiwania hasła, powiadomień o koncie i blokady. Wiadomość na inny adres (na przykład potwierdzenie
zmiany adresu na nowy adres) zostaje wysłana tam, dokąd skierowano ją przy kolejkowaniu. Konto w domenie
kont bez adresu kontaktowego dostaje pocztę do własnej skrzynki.

---

## 4. Zestawienie z listą kontrolną Nexusa

Wiersze listy (`list-control.md`, rozdz. 6) i ich wykonawca:

| Wiersz listy | Kod listy | Wysyła | Uwaga |
|---|---|---|---|
| 1 | `potwierdzenie-adresu` | Home | szablon Home |
| 2 | `reset-hasla` | Home | |
| 3 | `haslo-zmienione` | Home | |
| 4 | `nowe-logowanie` | Home za przełącznikiem | patrz rozdz. „Wiadomości wysyłane przez Home” |
| 5 | `konto-usuniete` | Home | |
| 8 | `plan-aktywny` | Home | także zmiana planu (wiersz 11) |
| 9 | `platnosc-przyjeta` | Home | |
| 10 | `odnowienie-wkrotce` | Home jako `odnowienie-zapowiedz` | dla każdego planu, nie tylko rocznego |
| 11 | `plan-zmieniony` | Home jako `plan-aktywny` | `subscription_update` |
| 12 | `rezygnacja-przyjeta` | Home | |
| 13 | `plan-wznowiony` | Home za przełącznikiem | patrz rozdz. „Wiadomości wysyłane przez Home” |
| 14 | `plan-zakonczony` | Home | |
| 15 | `platnosc-nieudana` | Home | |
| 16 | `platnosc-wymaga-potwierdzenia` | Home jako `platnosc-nieudana` z wariantem „potwierdź” | |
| 17 | `dostep-przedluzony` | Home jako `platnosc-przyjeta` („przedłużenie dostępu”) | |
| 18, 19 | `dostep-konczy-sie`, `dostep-wyczerpany` | Home | |
| 23 | `zmiana-dokumentow` | Home | informacyjna |
| 24 | `pierwsze-zadanie` | Nexus, domyślnie włączona (przełącznik aktywacyjny po stronie Nexusa) | zdarzenie z aplikacji; Home nie wysyła tej wiadomości |
| 25 | `strony-wycofanie` | Nexus | limity stron to sprawa aplikacji |
| 26, 27 | `kontakt-zespol`, `kontakt-potwierdzenie` | Nexus | formularz kontaktowy witryny Nexusa; Home ma własną `wiadomosc-z-formularza` |
| 6, 7 | `okres-probny-*` | nikt | katalog planów Home nie ma okresów próbnych |
| 20–22 | `zaproszenie-do-grupy`, `grupa-*` | nikt | plan Grupa odpadł z umową planów z 07.10.2026 |

Wiadomości Home spoza listy Nexusa: `zabezpieczenia-zmienione`, `zmiana-adresu-*` (3),
`konto-zablokowane`, `konto-odblokowane` i `wiadomosc-z-formularza`. Lista jest w repozytorium Nexusa i tam
wymaga aktualizacji wierszy 4, 6–13, 18–22 (decyzja: przenieść do Home albo wygasić).

---

## 5. Obrazy i kroje wiadomości

Szablony wskazują `{{ zasoby }}/…`, czyli `{adres witryny}/marka/e-mail/v1/…`
(`DANACO_NEXUS_1_HOME_MAIL_ADDRESS_SITES`, domyślnie `https://danaco-nexus.pl`). Pliki leżą w
`strona/brand/e-mail/v1/` (`signet.png`, `monogram.png`, `welcome-light.png`, `kroje/`) i serwuje je
strona Home. W grafikach występują tylko zatwierdzone znaki Nexusa. Katalog jest wersjonowany: zmiana
znaku to nowy katalog `v2`, bo wysłane wiadomości nadal wskazują `v1`.

Serwer Caddy (`platforma/caddy/danaco-nexus-home.caddy`) przekazuje dziś `/marka/e-mail/*` do aplikacji Nexus.
Po wydaniu strony z tym katalogiem trzeba usunąć `/marka/e-mail/*` z `@zgodnosc_aplikacji` (zostawić
nagłówki `@marka_email`), wtedy pliki podaje Home.

---

## 6. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy kod z rozdz. „Wiadomości wysyłane przez Home” ma szablon HTML, tekstowy i wpis w `wiadomosci.json` | `services/nexus-api/tests/test_mail.py` |
| Każdy plik użyty w szablonach istnieje w `strona/brand/e-mail/v1/` | test `test_obrazy_wiadomosci_leza_w_stronie_home` |
| Ponowione zdarzenie Stripe nie wysyła drugiej wiadomości | `services/nexus-api/tests/test_mail.py`, `services/nexus-api/tests/test_payments.py` |
| Wiadomości o blokadzie wychodzą bez przełącznika | `services/nexus-api/tests/test_log.py` |
| Wiadomość o zmianie dokumentów nie wymaga wyprzedzenia | `services/nexus-api/tests/test_mail.py` |

---

*Koniec dokumentu. Poczta systemowa — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
