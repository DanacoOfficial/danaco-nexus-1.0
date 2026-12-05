// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/__tests__/pricing-contract.ts
// Responsibility:   Implements pricing-contract.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Cennik Nexus Home w kształcie z umowy planów platformy (07.10.2026) — wspólna atrapa testów
// strony produktu, portalu i modułu płatności. Kwoty netto z umowy, brutto z VAT 23%.

import type { CennikPubliczny, PlanInfo } from "../api";

const LIMITY = { zadania_rownolegle: 4, automatyzacje: 0, konta: 1, plik_mb: 2048 };

function plan(pola: Partial<PlanInfo> & Pick<PlanInfo, "kod" | "nazwa" | "kolejnosc">): PlanInfo {
  return {
    opis: `Plan ${pola.nazwa}.`,
    bezplatny: false,
    znacznik: "",
    zawartosc: [`Zawartość planu ${pola.nazwa}`],
    aplikacje: ["nexus", "nexus-one", "nexus-mail"],
    uslugi: [],
    krotnosc_agenta: 0,
    kredyty_okresowo: 0,
    przestrzen_mb: 0,
    limity: LIMITY,
    cena_miesiac_gr: 0,
    cena_rok_gr: 0,
    cena_miesiac_brutto_gr: 0,
    cena_rok_brutto_gr: 0,
    stawka_vat: 23,
    do_kupienia: { miesiac: true, rok: true },
    ...pola,
  };
}

export const FREE = plan({ kod: "free", nazwa: "Nexus Free", kolejnosc: 1, bezplatny: true, do_kupienia: { miesiac: false, rok: false } });
export const STANDARD = plan({
  kod: "standard",
  nazwa: "Personal Standard",
  kolejnosc: 2,
  przestrzen_mb: 100,
  cena_miesiac_gr: 850,
  cena_rok_gr: 9350,
  cena_miesiac_brutto_gr: 1046,
  cena_rok_brutto_gr: 11501,
});
export const PREMIUM = plan({
  kod: "premium",
  nazwa: "Personal Premium",
  kolejnosc: 3,
  uslugi: ["agent"],
  krotnosc_agenta: 1,
  kredyty_okresowo: 4000,
  przestrzen_mb: 1024,
  cena_miesiac_gr: 8900,
  cena_rok_gr: 97900,
  cena_miesiac_brutto_gr: 10947,
  cena_rok_brutto_gr: 120417,
});
export const PROFESSIONAL = plan({
  kod: "professional",
  nazwa: "Professional",
  kolejnosc: 4,
  uslugi: ["agent"],
  krotnosc_agenta: 5,
  kredyty_okresowo: 20000,
  przestrzen_mb: 2048,
  limity: { ...LIMITY, zadania_rownolegle: 8 },
  cena_miesiac_gr: 24900,
  cena_rok_gr: 273900,
  cena_miesiac_brutto_gr: 30627,
  cena_rok_brutto_gr: 336897,
});
export const ULTRA = plan({
  kod: "ultra",
  nazwa: "Ultra AI",
  kolejnosc: 5,
  uslugi: ["agent"],
  krotnosc_agenta: 20,
  kredyty_okresowo: 80000,
  przestrzen_mb: 2048,
  limity: { ...LIMITY, zadania_rownolegle: 8 },
  cena_miesiac_gr: 88900,
  cena_rok_gr: 977900,
  cena_miesiac_brutto_gr: 109347,
  cena_rok_brutto_gr: 1202817,
});

export function cennikUmowy(pola: Partial<CennikPubliczny> = {}): CennikPubliczny {
  return {
    waluta: "pln",
    sprzedaz_aktywna: true,
    // Kolejność odwrotna celowo: strona ma układać plany według `kolejnosc`, nie według tablicy.
    plany: [ULTRA, PROFESSIONAL, PREMIUM, STANDARD, FREE],
    doladowania_gr: [2000, 5000, 10000, 15000, 20000],
    ...pola,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
