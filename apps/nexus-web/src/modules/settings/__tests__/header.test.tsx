// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/settings/__tests__/header.test.tsx
// Responsibility:   Implements header.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Nagłówek modułu Ustawienia idzie przez wspólny ModuleHeader (jak w pozostałych modułach).

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { module as modulUstawien } from "..";

vi.mock("../../../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, adres: string) => (adres === "/api/nowosci" ? { pozycje: [], wszystkich: 0, wydanie: "" } : [])),
  api: { voiceConfig: vi.fn(async () => Promise.reject(new Error("brak głosu w teście"))), logout: vi.fn() },
  speakText: vi.fn(),
}));

afterEach(cleanup);

describe("Ustawienia – nagłówek modułu", () => {
  it("ma jeden nagłówek h1 w elemencie header z podpisem, a sekcje zostają bez zmian", async () => {
    const { container } = render(<modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);
    const naglowek = container.querySelector("header");
    expect(naglowek).not.toBeNull();
    expect(naglowek?.querySelector("h1")?.textContent).toBe("Ustawienia");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(naglowek?.textContent).toContain("Konto, wygląd, praca, głos, powiadomienia i Twoje dane.");
    for (const tytul of ["Konto", "Wygląd i ruch", "Praca", "Edytor kodu", "Rozmowa głosowa"]) {
      expect((await screen.findAllByRole("heading", { level: 2, name: tytul })).length).toBeGreaterThan(0);
    }
  });

  it("korzeń modułu zostaje pojemnikiem przewijania", () => {
    const { container } = render(<modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);
    const korzen = container.firstElementChild as HTMLElement;
    expect(korzen.classList.contains("h-full")).toBe(true);
    expect(korzen.classList.contains("overflow-y-auto")).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
