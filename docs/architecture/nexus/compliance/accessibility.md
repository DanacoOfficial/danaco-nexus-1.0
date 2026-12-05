<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/accessibility.md -->
<!-- Responsibility:   Documents accessibility.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Dostępność usługi dla osób z niepełnosprawnościami

| | |
|---|---|
| **Status** | **Projekt do akceptacji** — czeka na ustalenie statusu mikroprzedsiębiorcy i opinię radcy prawnego. Nic z tego dokumentu nie jest opublikowane; teksty prawne przebudowuje i publikuje Nexus Home |
| **Data** | 2026-09-29 |
| **Dokumenty powiązane** | regulamin — dokumenty prawne w Nexus Home; pomiary interfejsu — raport pomiarów interfejsu etapu 2 |
| **Zasada** | Informacja o dostępności mówi tylko to, co potwierdza ocena interfejsu; brzmienie zatwierdza radca |

## 1. Skąd obowiązek

Ustawa z 26 kwietnia 2024 r. o zapewnianiu spełniania wymagań dostępności niektórych produktów i usług przez
podmioty gospodarcze (wdraża dyrektywę 2019/882, stosowana od 28 czerwca 2025 r.) nakłada na usługodawcę wymagania
dostępności i obowiązek informowania, jak usługa je spełnia. Do oceny radcy:

1. **Zakres.** Czy Nexus jest w całości usługą objętą ustawą, czy obowiązek dotyczy części, w której klient zawiera
   umowę na odległość (strona produktu, cennik, rejestracja, kasa) — jako usługi handlu elektronicznego.
2. **Wyłączenie.** Czy spółka korzysta z wyłączenia dla mikroprzedsiębiorców świadczących usługi i czy przy spółce
   holdingowej liczy się tylko jej własne zatrudnienie, obrót i sumę bilansową, czy także dane spółek powiązanych.
3. **Forma informacji.** Czy rozdział regulaminu (wariant B niżej) wystarcza, czy potrzebna jest także osobna strona.

## 2. Warianty

| Wariant | Kiedy | Co robimy | Kryterium planu naprawy |
|---|---|---|---|
| A | spółka jest mikroprzedsiębiorcą i wyłączenie obejmuje jej usługi | wpis w sekcji „Wpis dla wariantu A” tego dokumentu: dane, z których wynika status (rok obrotowy, zatrudnienie, obrót albo suma bilansowa, powiązania), data i kto ustalił; bez zmian w regulaminie | wpis z uzasadnieniem i datą |
| B | wyłączenie nie przysługuje | rozdział regulaminu z sekcji „Projekt rozdziału regulaminu (wariant B)” (po ocenie dostępności i opinii radcy), ta sama treść w witrynie; stała droga zgłaszania barier | regulamin w Nexus Home zawiera informację o dostępności |

Wymagania dostępności obowiązują w wariancie B niezależnie od tekstu w regulaminie — tekst tylko o nich informuje.
Część pracy już jest w kodzie (niżej), ale pełnej oceny interfejsu nie było: plan przewiduje ją w audycie powtórnym
interfejsu.

**Co wiemy dziś (29.09.2026, pomiary na odizolowanej instancji, bez oceny zgodności):** odsyłacze w tekście strony
produktu i portalu mają stałe podkreślenie — axe `link-in-text-block` 0 naruszeń w obu motywach i szerokościach 390
i 1440 px; nagłówek strony produktu w motywie jasnym ma kontrast ≥ 4,5:1 do tła pod literami; strona
produktu i portal mają odsyłacz „Przejdź do treści”, a portal przenosi fokus na nagłówek po zmianie strony.

## 3. Projekt rozdziału regulaminu (wariant B)

Brzmienie robocze do przeglądu radcy — miejsca w nawiasach kwadratowych uzupełnia ocena dostępności.

> **Dostępność dla osób z niepełnosprawnościami**
>
> 1. Usługodawca projektuje stronę produktu, portal i Aplikację tak, aby można było z nich korzystać przy użyciu
>    klawiatury, czytnika ekranu i powiększenia, zgodnie z wytycznymi WCAG 2.1 na poziomie AA [zakres zgodności
>    — według oceny dostępności].
> 2. Informacje o Usłudze, cenach i warunkach, formularze rejestracji i zakupu oraz dokumenty prawne są dostępne
>    w formie tekstowej, którą czytnik ekranu odczytuje w całości.
> 3. [Znane ograniczenia i sposób obejścia — według oceny dostępności.]
> 4. Bariery w dostępności i prośby o informacje w innej formie można zgłaszać na adres support@danaco-nexus.pl.
>    Usługodawca odpowiada w terminie [do ustalenia] i informuje o sposobie usunięcia bariery albo o dostępie
>    alternatywnym.
> 5. [Organ nadzoru nad spełnianiem wymagań dostępności usług i droga skargi — do wskazania przez radcę.]

Miejsce w regulaminie: osobny rozdział po rozdz. 11 („Dostępność usługi i etap rozwoju” dotyczy ciągłości działania,
nie dostępności dla osób z niepełnosprawnościami — przy publikacji warto zmienić jego tytuł, żeby się nie myliły).
Wejście w życie: z najbliższą wersją dokumentów prawnych publikowaną przez Nexus Home; zasada zapowiedzi zmian z wyprzedzeniem nie obowiązuje.

## 4. Wpis dla wariantu A

| Rok obrotowy | Zatrudnienie | Obrót | Suma bilansowa | Spółki powiązane uwzględnione? | Kto ustalił | Data |
|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
