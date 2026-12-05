<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0055-print-messages-without-scripts-in-content.md -->
<!-- Responsibility:   Documents 0055-print-messages-without-scripts-in-content.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0055. Druk wiadomości bez skryptów w treści

| | |
|---|---|
| **Status** | przyjęta (uzupełnia ADR-0020) |
| **Data** | 2026-10-11 |

## Kontekst

ADR-0020 wymaga, aby treść wiadomości była w ramce z `sandbox` i CSP bez skryptów. Druk wymaga wywołania
`window.print()` w dokumencie z samą treścią (nagłówek wiadomości i treść, bez interfejsu aplikacji), a
`sandbox` bez `allow-modals` blokuje okno druku.

## Rozważone warianty

| Kryterium | Skrypt z hashem w CSP dokumentu druku | `allow-modals` w `sandbox` ramki czytnika | Druk strony czytnika (`@media print`) |
|---|---|---|---|
| Skrypty z treści wiadomości | nadal zablokowane (dozwolony tylko hash jednego znanego skryptu) | trzeba by dopuścić skrypty albo `allow-scripts` | brak skryptów |
| Zmiana izolacji czytnika | brak | osłabia | brak |
| Nagłówek wiadomości w wydruku | tak, dokument serwera | nie | zależy od układu strony |
| Ryzyko | niskie: hash stały w kodzie | wyższe | niskie, ale wydruk zawiera interfejs |

## Decyzja

Endpoint `/api/render?print=1&lang=pl|en` zwraca dokument z nagłówkiem (temat, Od, Do, DW, Data), treścią
oczyszczoną jak w czytniku i jednym skryptem `window.print()` po załadowaniu. CSP tego dokumentu:
`default-src 'none'`, `script-src 'sha256-<skrót tego skryptu>'`, obrazy tylko z własnego pochodzenia
(proxy obrazów), `frame-ancestors 'none'`, bez `sandbox`, bo dokument otwiera się w nowej karcie.
Skrypty z treści wiadomości są usuwane przez sanityzację (ADR-0020) i dodatkowo blokowane przez CSP,
bo ich skrót się nie zgadza.

## Konsekwencje

- Ramka czytnika zachowuje `sandbox` i CSP bez `script-src`.
- Język etykiet nagłówka wydruku wskazuje klient parametrem `lang` (język interfejsu); same etykiety są po stronie serwera.
- „Pokaż źródło” i „Pobierz .eml” korzystają z osobnego odczytu surowej wiadomości (`Blob`), nie z tego dokumentu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
