// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/esc-menu.test.tsx
// Responsibility:   Implements esc-menu.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Esc w menu i na liście wyboru zamyka je i nie idzie dalej (nie zatrzymuje zadania w czacie).

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Menu } from "../ui/menu";
import { Select } from "../ui/select";

afterEach(cleanup);

describe("Esc w rozwijanych kontrolkach", () => {
  it("menu: Esc zamyka i wywołuje preventDefault", () => {
    render(<Menu label="Działania" trigger={<button type="button">Otwórz</button>} items={[{ id: "a", label: "Pierwsza" }]} />);
    fireEvent.click(screen.getByText("Otwórz"));
    expect(screen.getByRole("menu")).toBeTruthy();
    const nieodwolane = fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(nieodwolane).toBe(false);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("lista wyboru: Esc zamyka i wywołuje preventDefault", () => {
    render(<Select label="Wybór" value="a" onChange={() => undefined} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    const wyzwalacz = screen.getByRole("combobox");
    fireEvent.keyDown(wyzwalacz, { key: "Enter" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(fireEvent.keyDown(wyzwalacz, { key: "Escape" })).toBe(false);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
