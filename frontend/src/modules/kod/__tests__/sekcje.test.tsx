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
vi.mock("../Terminal", () => ({ Terminal: () => null }));
vi.mock("../SesjaKodu", () => ({ SesjaKodu: () => null }));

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
