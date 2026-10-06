// Esc w menu i na liście wyboru zamyka je i nie idzie dalej (nie zatrzymuje zadania w czacie).

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Menu } from "../ui/Menu";
import { Select } from "../ui/Select";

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
