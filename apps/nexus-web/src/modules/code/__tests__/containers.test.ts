// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/containers.test.ts
// Responsibility:   Implements containers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 7.4 planu naprawy: układ modułu Kod zależy od szerokości jego kontenera, nie okna przeglądarki.

import { describe, expect, it } from "vitest";

const PLIKI = ["../index.tsx", "../session-code.tsx", "../terminal.tsx"];
const zrodla = import.meta.glob<string>("../*.tsx", { query: "?raw", import: "default", eager: true });
const zrodlo = (plik: string) => zrodla[plik] ?? "";

describe("warianty kontenerowe w module Kod", () => {
  it.each(PLIKI)("%s nie używa wariantów zależnych od okna (sm:, md:, lg:, xl:)", (plik) => {
    const trafienia = zrodlo(plik).match(/(?<![@\w/-])(?:sm|md|lg|xl|2xl):[\w[-]/g) ?? [];
    expect(trafienia).toEqual([]);
  });

  it("moduł jest opakowany własnym kontenerem inline-size", () => {
    expect(zrodlo("../index.tsx")).toContain("@container/kod");
    expect(zrodlo("../index.tsx")).toContain("@container/glowna");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
