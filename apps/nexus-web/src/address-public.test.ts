// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/address-public.test.ts
// Responsibility:   Implements address-public.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADRES_PUBLICZNY, adresBezwzgledny, podstawaAdresow } from "./address-public";

function naHoscie(hostname: string, origin: string): void {
  vi.stubGlobal("window", { location: { hostname, origin } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adres kanoniczny na hostach domeny produktu", () => {
  it("host aplikacji wskazuje domenę główną, a nie siebie", () => {
    naHoscie("app.danaco-nexus.pl", "https://app.danaco-nexus.pl");
    expect(adresBezwzgledny("/portal/blog/plany-nexusa")).toBe(`${ADRES_PUBLICZNY}/portal/blog/plany-nexusa`);
  });

  it("przedsionek i domena główna też wskazują domenę główną", () => {
    for (const host of ["test-app.danaco-nexus.pl", "test.danaco-nexus.pl", "danaco-nexus.pl"]) {
      naHoscie(host, `https://${host}`);
      expect(podstawaAdresow()).toBe(ADRES_PUBLICZNY);
    }
  });

  it("poza domeną produktu zostaje adres bieżący", () => {
    naHoscie("localhost", "http://localhost:5173");
    expect(adresBezwzgledny("/")).toBe("http://localhost:5173/");
    naHoscie("danaco-nexus.pl.example.com", "https://danaco-nexus.pl.example.com");
    expect(podstawaAdresow()).toBe("https://danaco-nexus.pl.example.com");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
