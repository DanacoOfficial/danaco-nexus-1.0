// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/split.test.tsx
// Responsibility:   Implements split.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 4.6 planu naprawy: druga połówka podziału okna jest drugą sesją, nie kopią pierwszej.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sesje = [
  { id: "sesja-1", title: "Pierwsza sesja", updated_at: "2026-09-29T10:00:00Z" },
  { id: "sesja-2", title: "Druga sesja", updated_at: "2026-09-28T10:00:00Z" },
];

const kodApi = vi.hoisted(() => ({
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  createConversation: vi.fn(),
  utworzSesje: vi.fn(),
  status: vi.fn(),
}));
const wczytaj = vi.hoisted(() => vi.fn());

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../../../api", async (oryginal) => ({
  ...(await oryginal<typeof import("../../../api")>()),
  api: { conversation: wczytaj, sendMessage: vi.fn(), cancelRun: vi.fn() },
  subscribeRun: vi.fn(() => () => undefined),
}));
vi.mock("../terminal", () => ({ Terminal: () => null }));

import { KodPage } from "../index";
import { SesjaKodu } from "../session-code";

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
  kodApi.tree.mockResolvedValue({ path: "", entries: [] });
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.conversations.mockResolvedValue(sesje);
  kodApi.createConversation.mockResolvedValue({ id: "sesja-3", title: "Nowa", updated_at: "2026-09-29T11:00:00Z" });
  kodApi.utworzSesje.mockResolvedValue({ id: "sesja-3", title: "Nowa", updated_at: "2026-09-29T11:00:00Z", tryb: "wspolne" });
  wczytaj.mockResolvedValue({ turns: [], active_run: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("podział okna w module Kod", () => {
  it("druga połówka zaczyna od nowej sesji, a nie od sesji z pierwszej", async () => {
    render(<KodPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Podziel okno" }));

    const pierwsza = await screen.findByRole("region", { name: "Sesja kodu – pierwsza" });
    const druga = await screen.findByRole("region", { name: "Sesja kodu – druga" });
    await waitFor(() => expect(within(pierwsza).getByText("Pierwsza sesja")).toBeTruthy());
    expect(within(druga).getByText("Nowa sesja")).toBeTruthy();
    // Wczytano wyłącznie sesję pierwszej połówki.
    expect(wczytaj.mock.calls.map((wywolanie) => wywolanie[0])).toEqual(["sesja-1"]);
  });

  it("nowa sesja w drugiej połówce dostaje inny identyfikator", async () => {
    const zmiany: Array<string | null> = [];
    render(
      <SesjaKodu
        project="sklep-demo"
        startOd="nowa"
        wykluczone={["sesja-1"]}
        onZmianaSesji={(id) => zmiany.push(id)}
        onRunFinished={() => undefined}
        openConversation={() => undefined}
      />,
    );
    await waitFor(() => expect(kodApi.conversations).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole("button", { name: "Nowa" }));
    // Druga sesja w projekcie wymaga wyboru trybu.
    fireEvent.click(await screen.findByRole("button", { name: "Załóż sesję" }));
    await waitFor(() => expect(zmiany).toContain("sesja-3"));
    expect(zmiany).not.toContain("sesja-1");
  });

  it("lista wyboru pomija sesję otwartą w drugiej połówce", async () => {
    render(
      <SesjaKodu
        project="sklep-demo"
        startOd="nowa"
        wykluczone={["sesja-1"]}
        onRunFinished={() => undefined}
        openConversation={() => undefined}
      />,
    );
    await waitFor(() => expect(kodApi.conversations).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole("combobox", { name: "Sesja" }));
    expect(await screen.findByText("Druga sesja")).toBeTruthy();
    expect(screen.queryByText("Pierwsza sesja")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
