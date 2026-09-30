// Przewijanie modułów: powłoka daje modułowi stałą wysokość, więc moduł z treścią wyższą niż ekran
// musi mieć własny pojemnik `overflow-y-auto`. Bez niego „Pobierz moje dane”, faktury i ostatni
// agent były nieosiągalne (audyt 7.2).

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NexusModule } from "../modules/registry";
import zrodloPowloki from "../shell/Workspace.tsx?raw";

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
    ["Ustawienia", () => import("../modules/ustawienia")],
    ["Twój plan", () => import("../platnosci")],
    ["Agenci", () => import("../modules/agenci")],
  ];

  for (const [nazwa, wczytaj] of przypadki) {
    it(`${nazwa}: korzeń modułu to pojemnik h-full overflow-y-auto`, async () => {
      const { module } = await wczytaj();
      const Strona = module.Page;
      const { container } = render(<Strona {...bezOpcji} />);
      const pojemnik = korzen(container);
      expect(pojemnik.classList.contains("h-full")).toBe(true);
      expect(pojemnik.classList.contains("overflow-y-auto")).toBe(true);
    });
  }

  it("pojemnik strony modułu w powłoce ma overflow-y-auto jako zabezpieczenie domyślne", () => {
    expect(zrodloPowloki).toMatch(/<div className="min-h-0 flex-1 overflow-y-auto">\s*\{module \? \(/);
  });
});
