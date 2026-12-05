// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/teaser.test.ts
// Responsibility:   Implements teaser.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { zajawka } from "./sections";

describe("zajawka odpowiedzi w pytaniach", () => {
  it("bierze pierwsze zdanie, gdy jest dość długie", () => {
    expect(zajawka("W Twojej przestrzeni w chmurze Nexusa, pod Twoim kontem. Drugie zdanie.")).toBe(
      "W Twojej przestrzeni w chmurze Nexusa, pod Twoim kontem.",
    );
  });

  it("do bardzo krótkiego zdania dokłada następne", () => {
    expect(zajawka("Tak. Nexus otwiera się we własnym oknie. Reszta.")).toBe("Tak. Nexus otwiera się we własnym oknie.");
  });

  it("kropka w adresie nie kończy zdania", () => {
    expect(zajawka("Od jednego zadania. Wejdź na danaco-nexus.pl/wyprobuj i wgraj skan. Potem dalej.")).toBe(
      "Od jednego zadania. Wejdź na danaco-nexus.pl/wyprobuj i wgraj skan.",
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
