// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/__tests__/menu-keyboard.test.tsx
// Responsibility:   Implements menu-keyboard.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Menu: fokus na pozycjach (strzałki, Home, End), Esc wraca na wyzwalacz, elementy listy mają role="none".

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Menu } from "../menu";

afterEach(cleanup);

function menu() {
  render(
    <Menu
      label="Działania"
      trigger={<button type="button">Otwórz</button>}
      items={[
        { id: "a", label: "Pierwsza" },
        { type: "separator" },
        { type: "group", label: "Motyw", items: [{ id: "b", label: "Druga", checked: true }, { id: "c", label: "Trzecia" }] },
        { id: "d", label: "Czwarta", destructive: true },
      ]}
    />,
  );
  const wyzwalacz = screen.getByRole("button", { name: "Otwórz" });
  fireEvent.click(wyzwalacz);
  return { wyzwalacz, lista: screen.getByRole("menu") };
}

const aktywny = () => document.activeElement?.textContent?.trim();

describe("Menu – klawiatura", () => {
  it("po otwarciu fokus jest na pierwszej pozycji, nie na wyzwalaczu", () => {
    menu();
    expect(aktywny()).toBe("Pierwsza");
  });

  it("strzałki, Home i End przenoszą fokus między pozycjami", () => {
    const { lista } = menu();
    fireEvent.keyDown(lista, { key: "ArrowDown" });
    expect(aktywny()).toBe("Druga");
    fireEvent.keyDown(lista, { key: "End" });
    expect(aktywny()).toBe("Czwarta");
    fireEvent.keyDown(lista, { key: "ArrowDown" });
    expect(aktywny()).toBe("Pierwsza");
    fireEvent.keyDown(lista, { key: "ArrowUp" });
    expect(aktywny()).toBe("Czwarta");
    fireEvent.keyDown(lista, { key: "Home" });
    expect(aktywny()).toBe("Pierwsza");
  });

  it("Esc zamyka menu i oddaje fokus wyzwalaczowi", () => {
    const { wyzwalacz, lista } = menu();
    fireEvent.keyDown(lista, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(wyzwalacz);
  });

  it("Tab zamyka menu, żeby nie zostało otwarte za fokusem", () => {
    const { lista } = menu();
    fireEvent.keyDown(lista, { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("elementy listy nie udają pozycji listy (role=none), a pozycje mają role menu", () => {
    const { lista } = menu();
    const elementy = [...lista.querySelectorAll("li")].filter((li) => li.getAttribute("role") !== "separator");
    expect(elementy.length).toBeGreaterThan(0);
    for (const li of elementy) expect(li.getAttribute("role")).toBe("none");
    expect(within(lista).getAllByRole("menuitem")).toHaveLength(3);
    expect(within(lista).getAllByRole("menuitemradio")).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
