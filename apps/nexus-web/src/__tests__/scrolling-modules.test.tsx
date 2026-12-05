// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/scrolling-modules.test.tsx
// Responsibility:   Implements scrolling-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przewijanie modułów: powłoka daje modułowi stałą wysokość, więc moduł z treścią wyższą niż ekran
// musi mieć własny pojemnik `overflow-y-auto`. Bez niego „Pobierz moje dane”, faktury i ostatni
// agent były nieosiągalne.

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NexusModule } from "../modules/registry";
import zrodloPowloki from "../shell/workspace.tsx?raw";

vi.mock("../api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../api")>();
  return { ...rzeczywisty, apiRequest: vi.fn(() => new Promise(() => undefined)) };
});

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const bezOpcji = { openConversation: () => undefined, openModule: () => undefined, openChat: () => undefined };

function korzen(kontener: HTMLElement): HTMLElement {
  const pierwszy = kontener.firstElementChild;
  if (!(pierwszy instanceof HTMLElement)) throw new Error("moduł nic nie wyrenderował");
  return pierwszy;
}

describe("pojemnik przewijania modułów", () => {
  const przypadki: Array<[string, () => Promise<{ module: NexusModule }>]> = [
    ["Ustawienia", () => import("../modules/settings")],
    ["Twój plan", () => import("../payments")],
    ["Agenci", () => import("../modules/agents")],
  ];

  for (const [nazwa, wczytaj] of przypadki) {
    it(`${nazwa}: korzeń modułu ma pełną wysokość, a treść pojemnik overflow-y-auto`, async () => {
      const { module } = await wczytaj();
      const Strona = module.Page;
      const { container } = render(<Strona {...bezOpcji} />);
      const pojemnik = korzen(container);
      expect(pojemnik.classList.contains("h-full")).toBe(true);
      // Nagłówek modułu stoi nad pojemnikiem przewijania, więc pojemnik bywa dzieckiem korzenia.
      const przewija = pojemnik.classList.contains("overflow-y-auto") || pojemnik.querySelector(":scope > .overflow-y-auto");
      expect(przewija).toBeTruthy();
    });
  }

  it("pojemnik strony modułu w powłoce ma overflow-y-auto jako zabezpieczenie domyślne", () => {
    expect(zrodloPowloki).toMatch(/<div className="min-h-0 flex-1 overflow-y-auto">\s*\{module \? \(/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
