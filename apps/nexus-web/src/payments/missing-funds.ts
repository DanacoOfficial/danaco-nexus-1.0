// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/missing-funds.ts
// Responsibility:   Implements missing-funds.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odmowa 402 z braku środków (nagłówek `X-Nexus-Odmowa`). Inne odmowy 402 (limity planu)
// nagłówka nie mają.

export const NAGLOWEK_ODMOWY = "X-Nexus-Odmowa";
export const ODMOWA_BRAK_SRODKOW = "brak-srodkow";

const komunikaty = new Set<string>();

export function oznaczBrakSrodkow(komunikat: string): void {
  if (komunikat) komunikaty.add(komunikat);
}

export function czyBrakSrodkow(komunikat: string): boolean {
  return komunikaty.has(komunikat);
}

export function odpowiedzBrakuSrodkow(response: Response): boolean {
  return response.status === 402 && response.headers?.get(NAGLOWEK_ODMOWY) === ODMOWA_BRAK_SRODKOW;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
