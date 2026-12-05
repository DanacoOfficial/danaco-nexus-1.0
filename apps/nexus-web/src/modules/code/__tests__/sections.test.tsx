// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/sections.test.tsx
// Responsibility:   Implements sections.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 4.16 planu naprawy: moduł Kod nie zagnieżdża drugiego `main` w głównym obszarze aplikacji.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  status: vi.fn(),
}));

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../terminal", () => ({ Terminal: () => null }));
vi.mock("../session-code", () => ({ SesjaKodu: () => null }));

import { KodPage } from "../index";

const propsy = { openConversation: () => undefined, openModule: () => undefined, openChat: () => undefined };

beforeEach(() => {
  kodApi.tree.mockResolvedValue({ path: "", entries: [] });
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.conversations.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("sekcje modułu Kod", () => {
  it("projekt jest sekcją z etykietą, a nie zagnieżdżonym main", async () => {
    kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
    const { container } = render(<KodPage {...propsy} />);
    expect(await screen.findByRole("region", { name: "Projekt sklep-demo" })).toBeTruthy();
    expect(container.querySelector("main")).toBeNull();
  });

  it("ekran bez projektu też jest sekcją z etykietą", async () => {
    kodApi.projects.mockResolvedValue([]);
    const { container } = render(<KodPage {...propsy} />);
    expect(await screen.findByRole("region", { name: "Projekty programistyczne" })).toBeTruthy();
    expect(container.querySelector("main")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
