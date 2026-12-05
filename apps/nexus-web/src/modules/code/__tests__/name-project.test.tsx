// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/name-project.test.tsx
// Responsibility:   Implements name-project.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 11.10 planu naprawy: reguła nazwy projektu stoi pod polem (walidacja przed wysłaniem),
// a pasek zakładek przewija się przy 320 px.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  status: vi.fn(),
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  create: vi.fn(),
}));

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../terminal", () => ({ Terminal: () => null }));
vi.mock("../session-code", () => ({ SesjaKodu: () => null }));

import { bladNazwyProjektu } from "../api";
import { KodPage } from "../index";

const propsy = { openConversation: () => undefined, openModule: () => undefined, openChat: () => undefined };

beforeEach(() => {
  kodApi.projects.mockResolvedValue([]);
  kodApi.tree.mockResolvedValue({ path: "", entries: [] });
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.conversations.mockResolvedValue([]);
  kodApi.create.mockResolvedValue({ name: "sklep_1", git: true, branch: "main", modified: "" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("reguła nazwy projektu", () => {
  it("odpowiada regule serwera", () => {
    expect(bladNazwyProjektu("")).toBe("");
    expect(bladNazwyProjektu("sklep-demo_1.2")).toBe("");
    expect(bladNazwyProjektu("moje demo")).toMatch(/spacji/);
    expect(bladNazwyProjektu(".ukryty")).toMatch(/litery lub cyfry/);
    expect(bladNazwyProjektu("a..b")).toMatch(/dwóch kropek/);
    expect(bladNazwyProjektu("zażółć")).toMatch(/bez polskich znaków/);
    expect(bladNazwyProjektu("a".repeat(65))).toMatch(/64/);
  });

  it("pokazuje regułę pod polem i nie wysyła błędnej nazwy", async () => {
    render(<KodPage {...propsy} />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Nowy projekt" }))[0]);
    const pole = await screen.findByLabelText("Nazwa projektu");
    expect(screen.getByText(/do 64 znaków, bez spacji/)).toBeTruthy();

    fireEvent.change(pole, { target: { value: "moje demo" } });
    expect(await screen.findByText(/nie może zawierać spacji/)).toBeTruthy();
    expect(pole.getAttribute("aria-invalid")).toBe("true");
    const utworz = screen.getByRole("button", { name: "Utwórz" });
    fireEvent.click(utworz);
    expect(kodApi.create).not.toHaveBeenCalled();

    fireEvent.change(pole, { target: { value: "sklep_1" } });
    expect(screen.queryByText(/nie może zawierać spacji/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Utwórz" }));
    await waitFor(() => expect(kodApi.create).toHaveBeenCalledWith("sklep_1", ""));
  });
});

describe("moduł Kod przy 320 px", () => {
  it("pasek zakładek przewija się, a zakładka Sesja jest dostępna", async () => {
    kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 320 } as DOMRect);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly wywolanie: () => void) {}
        observe() {
          this.wywolanie();
        }
        disconnect() {}
      },
    );
    render(<KodPage {...propsy} />);
    const zakladki = await screen.findByRole("tablist", { name: "Widoki projektu" });
    expect(zakladki.className).toContain("overflow-x-auto");
    await waitFor(() => expect(screen.getByRole("tab", { name: "Sesja" })).toBeTruthy());
  });

  it("nagłówek kolumny nosi nazwę modułu", async () => {
    render(<KodPage {...propsy} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Kod" })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
