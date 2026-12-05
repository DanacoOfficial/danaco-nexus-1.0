// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/drawer-conversations.test.tsx
// Responsibility:   Implements drawer-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Szuflada rozmów na telefonie: okno modalne z pułapką fokusu i Esc; menu konta na ui/menu;
// pasek dostępu poza role=menu.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../components/sidebar";
import sidebarSource from "../components/sidebar.tsx?raw";
import workspaceSource from "../shell/workspace.tsx?raw";

vi.mock("../payments/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../payments/api")>();
  return {
    ...rzeczywisty,
    platnosciApi: { ...rzeczywisty.platnosciApi, kredyty: vi.fn(async () => ({ stan: "w_porzadku", zuzycie: 0.4 })) },
  };
});

afterEach(cleanup);

function panel(open: boolean, onClose: () => void = () => undefined) {
  return render(
    <>
      <button type="button">Historia rozmów</button>
      <Sidebar
        conversations={[{ id: "r1", title: "Raport", updated_at: new Date().toISOString(), active: false }]}
        currentId={null}
        username="Anna Kowalska"
        cloudUrl=""
        open={open}
        theme="dark"
        onTheme={() => undefined}
        onSelect={() => undefined}
        onNew={() => undefined}
        onRename={() => undefined}
        onDelete={() => undefined}
        onLogout={() => undefined}
        onZwin={() => undefined}
        zwiniety={false}
        onUstawienia={() => undefined}
        onDostep={() => undefined}
        onClose={onClose}
      />
    </>,
  );
}

describe("szuflada rozmów", () => {
  it("zamknięta nie jest oknem, otwarta jest oknem modalnym", () => {
    panel(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    panel(true);
    const okno = screen.getByRole("dialog", { name: "Panel boczny" });
    expect(okno.getAttribute("aria-modal")).toBe("true");
  });

  it("po otwarciu fokus trafia do szuflady, Tab nie wychodzi poza nią, Esc ją zamyka", async () => {
    const zamknij = vi.fn();
    panel(true, zamknij);
    const okno = screen.getByRole("dialog");
    await waitFor(() => expect(okno.contains(document.activeElement)).toBe(true));
    // Ostatnia kontrolka szuflady zawija tabulację na pierwszą.
    const kontrolki = [...okno.querySelectorAll<HTMLElement>("button, input")];
    const ostatnia = kontrolki[kontrolki.length - 1]!;
    ostatnia.focus();
    fireEvent.keyDown(ostatnia, { key: "Tab" });
    expect(okno.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(ostatnia);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(zamknij).toHaveBeenCalledOnce();
  });
});

describe("menu konta na ui/menu", () => {
  it("Esc w menu otwartej szuflady zamyka najpierw menu, a nie szufladę", async () => {
    const zamknij = vi.fn();
    panel(true, zamknij);
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Panel boczny" }).contains(document.activeElement)).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(zamknij).not.toHaveBeenCalled();
  });

  it("pasek dostępu stoi poza menu, a pozycje mają role menu", async () => {
    panel(false);
    const pasek = await screen.findByRole("meter", { name: "Wykorzystanie dostępu" });
    fireEvent.click(screen.getByRole("button", { name: /Anna Kowalska/ }));
    const menu = screen.getByRole("menu");
    expect(menu.contains(pasek)).toBe(false);
    expect(within(menu).getAllByRole("menuitem").map((p) => p.textContent?.trim())).toEqual(["Ustawienia", "Plan i dostęp", "Wyloguj"]);
    expect(document.activeElement?.textContent?.trim()).toBe("Ustawienia");
  });

  it("nie ma już osobnego menu „Więcej działań” bez pozycji na telefonie", () => {
    panel(false);
    expect(screen.queryByRole("button", { name: "Więcej działań" })).toBeNull();
  });

  it("Esc w menu konta wraca na wyzwalacz", () => {
    panel(false);
    const wyzwalacz = screen.getByRole("button", { name: /Anna Kowalska/ });
    fireEvent.click(wyzwalacz);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(wyzwalacz);
  });
});

describe("odsyłacze pomijania", () => {
  it("widok rozmowy ma drugi odsyłacz do pola wiadomości", () => {
    expect(workspaceSource).toContain("Przejdź do pola wiadomości");
    expect(workspaceSource).toContain("POLE_WIADOMOSCI");
  });

  it("szuflada nie używa już własnego role=menu", () => {
    expect(sidebarSource).not.toContain('role="menu"');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
