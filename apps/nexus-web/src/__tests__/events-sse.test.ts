// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/events-sse.test.ts
// Responsibility:   Implements events-sse.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { EVENT_TYPES, FINAL_EVENTS } from "../api";
import schematSurowy from "../../../../tools/nexus/events-sse/events-sse.json?raw";

interface Schemat {
  zdarzenia: { typ: string; koncowe?: boolean }[];
}

const schemat = JSON.parse(schematSurowy) as Schemat;

describe("zdarzenia SSE ze schematu", () => {
  it("wszystkie typy schematu są obsługiwane przez klienta", () => {
    expect([...EVENT_TYPES]).toEqual(schemat.zdarzenia.map((zdarzenie) => zdarzenie.typ));
  });

  it("strumień kończą zdarzenia oznaczone w schemacie jako końcowe", () => {
    const koncowe = schemat.zdarzenia.filter((zdarzenie) => zdarzenie.koncowe).map((zdarzenie) => zdarzenie.typ);
    expect([...FINAL_EVENTS].sort()).toEqual([...koncowe].sort());
  });

  it("zawiera zdarzenia dopisków i zaznaczenia", () => {
    expect(EVENT_TYPES).toEqual(expect.arrayContaining(["dopisek", "dopisek.odebrany", "zaznaczenie"]));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
