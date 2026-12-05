// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/bar-plan.test.tsx
// Responsibility:   Implements bar-plan.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pasek „Zmień plan” nad rozmową: widać go tylko wtedy, gdy wyższy plan jest potrzebny,
// i prowadzi do planu w panelu konta Nexus Home.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const kredyty = vi.fn();

vi.mock("../payments/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../payments/api")>();
  return { ...rzeczywisty, platnosciApi: { ...rzeczywisty.platnosciApi, kredyty } };
});

const { PasekPlanu, procentZuzycia } = await import("../payments/bar-plan");

afterEach(() => {
  cleanup();
  kredyty.mockReset();
});

describe("PasekPlanu", () => {
  it("przy dostępie w porządku nie zajmuje miejsca", async () => {
    kredyty.mockResolvedValue({ stan: "w_porzadku", zuzycie: 0.2 });
    const { container } = render(<PasekPlanu />);
    await waitFor(() => expect(kredyty).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("konto bez planu dostaje zaproszenie do wyboru planu zamiast komunikatu o wyczerpaniu", async () => {
    kredyty.mockResolvedValue({ stan: "wyczerpany", wyczerpane: true, bez_planu: true, zuzycie: 0 });
    render(<PasekPlanu />);
    expect(await screen.findByText(/Zadania ruszą po wyborze planu/)).toBeTruthy();
    expect(screen.queryByText(/wyczerpał/)).toBeNull();
    expect(screen.getByRole("link", { name: "Wybierz plan" }).getAttribute("href")).toBe("/api/auth/home/account#plan");
  });

  it("przy wyczerpanym dostępie prowadzi do planu w panelu konta Home", async () => {
    kredyty.mockResolvedValue({ stan: "wyczerpany", zuzycie: 1 });
    render(<PasekPlanu />);
    const odsylacz = await screen.findByRole("link", { name: "Zmień plan" });
    expect(odsylacz.getAttribute("href")).toBe("/api/auth/home/account#plan");
    expect(odsylacz.getAttribute("target")).toBe("_blank");
    expect(screen.getByText(/Dostęp w tym okresie się wyczerpał\. Wykorzystano 100%\./)).toBeTruthy();
  });

  it("przy kończącym się dostępie podaje procent wykorzystania", async () => {
    kredyty.mockResolvedValue({ stan: "konczy_sie", zuzycie: 0.874 });
    render(<PasekPlanu />);
    expect(await screen.findByText(/Wykorzystano 87%\./)).toBeTruthy();
  });

  it("bez odpowiedzi serwera nic nie pokazuje", async () => {
    kredyty.mockRejectedValue(new Error("brak"));
    const { container } = render(<PasekPlanu />);
    await waitFor(() => expect(kredyty).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("procent zużycia w granicach 0–100, `null` bez wartości", () => {
    expect(procentZuzycia(0.874)).toBe(87);
    expect(procentZuzycia(1.4)).toBe(100);
    expect(procentZuzycia(-0.2)).toBe(0);
    expect(procentZuzycia(undefined)).toBeNull();
    expect(procentZuzycia(Number.NaN)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
