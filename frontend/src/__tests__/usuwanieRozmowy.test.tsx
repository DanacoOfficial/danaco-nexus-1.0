// Usuwanie rozmowy z panelu bocznego. Rozmowa z trwającym zadaniem nie blokuje już
// usunięcia: usunięcie kończy zadanie razem z procesami w tle, więc pytanie mówi o tym
// wprost, zanim użytkownik się zgodzi.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Sidebar } from "../components/Sidebar";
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
  it("rozmowa bez zadania: zwykłe pytanie o usunięcie z plikami", () => {
    const pytanie = vi.spyOn(window, "confirm").mockReturnValue(true);
    const usun = vi.fn();
    panel(rozmowa(false), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    expect(pytanie.mock.calls[0][0]).toBe("Usunąć rozmowę „Raport sprzedaży” wraz z jej plikami?");
    expect(usun).toHaveBeenCalledWith("r1");
  });

  it("rozmowa z trwającym zadaniem: pytanie mówi, że usunięcie zakończy procesy w tle", () => {
    const pytanie = vi.spyOn(window, "confirm").mockReturnValue(true);
    const usun = vi.fn();
    panel(rozmowa(true), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    const tresc = pytanie.mock.calls[0][0] as string;
    expect(tresc).toContain("ma trwające zadanie");
    expect(tresc).toContain("wszystkie procesy uruchomione w tej rozmowie, także w tle");
    expect(usun).toHaveBeenCalledWith("r1");
  });

  it("odmowa w pytaniu niczego nie usuwa ani nie zatrzymuje", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const usun = vi.fn();
    panel(rozmowa(true), usun);
    fireEvent.click(screen.getByRole("button", { name: "Usuń rozmowę" }));
    expect(usun).not.toHaveBeenCalled();
  });
});

describe("wiersz rozmowy na telefonie", () => {
  it("ma jedno menu „…” z nazwą i usuwaniem zamiast dwóch ikon na tytule", () => {
    const usun = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    panel(rozmowa(false), usun);
    fireEvent.click(screen.getByRole("button", { name: "Działania rozmowy: Raport sprzedaży" }));
    expect(screen.getByRole("menuitem", { name: "Zmień nazwę" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Usuń rozmowę" }));
    expect(usun).toHaveBeenCalledWith("r1");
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
    expect(ikony.className).toContain("max-md:hidden");
    const menu = screen.getByRole("button", { name: /^Działania rozmowy/ }).closest("div.absolute") as HTMLElement;
    expect(menu.className).toContain("md:hidden");
  });
});
