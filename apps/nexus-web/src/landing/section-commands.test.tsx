// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/section-commands.test.tsx
// Responsibility:   Implements section-commands.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SekcjaPolecen } from "./section-commands";

beforeEach(() => {
  window.matchMedia = ((zapytanie: string) => ({
    matches: false,
    media: zapytanie,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

describe("sekcja przykładów poleceń", () => {
  it("zaczyna od pierwszego tematu i pokazuje jego trzy polecenia", () => {
    render(<SekcjaPolecen />);
    expect(screen.getByRole("button", { name: /Zdjęcia/ }).getAttribute("aria-pressed")).toBe("true");
    const lista = screen.getByRole("list", { name: "Polecenia: Zdjęcia" });
    expect(lista.querySelectorAll("button")).toHaveLength(3);
  });

  it("po wyborze tematu pokazuje jego polecenia", () => {
    render(<SekcjaPolecen />);
    fireEvent.click(screen.getByRole("button", { name: /Grafika i druk/ }));
    expect(screen.getByRole("button", { name: /Grafika i druk/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("„Zaprojektuj logo i wizytówkę dla mojej firmy”")).toBeTruthy();
  });

  it("pokaz da się wstrzymać i wznowić (WCAG 2.2.2)", () => {
    render(<SekcjaPolecen />);
    fireEvent.click(screen.getByRole("button", { name: "Wstrzymaj pokaz przykładów" }));
    expect(screen.getByRole("button", { name: "Wznów pokaz przykładów" })).toBeTruthy();
  });

  it("podpowiedź obiecuje gotowy rezultat, bez nazw narzędzi i bez „sam”", () => {
    const { container } = render(<SekcjaPolecen />);
    const podpowiedz = container.querySelector(".polecenia-podpowiedz")?.textContent ?? "";
    expect(podpowiedz).toBe("Wystarczy jedno zdanie. Nexus zajmie się resztą i odda Ci gotowy rezultat.");
    expect(podpowiedz).not.toMatch(/narzędzi/);
    expect(podpowiedz).not.toMatch(/\bsam(a|o|i|e)?\b/i);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
