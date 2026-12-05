// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/headers-modules.test.tsx
// Responsibility:   Implements headers-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Agenci, Twój plan i Narzędzia mają wspólny nagłówek modułu (ModuleHeader): jeden h1 w <header>.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const { zadania, wlasni, subskrypcja, kredyty } = vi.hoisted(() => ({
  zadania: vi.fn(),
  wlasni: vi.fn(),
  subskrypcja: vi.fn(),
  kredyty: vi.fn(),
}));
vi.mock("../modules/agents/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../modules/agents/api")>();
  return { ...rzeczywisty, agenciApi: { ...rzeczywisty.agenciApi, tasks: zadania, wlasni } };
});
vi.mock("../payments/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../payments/api")>();
  return { ...rzeczywisty, platnosciApi: { ...rzeczywisty.platnosciApi, subskrypcja, kredyty } };
});

import { AgenciPage } from "../modules/agents";
import { PlatnosciPage } from "../payments";
import { module as mozliwosci } from "../modules/capabilities";

afterEach(cleanup);

function naglowekModulu(tytul: string): HTMLElement {
  const h1 = screen.getByRole("heading", { level: 1, name: tytul });
  const header = h1.closest("header");
  expect(header).not.toBeNull();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  return header as HTMLElement;
}

describe("nagłówek modułu", () => {
  it("Agenci: ModuleHeader z podpisem o miejscach", async () => {
    zadania.mockResolvedValue({
      active: [],
      finished: [],
      config: { concurrency: 4, queued: 0, subagents: true, max_subagents: 3, web_tools: true },
    });
    wlasni.mockResolvedValue([]);
    render(<AgenciPage openConversation={() => undefined} openChat={() => undefined} openModule={() => undefined} />);
    const header = naglowekModulu("Agenci");
    await waitFor(() => expect(header.textContent).toContain("Pracuje 0 z 4 miejsc."));
  });

  it("Twój plan: ModuleHeader także w stanie wczytywania i błędu", async () => {
    kredyty.mockReturnValue(new Promise(() => undefined));
    subskrypcja.mockReturnValue(new Promise(() => undefined));
    const wczytywanie = render(<PlatnosciPage />);
    expect(naglowekModulu("Twój plan").textContent).toContain("Twój plan");
    wczytywanie.unmount();
    subskrypcja.mockRejectedValue(new Error("awaria"));
    render(<PlatnosciPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("Nie udało się wczytać planu.");
    expect(naglowekModulu("Twój plan").textContent).toContain("Twój plan");
  });

  it("Narzędzia: ModuleHeader", () => {
    const Strona = mozliwosci.Page;
    render(<Strona openChat={() => undefined} openConversation={() => undefined} openModule={() => undefined} />);
    naglowekModulu("Narzędzia");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
