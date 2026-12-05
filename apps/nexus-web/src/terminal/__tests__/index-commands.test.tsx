// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/index-commands.test.tsx
// Responsibility:   Implements index-commands.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WykazPolecen } from "../index-commands";
import { POLECENIA } from "../commands";

afterEach(cleanup);

function otworz(naWybor = vi.fn(), dostepne: ReadonlySet<string> | null = null) {
  render(<WykazPolecen naWybor={naWybor} dostepne={dostepne} />);
  fireEvent.click(screen.getByRole("button", { name: /Polecenia/ }));
  return naWybor;
}

describe("lista poleceń", () => {
  it("przycisk rozwija listę z 50 pozycjami i polem wyszukiwania", () => {
    otworz();
    expect(screen.getByRole("button", { name: /Polecenia/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("option")).toHaveLength(50);
    expect(screen.getByRole("searchbox", { name: "Szukaj polecenia" })).toBeTruthy();
  });

  it("dymek z opisem pojawia się po wskazaniu i znika po zejściu", () => {
    otworz();
    const opcja = screen.getByRole("option", { name: /^ls/ });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(opcja);
    const dymek = screen.getByRole("tooltip");
    expect(dymek.textContent).toContain(POLECENIA.find((polecenie) => polecenie.polecenie === "ls")!.opis);
    fireEvent.mouseLeave(opcja);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("dymek pojawia się także po fokusie, a fokus wraca do pola po strzałce w górę", () => {
    otworz();
    const opcja = screen.getByRole("option", { name: /^pwd/ });
    fireEvent.focus(opcja);
    const dymek = screen.getByRole("tooltip");
    expect(dymek.textContent).toContain("ścieżkę katalogu");
    // Opis wskazuje tylko pozycja z dymkiem, nie każda opcja listy.
    expect(opcja.getAttribute("aria-describedby")).toBe(dymek.id);
    expect(screen.getByRole("option", { name: /^ls/ }).getAttribute("aria-describedby")).toBeNull();
    fireEvent.blur(opcja);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("wybór myszką wstawia polecenie bez Enter i zamyka listę", () => {
    const naWybor = otworz();
    fireEvent.click(screen.getByRole("option", { name: /^git status/ }));
    expect(naWybor).toHaveBeenCalledTimes(1);
    const wybrane = naWybor.mock.calls[0]![0];
    expect(wybrane.przyklad).toBe("git status");
    expect(wybrane.przyklad).not.toMatch(/[\r\n]/);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("klawiatura: strzałka w dół przechodzi na pierwszą pozycję, Enter wybiera, Esc zamyka i oddaje fokus przyciskowi", () => {
    const naWybor = otworz();
    const pole = screen.getByRole("searchbox");
    fireEvent.keyDown(pole, { key: "ArrowDown" });
    const pierwsza = screen.getAllByRole("option")[0]!;
    expect(document.activeElement).toBe(pierwsza);
    fireEvent.keyDown(pierwsza, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getAllByRole("option")[1]);
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(naWybor).toHaveBeenCalledWith(POLECENIA[1]);

    fireEvent.click(screen.getByRole("button", { name: /Polecenia/ }));
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Polecenia/ }));
  });

  it("wyszukiwanie zawęża listę po nazwie i opisie, a Enter w polu wybiera pierwszą pozycję", () => {
    const naWybor = otworz();
    const pole = screen.getByRole("searchbox");
    fireEvent.change(pole, { target: { value: "archiwum" } });
    const opcje = screen.getAllByRole("option");
    expect(opcje.length).toBeGreaterThan(0);
    expect(opcje.length).toBeLessThan(50);
    fireEvent.change(pole, { target: { value: "git sw" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(naWybor.mock.calls[0]![0].polecenie).toBe("git switch");
  });

  it("brak wyników pokazuje komunikat", () => {
    otworz();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzzzz" } });
    expect(screen.getByText(/Brak poleceń pasujących/)).toBeTruthy();
  });

  it("polecenia spoza listy z serwera są nieaktywne i nie wstawiają tekstu", () => {
    const naWybor = otworz(vi.fn(), new Set(["ls", "cd"]));
    const niedostepna = screen.getByRole("option", { name: /^top/ });
    expect(niedostepna.getAttribute("aria-disabled")).toBe("true");
    expect(within(niedostepna).getByText("niedostępne w tym terminalu")).toBeTruthy();
    fireEvent.click(niedostepna);
    expect(naWybor).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("option", { name: /^ls/ }));
    expect(naWybor).toHaveBeenCalledTimes(1);
  });

  it("polecenia wbudowane w powłokę (cd, history) są aktywne mimo braku na liście programów", () => {
    const naWybor = otworz(vi.fn(), new Set(["ls"]));
    expect(screen.getByRole("option", { name: /^cd/ }).getAttribute("aria-disabled")).toBeNull();
    expect(screen.getByRole("option", { name: /^history/ }).getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(screen.getByRole("option", { name: /^cd/ }));
    expect(naWybor).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
