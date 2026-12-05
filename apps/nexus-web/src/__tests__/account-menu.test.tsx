// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/account-menu.test.tsx
// Responsibility:   Implements account-menu.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Menu konta w panelu bocznym: jedno wejście do wszystkiego, co dotyczy „mnie”.
//
// Wcześniej przy nazwie użytkownika stały dwie ikony bez nazwy i nic poza nimi:
// ustawienia, wygląd i rozliczenia leżały rozsypane po modułach, a stanu dostępu nie dało
// się sprawdzić bez wyjścia z rozmowy.

import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Sidebar } from "../components/sidebar";
import { storedTheme, ustawMotyw, type ThemeChoice } from "../theme";
import { preferencje } from "../preferences";

const zapisy: Array<{ metoda: string; adres: string; cialo: unknown }> = [];
vi.mock("../api", () => ({
  apiRequest: vi.fn(async (metoda: string, adres: string, cialo?: unknown) => {
    zapisy.push({ metoda, adres, cialo });
    return cialo ?? {};
  }),
}));

beforeEach(() => {
  zapisy.length = 0;
  localStorage.clear();
  document.documentElement.classList.add("dark");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function panel(nadpisz: Partial<Parameters<typeof Sidebar>[0]> = {}) {
  const props = {
    conversations: [],
    currentId: null,
    username: "Anna Kowalska",
    cloudUrl: "",
    open: true,
    theme: "dark" as const,
    onTheme: () => undefined,
    onSelect: () => undefined,
    onNew: () => undefined,
    onRename: () => undefined,
    onDelete: () => undefined,
    onLogout: () => undefined,
    onZwin: () => undefined,
    zwiniety: false,
    onClose: () => undefined,
    ...nadpisz,
  };
  return render(<Sidebar {...props} />);
}

describe("menu konta", () => {
  it("jest zwinięte, dopóki nikt go nie otworzy", () => {
    panel();
    const przycisk = screen.getByRole("button", { name: /Anna Kowalska/ });
    expect(przycisk.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menuitem", { name: /Wyloguj/ })).toBeNull();
  });

  it("po otwarciu prowadzi do ustawień, planu i wylogowania", () => {
    let ustawienia = 0;
    let dostep = 0;
    panel({ onUstawienia: () => (ustawienia += 1), onDostep: () => (dostep += 1) });
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    expect(screen.getByRole("menuitem", { name: /Ustawienia/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Plan i dostęp/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Wyloguj/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Plan i dostęp/ }));
    expect(dostep).toBe(1);
    expect(ustawienia).toBe(0);
  });

  it("pokazuje trzy opcje motywu z zaznaczeniem ustawionej, a nie przełącznik w cyklu", () => {
    panel({ theme: "light" });
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    const opcje = screen.getAllByRole("menuitemradio");
    expect(opcje.map((opcja) => opcja.textContent?.trim())).toEqual(["Ciemny", "Jasny", "Jak w systemie"]);
    expect(screen.getByRole("menuitemradio", { name: "Jasny" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitemradio", { name: "Ciemny" }).getAttribute("aria-checked")).toBe("false");
  });

  it("Esc zamyka menu konta", () => {
    panel();
    const przycisk = screen.getByRole("button", { name: /Anna Kowalska/ });
    fireEvent.click(przycisk);
    expect(fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" })).toBe(false);
    expect(przycisk.getAttribute("aria-expanded")).toBe("false");
  });

  it("motyw wybrany w menu przetrwa ponowny montaż: ten sam motyw i to samo zaznaczenie", async () => {
    function Powloka() {
      const [motyw, setMotyw] = useState<ThemeChoice>(storedTheme());
      return (
        <Sidebar
          conversations={[]}
          currentId={null}
          username="Anna Kowalska"
          cloudUrl=""
          open
          theme={motyw}
          onTheme={(wybor) => {
            setMotyw(wybor);
            void ustawMotyw(wybor);
          }}
          onSelect={() => undefined}
          onNew={() => undefined}
          onRename={() => undefined}
          onDelete={() => undefined}
          onLogout={() => undefined}
          onZwin={() => undefined}
          zwiniety={false}
          onClose={() => undefined}
        />
      );
    }
    const pierwszy = render(<Powloka />);
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Jasny" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    // Zapis na koncie: ta sama zmiana idzie do preferencji, a nie tylko do localStorage.
    expect(zapisy).toContainEqual({ metoda: "PUT", adres: "/api/account/preferences", cialo: { motyw: "light" } });
    expect(preferencje().motyw).toBe("light");
    pierwszy.unmount();

    render(<Powloka />);
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    expect(screen.getByRole("menuitemradio", { name: "Jasny" }).getAttribute("aria-checked")).toBe("true");
    expect(storedTheme()).toBe("light");
  });

  it("nie pokazuje pozycji, których powłoka nie obsługuje", () => {
    panel();
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    expect(screen.queryByRole("menuitem", { name: /Ustawienia/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Plan i dostęp/ })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /Wyloguj/ })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
