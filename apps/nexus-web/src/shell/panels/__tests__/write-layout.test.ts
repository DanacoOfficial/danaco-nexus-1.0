// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/write-layout.test.ts
// Responsibility:   Implements write-layout.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { KLUCZ_UKLADU_PANELI, odczytajUklad, zapiszUklad, zapomnijUklad } from "../use-layout-panels";
import { ukladDomyslny } from "../model";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("zapis układu paneli", () => {
  it("wylogowanie usuwa zapisany układ", () => {
    zapiszUklad(ukladDomyslny({ rodzaj: "rozmowa", id: "a" }));
    expect(window.localStorage.getItem(KLUCZ_UKLADU_PANELI)).not.toBeNull();
    zapomnijUklad();
    expect(odczytajUklad()).toBeNull();
  });

  it("niedostępny magazyn nie przerywa wylogowania", () => {
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(() => zapomnijUklad()).not.toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
