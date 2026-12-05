// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/trace-login.ts
// Responsibility:   Implements trace-login.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { adresLogowania } from "./account-home";
import { SCIEZKA } from "./shell/route";

/** Ślad „ktoś się tu logował” — podpowiedź dla przycisku na stronie produktu
 * („Otwórz aplikację” zamiast „Zaloguj się”).
 *
 * Nie jest to stan sesji i nie wolno go tak używać: o tym, kto patrzy, rozstrzyga wyłącznie
 * odpowiedź serwera. Nieaktualny ślad prowadzi najwyżej na ekran logowania, a jego brak
 * (prywatne okno, wyczyszczone dane, zablokowane `localStorage`) niczego nie psuje.
 */
const SLAD_LOGOWANIA = "dn:byl-zalogowany";

export function bylZalogowany(): boolean {
  try {
    return localStorage.getItem(SLAD_LOGOWANIA) === "1";
  } catch {
    return false;
  }
}

export function zapamietajZalogowanie(tak: boolean): void {
  try {
    if (tak) localStorage.setItem(SLAD_LOGOWANIA, "1");
    else localStorage.removeItem(SLAD_LOGOWANIA);
  } catch {
    /* prywatne okno albo zablokowane dane witryny — podpowiedź jest opcjonalna */
  }
}

/** Logowanie ze strony produktu: wprost kontem Nexus Home, z powrotem do okna aplikacji. */
export const WEJSCIE_LOGOWANIA = { adres: adresLogowania(SCIEZKA.czat), etykieta: "Zaloguj się" };

/** Wejście do aplikacji ze strony produktu: zalogowany idzie prosto do okna, pozostali logują się w Home. */
export function wejscieDoAplikacji(): { adres: string; etykieta: string } {
  return bylZalogowany() ? { adres: SCIEZKA.czat, etykieta: "Otwórz aplikację" } : WEJSCIE_LOGOWANIA;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
