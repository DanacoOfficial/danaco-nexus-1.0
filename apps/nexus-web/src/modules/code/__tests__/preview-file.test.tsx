// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/preview-file.test.tsx
// Responsibility:   Implements preview-file.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 8.1: plik z drzewa Kodu otwiera wspólny podgląd (obrazy, edycja), a nie własny widok tekstu.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  status: vi.fn(),
  diff: vi.fn(),
}));
const podglad = vi.hoisted(() => vi.fn());

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../terminal", () => ({ Terminal: () => null }));
vi.mock("../session-code", () => ({ SesjaKodu: () => null }));
vi.mock("../../../components/preview/preview-file", () => ({
  PodgladPliku: (wlasciwosci: Record<string, unknown>) => {
    podglad(wlasciwosci);
    return (
      <div>
        <p>Podgląd {String(wlasciwosci.nazwa)}</p>
        <button type="button" onClick={() => (wlasciwosci.naZmiany as (z: boolean) => void)(true)}>
          Zmień treść
        </button>
        <button type="button" onClick={() => (wlasciwosci.naZmiany as (z: boolean) => void)(false)}>
          Zapisz treść
        </button>
      </div>
    );
  },
}));

import { KodPage } from "../index";

const wpisy = [
  { name: "README.md", path: "README.md", type: "file", size: 10 },
  { name: "logo.png", path: "logo.png", type: "file", size: 10 },
  { name: "zdjecie.jpg", path: "zdjecie.jpg", type: "file", size: 10 },
];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom nie implementuje elementu <dialog>.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  window.localStorage.clear();
  kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
  kodApi.tree.mockResolvedValue({ path: "", entries: wpisy });
  kodApi.conversations.mockResolvedValue([]);
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.diff.mockResolvedValue({ diff: "", truncated: false });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const strona = () => render(<KodPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);
const ostatnie = () => podglad.mock.calls.at(-1)![0] as Record<string, unknown>;

describe("podgląd plików w module Kod", () => {
  it("na starcie otwiera opis projektu we wspólnym podglądzie ze źródłem projektu", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    expect(ostatnie()).toMatchObject({
      zrodlo: { rodzaj: "projektKodu", kontekst: "sklep-demo" },
      sciezka: "README.md",
      nazwa: "README.md",
      mime: "text/markdown",
    });
    expect(kodApi.file).not.toHaveBeenCalled();
  });

  it("obrazy PNG i JPEG dostają typ obrazu, a nie komunikat o pliku binarnym", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    for (const [nazwa, mime] of [
      ["logo.png", "image/png"],
      ["zdjecie.jpg", "image/jpeg"],
    ]) {
      fireEvent.click(await screen.findByRole("treeitem", { name: nazwa }));
      await screen.findByText(`Podgląd ${nazwa}`);
      expect(ostatnie()).toMatchObject({ sciezka: nazwa, mime });
    }
    expect(screen.queryByText(/Plik binarny/)).toBeNull();
  });

  it("zapis zmian odświeża zakładkę „Zmiany”", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    fireEvent.click(screen.getByRole("button", { name: "Zmień treść" }));
    const wywolania = kodApi.status.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Zapisz treść" }));
    fireEvent.click(screen.getByRole("tab", { name: "Zmiany" }));
    await waitFor(() => expect(kodApi.status.mock.calls.length).toBeGreaterThan(wywolania));
  });

  it("niezapisane zmiany blokują przełączenie pliku do potwierdzenia", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    fireEvent.click(screen.getByRole("button", { name: "Zmień treść" }));
    fireEvent.click(await screen.findByRole("treeitem", { name: "logo.png" }));
    await screen.findByText("Odrzucić zmiany?");
    expect(ostatnie().sciezka).toBe("README.md");
    fireEvent.click(screen.getByRole("button", { name: "Odrzuć zmiany" }));
    await waitFor(() => expect(ostatnie().sciezka).toBe("logo.png"));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
