// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/devices.test.tsx
// Responsibility:   Implements devices.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Sprzęt (urządzenia i ich klucze): teksty o kluczach urządzeń mają mówić to, co naprawdę robi serwer i aplikacje.
// Cofnięcie klucza założonego przez okno aplikacji wylogowuje to okno; klucz z formularza
// jest dla innego urządzenia i nie wiąże sesji przeglądarki, która go wydała.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Device } from "../shell/start-api";

const devices = vi.fn();
const createDevice = vi.fn();
const revokeDevice = vi.fn();

vi.mock("../shell/start-api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../shell/start-api")>();
  return {
    ...rzeczywisty,
    fetchDownloads: () => Promise.resolve([]),
    startApi: { ...rzeczywisty.startApi, devices, createDevice, revokeDevice },
  };
});

vi.mock("../shell/push", () => ({
  pushStatus: () => Promise.resolve("unsupported"),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
}));

const { DevicesPage, KIND_HINTS } = await import("../modules/devices/devices-page");
const { startApi: prawdziweApi } = await vi.importActual<typeof import("../shell/start-api")>("../shell/start-api");

const klucz = (id: string, name: string, wylogowuje_okno: boolean): Device => ({
  id,
  name,
  kind: "android",
  created_at: "2026-09-20T10:00:00Z",
  last_used_at: null,
  revoked: false,
  wylogowuje_okno,
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  devices.mockReset();
  createDevice.mockReset();
  revokeDevice.mockReset();
});

describe("klucze urządzeń", () => {
  it("podpowiedź dla telefonu nie każe wpisywać klucza, którego aplikacja nie przyjmuje", () => {
    expect(KIND_HINTS.android).not.toMatch(/ręcznie|wpisz|wklej/);
    expect(KIND_HINTS.android).toContain("powstanie sam");
  });

  it("formularz zakłada klucz dla innego urządzenia, bez wiązania sesji przeglądarki", async () => {
    const zapytanie = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ token: "nxd_x" }), { status: 201 }));
    await prawdziweApi.createDevice("Chrome – biuro", "rozszerzenie");
    const tresc = JSON.parse(String(zapytanie.mock.calls[0][1]?.body));
    expect(tresc).toEqual({ name: "Chrome – biuro", kind: "rozszerzenie", dla_innego_urzadzenia: true });
  });

  it("po utworzeniu klucza nie obiecuje, że „Cofnij” wyloguje tamto urządzenie", async () => {
    devices.mockResolvedValue([]);
    createDevice.mockResolvedValue({ ...klucz("1", "Chrome – biuro", false), kind: "rozszerzenie", token: "nxd_abc" });
    render(<DevicesPage />);
    fireEvent.click(screen.getByRole("button", { name: /Utwórz klucz/ }));
    const uwaga = await screen.findByText(/nie wysyłaj go nikomu/);
    expect(uwaga.textContent).toContain("nie kończy");
    expect(uwaga.textContent).not.toContain("Zgubione urządzenie odłącz");
  });

  it("przy cofaniu mówi w oknie aplikacji, czy okno zostanie wylogowane", async () => {
    devices.mockResolvedValue([klucz("1", "Telefon", true), klucz("2", "Stary telefon", false)]);
    revokeDevice.mockResolvedValue({ ok: true });
    const okno = vi.spyOn(window, "confirm");
    render(<DevicesPage />);

    await screen.findByText("Telefon");
    expect(screen.getByText("Telefon").closest("li")?.textContent).toContain("wyloguje też okno aplikacji");
    expect(screen.getByText("Stary telefon").closest("li")?.textContent).not.toContain("wyloguje");
    const [cofnijTelefon, cofnijStary] = screen.getAllByRole("button", { name: /Cofnij/ });

    fireEvent.click(cofnijTelefon);
    expect((await screen.findByRole("dialog", { name: "Odłączyć urządzenie?" })).textContent).toContain("zostanie wylogowane");
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(cofnijStary);
    expect((await screen.findByRole("dialog", { name: "Odłączyć urządzenie?" })).textContent).toContain("Klucz przestanie działać od razu.");
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));

    expect(revokeDevice).not.toHaveBeenCalled();
    expect(okno).not.toHaveBeenCalled();
  });

  it("przeglądarka Nexus One jest na liście i przy cofaniu mówi o wylogowaniu konta", async () => {
    devices.mockResolvedValue([{ ...klucz("3", "Laptop Ani", false), kind: "nexus-one" }]);
    render(<DevicesPage />);

    await screen.findByText("Laptop Ani");
    expect(screen.getByText("Laptop Ani").closest("li")?.textContent).toContain("Przeglądarka Nexus One");
    fireEvent.click(screen.getByRole("button", { name: /Cofnij/ }));
    expect((await screen.findByRole("dialog", { name: "Odłączyć urządzenie?" })).textContent).toContain("15 minutach");
  });

  it("odłączenie potwierdzone w oknie aplikacji cofa klucz", async () => {
    devices.mockResolvedValue([klucz("2", "Stary telefon", false)]);
    revokeDevice.mockResolvedValue({ ok: true });
    render(<DevicesPage />);

    await screen.findByText("Stary telefon");
    fireEvent.click(screen.getByRole("button", { name: /Cofnij/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Odłącz" }));

    await waitFor(() => expect(revokeDevice).toHaveBeenCalledWith("2"));
  });

  it("typ bez gotowej aplikacji jest oznaczony „brak aplikacji” i nieaktywny", async () => {
    devices.mockResolvedValue([]);
    render(<DevicesPage />);

    const inne = await screen.findByRole("button", { name: /Inne urządzenie/ });
    expect((inne as HTMLButtonElement).disabled).toBe(true);
    expect(inne.textContent).toContain("brak aplikacji");
    const rozszerzenie = screen.getByRole("button", { name: /Rozszerzenie przeglądarki/ });
    expect((rozszerzenie as HTMLButtonElement).disabled).toBe(false);
    expect(rozszerzenie.textContent).not.toContain("brak aplikacji");
  });

  it("podpowiedź dla innego urządzenia jest zdaniem dla człowieka, bez opisu nagłówka HTTP", () => {
    expect(KIND_HINTS.inne).not.toMatch(/Authorization|Bearer|nagłówk/);
    expect(KIND_HINTS.inne).toContain("gotowa aplikacja");
  });

  it("pokazuje termin ważności klucza, a wygasły oznacza jako do wymiany", async () => {
    devices.mockResolvedValue([
      { ...klucz("1", "Telefon", false), expires_at: "2027-03-01T10:00:00Z", expired: false },
      { ...klucz("2", "Stary laptop", false), expires_at: "2026-09-01T10:00:00Z", expired: true },
    ]);
    render(<DevicesPage />);

    expect((await screen.findByText(/ważny do/)).textContent).toContain("2027");
    expect((await screen.findByText(/klucz wygasł — wydaj nowy/)).textContent).toContain("ostatnio");
  });

  it("moduł ma jedną nazwę: pozycja w pasku, nagłówek i pozycja w Ustawieniach", async () => {
    devices.mockResolvedValue([]);
    const { module: modul } = await import("../modules/devices");
    render(<DevicesPage />);

    expect(modul.label).toBe("Sprzęt");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Sprzęt");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
