// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/phone-carousel.ts
// Responsibility:   Provides the phone carousel classes for card lists on the product page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

/**
 * Klasy listy kart, która na telefonie (poniżej 640 px) układa się w poziomą karuzelę z przyciąganiem
 * zamiast kolumny jedna pod drugą. Strona produktu miała na telefonie około 43 000 px, a najdłuższe
 * sekcje to właśnie kolumny kart. Od 640 px lista wraca do siatki zapisanej obok tych klas.
 *
 * Lista wychodzi poza margines pasma (`-mx-5` i `px-5` jak w `PASMO`), więc kolejna karta wystaje
 * przy krawędzi ekranu i widać, że listę przewija się w bok. Karta ma 85% szerokości ekranu.
 * Lista z przewijaniem musi przyjmować fokus (WCAG 2.1.1, reguła axe `scrollable-region-focusable`),
 * dlatego komponent ustawia na niej `tabIndex={0}` i etykietę.
 */
export const KARUZELA_TELEFONU =
  "max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:gap-4 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-3 max-sm:scroll-px-5 max-sm:*:w-[85%] max-sm:*:shrink-0 max-sm:*:snap-start";

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
