// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/__tests__/regression-pricing.test.ts
// Responsibility:   Implements regression-pricing.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Regresje cennika portalu na planach Nexus Home (umowa planów platformy): odmiana „zadań naraz”,
// zakres pracy asystenta z krotności planu, ceny netto i brak dawnych planów.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cennik } from "../../portal/pages/pricing";
import { opisZakresuPracy, platnosciApi, zadaniaNaraz } from "../api";
import { cennikUmowy, PREMIUM, PROFESSIONAL, STANDARD, ULTRA } from "./pricing-contract";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function wyrenderujCennik(): Promise<string> {
  vi.spyOn(platnosciApi, "cennikPubliczny").mockResolvedValue(cennikUmowy());
  render(createElement(Cennik));
  await waitFor(() => expect(screen.getAllByText(/Ultra AI/).length).toBeGreaterThan(0));
  return (document.body.textContent || "").replace(/\s+/g, " ");
}

describe("regresje cennika", () => {
  it("osiem zadań naraz — bez formy „8 zadania” na kartach i w opisach", async () => {
    const tekst = await wyrenderujCennik();
    expect(tekst).toContain(zadaniaNaraz(8));
    expect(tekst).not.toMatch(/\b(8|osiem|Osiem) zadania\b/);
    expect(opisZakresuPracy(PROFESSIONAL)).toContain("8 zadań naraz");
    expect(opisZakresuPracy(PREMIUM)).toContain("4 zadania naraz");
  });

  it("opis zakresu pracy: asystent i krotność z planu, bez słowa „kredyt”", () => {
    expect(opisZakresuPracy(STANDARD)).toBe("Bez asystenta Nexus");
    expect(opisZakresuPracy(PREMIUM)).toBe("Podstawowy zakres pracy asystenta · 4 zadania naraz");
    expect(opisZakresuPracy(PROFESSIONAL)).toBe("5 razy więcej pracy asystenta niż w podstawowym zakresie · 8 zadań naraz");
    expect(opisZakresuPracy(ULTRA)).toBe("20 razy więcej pracy asystenta niż w podstawowym zakresie · 8 zadań naraz");
    for (const plan of [STANDARD, PREMIUM, PROFESSIONAL, ULTRA]) expect(opisZakresuPracy(plan)).not.toMatch(/kredyt/i);
  });

  it("karty idą w kolejności cennika, z ceną netto, bez okresu próbnego i dawnych planów", async () => {
    const tekst = await wyrenderujCennik();
    const kolejnosc = ["Nexus Free", "Personal Standard", "Personal Premium", "Professional", "Ultra AI"].map((nazwa) =>
      tekst.indexOf(nazwa),
    );
    expect(kolejnosc).toEqual([...kolejnosc].sort((a, b) => a - b));
    expect(tekst).toMatch(/89\s?zł miesięcznie netto/);
    expect(tekst).toMatch(/netto \+ 23% VAT/);
    expect(tekst).not.toMatch(/brutto|109,47/);
    expect(tekst).not.toMatch(/próbn|Osobist|Grupa|\/wyprobuj/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
