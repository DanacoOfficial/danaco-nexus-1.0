// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/registry-modules.test.tsx
// Responsibility:   Implements registry-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rejestr modułów (11.9): metadane są od razu, strona modułu dopiero na żądanie.
// Test pilnuje, żeby metadane w modules/metadata.tsx zgadzały się z eksportem `module`
// z katalogu każdego modułu i żeby żaden moduł nie był w jednym miejscu bez drugiego.

import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { IDENTYFIKATORY_KATALOGOW, MODULES, findModule, katalogModulu } from "../modules/registry";
import { METADANE_MODULOW } from "../modules/metadata";

const ladowarki = import.meta.glob<{ module: import("../modules/registry").NexusModule }>("../modules/*/index.tsx");

describe("rejestr modułów", () => {
  it("każdy katalog modułu ma wpis w metadanych i odwrotnie", () => {
    expect([...IDENTYFIKATORY_KATALOGOW].sort()).toEqual(METADANE_MODULOW.map((wpis) => wpis.id).sort());
  });

  it("metadane zgadzają się z eksportem każdego modułu", async () => {
    for (const wpis of METADANE_MODULOW) {
      const ladowarka = ladowarki[`../modules/${katalogModulu(wpis.id)}/index.tsx`];
      expect(ladowarka, wpis.id).toBeTypeOf("function");
      const { module } = await ladowarka!();
      expect({ id: wpis.id, aliasy: wpis.aliasy, label: wpis.label, description: wpis.description, order: wpis.order }).toEqual({
        id: module.id,
        aliasy: module.aliasy,
        label: module.label,
        description: module.description,
        order: module.order,
      });
      expect(renderToStaticMarkup(createElement(wpis.icon)), `ikona ${wpis.id}`).toBe(renderToStaticMarkup(createElement(module.icon)));
    }
  }, 60_000);

  it("lista jest posortowana według kolejności, a aliasy działają", () => {
    const kolejnosc = MODULES.map((modul) => modul.order);
    expect(kolejnosc).toEqual([...kolejnosc].sort((a, b) => a - b));
    expect(new Set(kolejnosc).size, "każdy moduł ma własną wartość order").toBe(kolejnosc.length);
    expect(findModule("chmura")?.id).toBe("cloud");
    expect(findModule("plan")?.id).toBe("platnosci");
  });

  it("strona modułu pokazuje szkielet, a potem treść", async () => {
    const Strona = findModule("kalendarz")!.Page;
    render(createElement(Strona, { openConversation: () => {}, openModule: () => {}, openChat: () => {} }));
    expect(screen.getByRole("status", { name: "Wczytywanie modułu" })).toBeTruthy();
    expect((await screen.findAllByRole("heading", {}, { timeout: 20_000 })).length).toBeGreaterThan(0);
  }, 30_000);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
