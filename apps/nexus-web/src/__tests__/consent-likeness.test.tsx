// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/consent-likeness.test.tsx
// Responsibility:   Implements consent-likeness.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jestOdmowaWizerunku,
  OknoZgodyWizerunku,
  ZNACZNIK_ODMOWY,
} from "../modules/likeness/consent-likeness";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const STAN = {
  tytul: "Zgoda na przetwarzanie wizerunku",
  tresc: "Programy do twarzy przetwarzają dane biometryczne.",
  wersja: "2026-10-12",
  udzielona: false,
  udzielona_at: null,
  wycofana_at: null,
};

function json(dane: unknown, status = 200): Response {
  return new Response(JSON.stringify(dane), { status });
}

describe("Zgoda na wizerunek", () => {
  it("rozpoznaje odmowę agenta po początku komunikatu", () => {
    expect(jestOdmowaWizerunku(`${ZNACZNIK_ODMOWY} (art. 9 ust. 2 lit. a RODO): użytkownik nie wyraził zgody.`)).toBe(
      true,
    );
    expect(jestOdmowaWizerunku("Program zakończył się kodem 1")).toBe(false);
    expect(jestOdmowaWizerunku(undefined)).toBe(false);
  });

  it("okno pokazuje treść, a zgoda wysyła aktualną wersję i zamyka okno", async () => {
    const zadania: Array<{ metoda: string; adres: string; tresc: string }> = [];
    const fetchMock = vi.fn(async (adres: string, opcje?: RequestInit) => {
      zadania.push({ metoda: opcje?.method ?? "GET", adres, tresc: String(opcje?.body ?? "") });
      return json(opcje?.method === "POST" ? { ...STAN, udzielona: true } : STAN);
    });
    vi.stubGlobal("fetch", fetchMock);
    const zamknij = vi.fn();
    render(<OknoZgodyWizerunku onClose={zamknij} />);

    expect(await screen.findByText(STAN.tresc)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wyrażam zgodę" }));

    await waitFor(() => expect(zamknij).toHaveBeenCalled());
    const zapis = zadania.find((zadanie) => zadanie.metoda === "POST");
    expect(zapis?.adres).toBe("/api/likeness/consent");
    expect(JSON.parse(zapis?.tresc ?? "{}")).toEqual({ wersja: STAN.wersja });
  });

  it("odmowa zapisu zostawia okno otwarte i pokazuje błąd", async () => {
    const fetchMock = vi.fn(async (_adres: string, opcje?: RequestInit) =>
      opcje?.method === "POST" ? json({ detail: "Treść zgody się zmieniła." }, 409) : json(STAN),
    );
    vi.stubGlobal("fetch", fetchMock);
    const zamknij = vi.fn();
    render(<OknoZgodyWizerunku onClose={zamknij} />);

    await screen.findByText(STAN.tresc);
    fireEvent.click(screen.getByRole("button", { name: "Wyrażam zgodę" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(zamknij).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
