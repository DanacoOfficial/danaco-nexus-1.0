// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/calendar/__tests__/draft.test.ts
// Responsibility:   Implements draft.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { adresBezSzkicu, MAX_OPIS, MAX_TYTUL, szkicZAdresu } from "../draft";

describe("szkic wydarzenia z adresu", () => {
  it("bez ?nowe=1 nie ma szkicu", () => {
    expect(szkicZAdresu("")).toBeNull();
    expect(szkicZAdresu("?tytul=Spotkanie")).toBeNull();
    expect(szkicZAdresu("?nowe=0&tytul=Spotkanie")).toBeNull();
  });

  it("czyta tytuł i opis", () => {
    const szkic = szkicZAdresu("?nowe=1&tytul=Artyku%C5%82%20o%20kalendarzu&opis=https%3A%2F%2Fexample.com%2Fa");
    expect(szkic).toEqual({ summary: "Artykuł o kalendarzu", description: "https://example.com/a" });
  });

  it("przycina tytuł do 200 znaków, a opis do 2000", () => {
    const szkic = szkicZAdresu(`?nowe=1&tytul=${"a".repeat(500)}&opis=${"b".repeat(5000)}`);
    expect(szkic?.summary).toHaveLength(MAX_TYTUL);
    expect(szkic?.description).toHaveLength(MAX_OPIS);
  });

  it("nie rozcina pary zastępczej przy przycinaniu", () => {
    const szkic = szkicZAdresu(`?nowe=1&tytul=${encodeURIComponent("😀".repeat(300))}`);
    expect(Array.from(szkic?.summary ?? "")).toHaveLength(MAX_TYTUL);
  });

  it("usuwa znaki sterujące i znaczniki kierunku tekstu, zostawia koniec wiersza", () => {
    const szkic = szkicZAdresu(`?nowe=1&tytul=${encodeURIComponent("Plan\u0007‮ dnia")}&opis=${encodeURIComponent("a\nb")}`);
    expect(szkic).toEqual({ summary: "Plan dnia", description: "a\nb" });
  });

  it("puste parametry dają pusty szkic, a formularz i tak się otwiera", () => {
    expect(szkicZAdresu("?nowe=1")).toEqual({ summary: "", description: "" });
  });
});

describe("adres po otwarciu formularza", () => {
  it("usuwa parametry szkicu i zostawia pozostałe", () => {
    expect(adresBezSzkicu("/m/kalendarz", "?nowe=1&tytul=x&opis=y&inny=1", "#a")).toBe("/m/kalendarz?inny=1#a");
    expect(adresBezSzkicu("/m/kalendarz", "?nowe=1&tytul=x", "")).toBe("/m/kalendarz");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
