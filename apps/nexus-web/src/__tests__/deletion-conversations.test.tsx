// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/deletion-conversations.test.tsx
// Responsibility:   Implements deletion-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Usuwanie rozmowy z panelu bocznego. Rozmowa z trwającym zadaniem nie blokuje już
// usunięcia: usunięcie kończy zadanie razem z procesami w tle, więc pytanie mówi o tym
// wprost, zanim użytkownik się zgodzi.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Sidebar } from "../components/sidebar";
import type { ConversationSummary } from "../api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function panel(rozmowa: ConversationSummary, onDelete: (id: string) => void) {
  return render(
    <Sidebar
      conversations={[rozmowa]}
      currentId={null}
      username="Anna Kowalska"
      cloudUrl=""
      open
      theme="dark"
      onTheme={() => undefined}
      onSelect={() => undefined}
      onNew={() => undefined}
      onRename={() => undefined}
      onDelete={onDelete}
      onLogout={() => undefined}
      onZwin={() => undefined}
      zwiniety={false}
      onClose={() => undefined}
    />,
  );
}

const rozmowa = (active: boolean): ConversationSummary => ({
  id: "r1",
  title: "Raport sprzedaży",
  updated_at: new Date().toISOString(),
  active,
});

describe("usuwanie rozmowy", () => {
  it("rozmowa bez zadania: okno aplikacji pyta o usunięcie z plikami, nie okno przeglądarki", async () => {
    const okno = vi.spyOn(window, "confirm");
    const usun = vi.fn();
    panel(rozmowa(false), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    const dialog = await screen.findByRole("dialog", { name: "Usunąć rozmowę?" });
    expect(dialog.textContent).toContain("Rozmowa „Raport sprzedaży” zostanie usunięta wraz z jej plikami.");
    expect(usun).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    await waitFor(() => expect(usun).toHaveBeenCalledWith("r1"));
    expect(okno).not.toHaveBeenCalled();
  });

  it("rozmowa z trwającym zadaniem: pytanie mówi, że usunięcie zakończy procesy w tle", async () => {
    const usun = vi.fn();
    panel(rozmowa(true), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    const dialog = await screen.findByRole("dialog", { name: "Zakończyć zadanie i usunąć rozmowę?" });
    expect(dialog.textContent).toContain("ma trwające zadanie");
    expect(dialog.textContent).toContain("wszystkie procesy uruchomione w tej rozmowie, także w tle");
    fireEvent.click(screen.getByRole("button", { name: "Zakończ i usuń" }));
    await waitFor(() => expect(usun).toHaveBeenCalledWith("r1"));
  });

  it("odmowa w oknie niczego nie usuwa ani nie zatrzymuje", async () => {
    const usun = vi.fn();
    panel(rozmowa(true), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    await screen.findByRole("dialog", { name: /rozmow/ });
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /rozmow/ })).toBeNull());
    expect(usun).not.toHaveBeenCalled();
  });
});

describe("wiersz rozmowy na telefonie", () => {
  it("ma jedno menu „…” z nazwą i usuwaniem zamiast dwóch ikon na tytule", async () => {
    const usun = vi.fn();
    panel(rozmowa(false), usun);
    fireEvent.click(screen.getByRole("button", { name: "Działania rozmowy: Raport sprzedaży" }));
    expect(screen.getByRole("menuitem", { name: "Zmień nazwę" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Usuń rozmowę" }));
    await screen.findByRole("dialog", { name: /rozmow/ });
    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    await waitFor(() => expect(usun).toHaveBeenCalledWith("r1"));
  });

  it("zmiana nazwy z menu otwiera pole z etykietą „Nazwa rozmowy”", () => {
    panel(rozmowa(false), vi.fn());
    fireEvent.click(screen.getByRole("button", { name: "Działania rozmowy: Raport sprzedaży" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Zmień nazwę" }));
    const pole = screen.getByRole("textbox", { name: "Nazwa rozmowy" }) as HTMLInputElement;
    expect(pole.value).toBe("Raport sprzedaży");
  });

  it("ikony komputera są schowane na telefonie, a menu na komputerze", () => {
    panel(rozmowa(false), vi.fn());
    const ikony = screen.getByRole("button", { name: "Zmień nazwę" }).parentElement as HTMLElement;
    expect(ikony.className).toContain("hidden md:");
    const menu = screen.getByRole("button", { name: /^Działania rozmowy/ }).closest("div.absolute") as HTMLElement;
    expect(menu.className).toContain("md:hidden");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
