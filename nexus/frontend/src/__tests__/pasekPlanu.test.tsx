// Pasek „Zmień plan” nad rozmową: widać go tylko wtedy, gdy wyższy plan jest potrzebny.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const kredyty = vi.fn();
const subskrypcja = vi.fn();

vi.mock("../platnosci/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../platnosci/api")>();
  return { ...rzeczywisty, platnosciApi: { ...rzeczywisty.platnosciApi, kredyty, subskrypcja } };
});

const { PasekPlanu } = await import("../platnosci/PasekPlanu");

afterEach(() => {
  cleanup();
  kredyty.mockReset();
  subskrypcja.mockReset();
});

describe("PasekPlanu", () => {
  it("przy dostępie w porządku nie zajmuje miejsca", async () => {
    kredyty.mockResolvedValue({ stan: "w_porzadku" });
    const { container } = render(<PasekPlanu onZmienPlan={() => undefined} />);
    await waitFor(() => expect(kredyty).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("świeże konto (start z pierwszym zadaniem) nie widzi komunikatu o wyczerpaniu", async () => {
    kredyty.mockResolvedValue({ stan: "w_porzadku", wyczerpane: false, start_dostepny: true });
    render(<PasekPlanu onZmienPlan={() => undefined} />);
    expect(await screen.findByText(/Zacznij od pierwszego zadania/)).toBeTruthy();
    expect(screen.queryByText(/wyczerpał/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Zmień plan" })).toBeNull();
  });

  it("przy wyczerpanym dostępie prowadzi do zmiany planu", async () => {
    kredyty.mockResolvedValue({ stan: "wyczerpany" });
    const zmien = vi.fn();
    render(<PasekPlanu onZmienPlan={zmien} />);
    fireEvent.click(await screen.findByRole("button", { name: "Zmień plan" }));
    expect(zmien).toHaveBeenCalledOnce();
    expect(screen.getByText("Dostęp w tym okresie się wyczerpał.")).toBeTruthy();
  });

  it("przy kończącym się dostępie podaje procent wykorzystania i datę odnowienia", async () => {
    kredyty.mockResolvedValue({ stan: "konczy_sie", zuzycie: 0.874 });
    subskrypcja.mockResolvedValue({ ma_platny_plan: true, okres_do: "2026-10-12T00:00:00Z", anuluj_na_koniec: false });
    render(<PasekPlanu onZmienPlan={() => undefined} />);
    expect(await screen.findByText(/Wykorzystano 87%\./)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Odnowienie: 12 października 2026\./)).toBeTruthy());
  });

  it("przy anulowanym planie mówi, kiedy plan się kończy, a nie że się odnowi", async () => {
    kredyty.mockResolvedValue({ stan: "wyczerpany", zuzycie: 1 });
    subskrypcja.mockResolvedValue({ ma_platny_plan: true, okres_do: "2026-10-12T00:00:00Z", anuluj_na_koniec: true });
    render(<PasekPlanu onZmienPlan={() => undefined} />);
    await waitFor(() => expect(screen.getByText(/Plan kończy się 12 października 2026\./)).toBeTruthy());
    expect(screen.queryByText(/Odnowienie:/)).toBeNull();
  });

  it("bez daty okresu podaje sam procent", async () => {
    kredyty.mockResolvedValue({ stan: "konczy_sie", zuzycie: 0.9 });
    subskrypcja.mockRejectedValue(new Error("brak"));
    render(<PasekPlanu onZmienPlan={() => undefined} />);
    expect(await screen.findByText(/Wykorzystano 90%\./)).toBeTruthy();
    expect(screen.queryByText(/Odnowienie:/)).toBeNull();
  });
});
