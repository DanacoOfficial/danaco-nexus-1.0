// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/missing-connections.test.tsx
// Responsibility:   Implements missing-connections.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pasek „Brak połączenia” i stan błędu w Plikach: brak sieci widać w każdym widoku,
// a lista plików nie udaje pustki, gdy serwer nie odpowiada.

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BezPolaczenia } from "../shell/without-connections";
import { PlikiPage } from "../modules/files/files-page";
import { zglosSiec, BRAK_POLACZENIA } from "../errors";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  zglosSiec(true);
});

describe("pasek braku połączenia", () => {
  it("zapala się, gdy zapytanie do serwera nie dochodzi, i gaśnie po udanym", () => {
    render(<BezPolaczenia />);
    expect(screen.queryByRole("status")).toBeNull();

    act(() => zglosSiec(false));
    expect(screen.getByRole("status").textContent).toContain("Brak połączenia");

    act(() => zglosSiec(true));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("zapala się na zdarzenie „offline” przeglądarki", () => {
    render(<BezPolaczenia />);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("status")).toBeTruthy();
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Pliki bez sieci", () => {
  it("pokazuje stan błędu i przycisk ponowienia zamiast „Tu jeszcze nic nie ma”", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    render(<PlikiPage />);

    await waitFor(() => expect(screen.getByText("Nie udało się wczytać plików")).toBeTruthy());
    expect(screen.queryByText("Tu jeszcze nic nie ma")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Failed to fetch/);
    expect(document.body.textContent).toContain(BRAK_POLACZENIA);
    expect(screen.getByRole("button", { name: "Spróbuj ponownie" })).toBeTruthy();
  });

  it("gdy katalogi się wczytały, a lista nie, stan błędu jest w miejscu listy", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/directories")) {
          return new Response("[]", { headers: { "content-type": "application/json" } });
        }
        return new Response("Bad Gateway", { status: 502 });
      }),
    );
    render(<PlikiPage />);

    await waitFor(() => expect(screen.getByText("Nie udało się wczytać plików")).toBeTruthy());
    expect(screen.getAllByText("Wszystkie pliki").length).toBeGreaterThan(0);
    expect(screen.queryByText("Tu jeszcze nic nie ma")).toBeNull();
    expect(document.body.textContent).toContain("Serwer chwilowo nie odpowiada. Spróbuj za chwilę.");
  });

  it("po powrocie sieci ponowienie wczytuje listę", async () => {
    const zawartosc = {
      pliki: [{ id: "p1", name: "umowa.pdf", tytul: "", mime: "application/pdf", size: 10, created_at: "2026-09-20T10:00:00Z", katalog_id: null }],
      przestrzen: { zajete: 10, limit: 1000, opis_limitu: "1 KB", plan: "Osobisty" },
    };
    let siec = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (!siec) throw new TypeError("Failed to fetch");
        const dane = String(url).includes("/directories") ? [] : zawartosc;
        return new Response(JSON.stringify(dane), { headers: { "content-type": "application/json" } });
      }),
    );
    render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Nie udało się wczytać plików")).toBeTruthy());

    siec = true;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));

    await waitFor(() => expect(screen.getByText("umowa.pdf")).toBeTruthy());
    expect(screen.queryByText("Nie udało się wczytać plików")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
