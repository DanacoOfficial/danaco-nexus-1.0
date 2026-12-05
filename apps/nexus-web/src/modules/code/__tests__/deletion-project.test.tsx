// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/deletion-project.test.tsx
// Responsibility:   Implements deletion-project.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 11.5 planu naprawy: usunięcie projektu potwierdza okno z biblioteki, nie window.confirm.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  status: vi.fn(),
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../terminal", () => ({ Terminal: () => null }));
vi.mock("../session-code", () => ({ SesjaKodu: () => null }));

import { KodPage } from "../index";

const propsy = { openConversation: () => undefined, openModule: () => undefined, openChat: () => undefined };

beforeEach(() => {
  // jsdom nie implementuje elementu <dialog>.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
  kodApi.tree.mockResolvedValue({ path: "", entries: [] });
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.conversations.mockResolvedValue([]);
  kodApi.remove.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function otworzOkno() {
  render(<KodPage {...propsy} />);
  fireEvent.click(await screen.findByRole("button", { name: "Działania projektu" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Usuń projekt" }));
  return screen.findByRole("alertdialog", { name: /Usunąć projekt „sklep-demo”\?/ });
}

describe("usuwanie projektu", () => {
  it("pyta oknem z biblioteki i nie używa window.confirm", async () => {
    const natywne = vi.spyOn(window, "confirm").mockReturnValue(true);
    await otworzOkno();
    expect(kodApi.remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Usuń projekt" }));
    await waitFor(() => expect(kodApi.remove).toHaveBeenCalledWith("sklep-demo"));
    expect(natywne).not.toHaveBeenCalled();
  });

  it("anulowanie zostawia projekt", async () => {
    await otworzOkno();
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(kodApi.remove).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
