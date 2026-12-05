// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/co-tu-is.test.tsx
// Responsibility:   Implements co-tu-is.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta „Co tu jest” na pustym czacie: jednorazowa, z modułami, odnośnikiem do Narzędzi i limitem zadań planu.
// Dolna część pliku pilnuje drobnych poprawek układu czatu (11.10).

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NavEntry } from "../shell/module-nav";
import { ChatIcon } from "../shell/icons";
import widokRozmowySource from "../shell/view-conversations.tsx?raw";
import workspaceSource from "../shell/workspace.tsx?raw";

const subskrypcja = vi.fn();
vi.mock("../payments/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../payments/api")>();
  return { ...rzeczywisty, platnosciApi: { ...rzeczywisty.platnosciApi, subskrypcja } };
});

const { CoTuJest } = await import("../shell/co-tu-is");

const wpis = (id: string, label: string, description: string): NavEntry => ({ id, label, description, icon: ChatIcon });
const WPISY = [
  wpis("pliki", "Pliki", "Wyniki pracy Nexusa i Twoje wgrane pliki"),
  wpis("poczta", "Poczta", "Skrzynki, wiadomości i odpowiedzi"),
  wpis("strony", "Strony", "Strony internetowe z publikacją"),
  wpis("obrazy", "Obrazy", "Tworzenie i poprawa zdjęć"),
  wpis("mozliwosci", "Narzędzia", "Wszystko, co Nexus potrafi"),
];

beforeEach(() => {
  localStorage.clear();
  subskrypcja.mockResolvedValue({ limity: { zadania_rownolegle: 4 } });
});
afterEach(() => {
  cleanup();
  subskrypcja.mockReset();
});

describe("karta „Co tu jest”", () => {
  it("opisuje do czterech modułów, odsyła do Narzędzi i podaje limit zadań planu", async () => {
    const otworz = vi.fn();
    render(<CoTuJest entries={WPISY} onOpenModule={otworz} />);
    expect(screen.getByRole("heading", { name: "Co tu jest" })).toBeTruthy();
    for (const nazwa of ["Pliki", "Poczta", "Strony", "Obrazy"]) expect(screen.getByRole("button", { name: new RegExp(nazwa) })).toBeTruthy();
    expect(screen.getByText("Skrzynki, wiadomości i odpowiedzi")).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Limit zadań pracujących naraz w Twoim planie: 4\./)).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Narzędzia" }));
    expect(otworz).toHaveBeenCalledWith("mozliwosci");
    fireEvent.click(screen.getByRole("button", { name: /Pliki/ }));
    expect(otworz).toHaveBeenCalledWith("pliki");
  });

  it("po „Rozumiem” znika i nie wraca po ponownym otwarciu czatu", () => {
    const { unmount } = render(<CoTuJest entries={WPISY} onOpenModule={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Rozumiem" }));
    expect(screen.queryByText("Co tu jest")).toBeNull();
    unmount();
    render(<CoTuJest entries={WPISY} onOpenModule={() => undefined} />);
    expect(screen.queryByText("Co tu jest")).toBeNull();
  });

  it("działa bez pamięci przeglądarki: karta znika do przeładowania", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("zablokowane");
    });
    render(<CoTuJest entries={WPISY} onOpenModule={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Rozumiem" }));
    expect(screen.queryByText("Co tu jest")).toBeNull();
    vi.restoreAllMocks();
  });

  it("bez modułów do opisania nie pokazuje się wcale", () => {
    const { container } = render(<CoTuJest entries={[WPISY[4]!]} onOpenModule={() => undefined} />);
    expect(container.textContent).toBe("");
  });
});

describe("czat przy małej wysokości okna i nazwa modułu na telefonie", () => {
  it("zastrzeżenie pod polem wiadomości znika przy wysokości poniżej 480 px", () => {
    expect(widokRozmowySource).toMatch(/text-xs text-muted \[@media\(max-height:480px\)\]:hidden">\s*Danaco Nexus może się pomylić/);
  });

  it("górny pasek modułu na telefonie nie powtarza jego nazwy", () => {
    expect(workspaceSource).not.toContain('{module?.label ?? "Moduł"}');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
