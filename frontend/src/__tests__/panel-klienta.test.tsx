// Panel klienta pokazywał zakres planu z pliku z tekstem portalu — a ten obiecywał
// „Automatyzacje według harmonogramu”, których katalog płatności nie zna. Zakres planu
// należy do katalogu, więc panel ma go brać z serwera.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// `vi.mock` jest wynoszone nad deklaracje, więc atrapa musi powstać razem z nim.
const { cennikPubliczny } = vi.hoisted(() => ({ cennikPubliczny: vi.fn() }));

vi.mock("../platnosci/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../platnosci/api")>();
  return { ...rzeczywisty, platnosciApi: { ...rzeczywisty.platnosciApi, cennikPubliczny } };
});

import { PanelKlienta } from "../portal/strony/PanelKlienta";
import type { ProfilKlienta } from "../portal/api";

const KONTO = {
  email: "klient@example.com",
  name: "Klient",
  plan: "pro",
  created_at: "2026-09-01T10:00:00Z",
  adres_potwierdzony: true,
} as unknown as ProfilKlienta;

beforeEach(() => cennikPubliczny.mockReset());
afterEach(cleanup);

describe("panel klienta", () => {
  it("bierze zakres planu z katalogu płatności", async () => {
    cennikPubliczny.mockResolvedValue({
      waluta: "PLN",
      sprzedaz_aktywna: true,
      plany: [
        { kod: "pro", nazwa: "Pro", opis: "Dla pracujących codziennie.", zawartosc: ["Więcej zadań naraz"] },
      ],
    });

    render(<PanelKlienta konto={KONTO} odswiez={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/Więcej zadań naraz/)).toBeTruthy());
    expect(screen.queryByText(/Automatyzacje według harmonogramu/)).toBeNull();
  });

  it("milczy o zakresie, gdy katalog nie zna planu konta", async () => {
    // Konto może stać na planie wycofanym z katalogu. Karta nie zmyśla wtedy zakresu —
    // odsyła do cennika, gdzie stoi zawsze aktualny.
    cennikPubliczny.mockResolvedValue({ waluta: "PLN", sprzedaz_aktywna: true, plany: [] });

    render(<PanelKlienta konto={KONTO} odswiez={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/Zakres planu jest na stronie cennika/)).toBeTruthy());
    // Nazwa planu z konta zostaje — to jedyne, co wiadomo na pewno.
    expect(screen.getByText("pro")).toBeTruthy();
  });
});

// S43: plan pochodzi z subskrypcji (profil z serwera), a „Zmień plan” prowadzi do modułu
// Płatności. Wcześniej karta brała pole konta z rejestracji („start”) i odsyłała do formularza
// kontaktowego — klient prosił wtedy zespół o coś, co zrobi sam w dwóch kliknięciach.
describe("panel klienta — plan z subskrypcji", () => {
  const CENNIK = {
    waluta: "PLN",
    sprzedaz_aktywna: true,
    plany: [{ kod: "osobisty", nazwa: "Osobisty", opis: "Dla jednej osoby.", zawartosc: ["Jedno zadanie naraz"] }],
  };

  it("„Zmień plan” otwiera moduł Płatności, nie formularz kontaktowy", async () => {
    cennikPubliczny.mockResolvedValue(CENNIK);
    const konto = {
      ...KONTO,
      plan: "osobisty",
      plan_nazwa: "Osobisty",
      plan_status: "aktywna",
      plan_okres_do: "2026-10-12T09:30:00+00:00",
    } as ProfilKlienta;

    render(<PanelKlienta konto={konto} odswiez={() => undefined} />);

    await waitFor(() => expect(screen.getByText(/Jedno zadanie naraz/)).toBeTruthy());
    expect(screen.getByRole("link", { name: "Zmień plan" }).getAttribute("href")).toBe("/m/platnosci");
    expect(screen.getByText(/Kolejne odnowienie 12 października 2026/)).toBeTruthy();
    expect(screen.queryByText(/Plan start/)).toBeNull();
  });

  it("okres próbny pokazuje datę końca i węższy zakres", async () => {
    cennikPubliczny.mockResolvedValue(CENNIK);
    const konto = {
      ...KONTO,
      plan: "osobisty",
      plan_nazwa: "Osobisty",
      plan_status: "probna",
      plan_okres_do: "2026-10-12T09:30:00+00:00",
    } as ProfilKlienta;

    render(<PanelKlienta konto={konto} odswiez={() => undefined} />);

    expect(screen.getByText(/Okres próbny do 12 października 2026/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Osobisty")).toBeTruthy());
  });

  it("rezygnacja na koniec okresu jest widoczna", () => {
    cennikPubliczny.mockResolvedValue(CENNIK);
    const konto = {
      ...KONTO,
      plan: "osobisty",
      plan_status: "aktywna",
      plan_rezygnacja: true,
      plan_okres_do: "2026-10-12T09:30:00+00:00",
    } as ProfilKlienta;

    render(<PanelKlienta konto={konto} odswiez={() => undefined} />);

    expect(screen.getByText(/Rezygnacja na koniec okresu: plan działa do 12 października 2026/)).toBeTruthy();
  });

  it("konto bez opłaconego planu dostaje „Wybierz plan” i nie pyta cennika", () => {
    const konto = { ...KONTO, plan: "", plan_nazwa: "", plan_status: "brak" } as ProfilKlienta;

    render(<PanelKlienta konto={konto} odswiez={() => undefined} />);

    expect(screen.getByText("Bez opłaconego planu")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Wybierz plan" }).getAttribute("href")).toBe("/m/platnosci");
    expect(screen.queryByRole("link", { name: "Zmień plan" })).toBeNull();
    expect(cennikPubliczny).not.toHaveBeenCalled();
  });

  it("członek grupy widzi, że planem zarządza założyciel", () => {
    cennikPubliczny.mockResolvedValue(CENNIK);
    const konto = { ...KONTO, plan: "zespol", plan_nazwa: "Grupa", plan_status: "aktywna", plan_grupy: true } as ProfilKlienta;

    render(<PanelKlienta konto={konto} odswiez={() => undefined} />);

    expect(screen.getByText(/Plan grupy opłaca jej założyciel/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Szczegóły planu" }).getAttribute("href")).toBe("/m/platnosci");
  });
});
