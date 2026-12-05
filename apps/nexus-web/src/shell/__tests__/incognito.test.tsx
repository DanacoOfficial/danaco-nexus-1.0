// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/incognito.test.tsx
// Responsibility:   Implements incognito.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Tryb incognito w oknie aplikacji: przełącznik przy nowej rozmowie zakłada rozmowę incognito, pasek oznacza
// tryb przez całą rozmowę (także gdy lista rozmów jej nie zawiera), a „Zakończ i usuń” kasuje ją na serwerze.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setDeviceToken } from "../../api";
import { kluczWersji, przejmijWersje, wyczyscWersje, zapamietajWersje } from "../../components/versions-work";
import { poBezczynnosci } from "../incognito";
import type { Route } from "../route";

vi.mock("../../voice/player", () => ({ unlockAudio: vi.fn() }));

const { Workspace } = await import("../workspace");

const ID = "0f5f7a52-7d0e-4c4e-9a59-2d6f1d3c9b11";
const json = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });

interface Zadanie {
  metoda: string;
  adres: string;
  tresc: unknown;
}
const zadania: Zadanie[] = [];
const LISTA = [{ id: "B", title: "Notatki", updated_at: "2026-09-30T07:00:00Z", active: false, incognito: false }];

beforeEach(() => {
  wyczyscWersje();
  setDeviceToken(null);
  zadania.length = 0;
  localStorage.clear();
  localStorage.setItem("nexus:co-tu-jest", "1");
  (window as { innerWidth: number }).innerWidth = 1440;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string, opcje: RequestInit = {}) => {
      const metoda = (opcje.method ?? "GET").toUpperCase();
      zadania.push({ metoda, adres, tresc: opcje.body ? JSON.parse(String(opcje.body)) : null });
      if (adres === "/api/conversations" && metoda === "POST")
        return json(
          { id: ID, title: "Nowa rozmowa", updated_at: "2026-10-01T08:00:00Z", active: false, incognito: true, incognito_bezczynnosc_min: 120 },
          201,
        );
      // Lista rozmów nigdy nie zawiera rozmowy incognito.
      if (adres === "/api/conversations") return json(LISTA);
      if (adres === `/api/conversations/${ID}` && metoda === "DELETE") return json({ ok: true });
      if (adres === `/api/conversations/${ID}/messages`) return json({ run_id: "r1" }, 202);
      if (adres.startsWith("/api/voice/config")) return json({ available: false, voices: [], default_voice: "" });
      if (adres.includes("tasks") || adres.includes("w-toku")) return json([]);
      return json({});
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const trasa: Route = { view: "chat", conversationId: null };

function otworz() {
  render(<Workspace username="Anna" cloudUrl="" route={trasa} navigate={vi.fn()} onLoggedOut={() => undefined} />);
}

describe("rozmowa incognito w aplikacji", () => {
  it("przełącznik zakłada rozmowę incognito, pasek zostaje po odświeżeniu listy, zakończenie ją kasuje", async () => {
    otworz();
    const przelacznik = await screen.findByRole("switch", { name: "Incognito" });
    expect(przelacznik.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(przelacznik);

    await waitFor(() => expect(document.querySelector("[data-incognito]")).toBeTruthy());
    const oznaczenie = document.querySelector("[data-incognito]") as HTMLElement;
    expect(within(oznaczenie).getByText("Incognito")).toBeTruthy();
    expect(within(oznaczenie).getByText(/po 2 godzinach bez aktywności/)).toBeTruthy();
    expect(zadania.find((z) => z.metoda === "POST" && z.adres === "/api/conversations")?.tresc).toEqual({ incognito: true });
    await waitFor(() => expect(screen.getByRole("switch", { name: "Incognito" }).getAttribute("aria-checked")).toBe("true"));

    // Wiadomość idzie do rozmowy incognito; lista po odświeżeniu jej nie zawiera, a tryb zostaje oznaczony.
    const pole = (await screen.findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    fireEvent.change(pole, { target: { value: "Tajne pytanie" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(zadania.some((z) => z.adres === `/api/conversations/${ID}/messages`)).toBe(true));
    await waitFor(() => expect(zadania.filter((z) => z.adres === "/api/conversations" && z.metoda === "GET").length).toBeGreaterThan(1));
    expect(document.querySelector("[data-incognito]")).toBeTruthy();

    zapamietajWersje(kluczWersji(ID, 1), "niewysłany szkic");
    fireEvent.click(within(oznaczenie).getByRole("button", { name: "Zakończ i usuń" }));
    await waitFor(() => expect(zadania.some((z) => z.metoda === "DELETE" && z.adres === `/api/conversations/${ID}`)).toBe(true));
    await waitFor(() => expect(document.querySelector("[data-incognito]")).toBeNull());
    expect((await screen.findByRole("switch", { name: "Incognito" })).getAttribute("aria-checked")).toBe("false");
    expect(przejmijWersje(kluczWersji(ID, 1))).toBe("");
  });

  it("wyłączenie przełącznika w pustej rozmowie incognito kasuje ją", async () => {
    otworz();
    fireEvent.click(await screen.findByRole("switch", { name: "Incognito" }));
    await waitFor(() => expect(document.querySelector("[data-incognito]")).toBeTruthy());
    fireEvent.click(screen.getByRole("switch", { name: "Incognito" }));
    await waitFor(() => expect(zadania.some((z) => z.metoda === "DELETE" && z.adres === `/api/conversations/${ID}`)).toBe(true));
    await waitFor(() => expect(document.querySelector("[data-incognito]")).toBeNull());
  });
});

describe("poBezczynnosci", () => {
  it("podaje limit słownie", () => {
    expect(poBezczynnosci(120)).toBe("po 2 godzinach");
    expect(poBezczynnosci(60)).toBe("po godzinie");
    expect(poBezczynnosci(45)).toBe("po 45 minutach");
    expect(poBezczynnosci(1)).toBe("po minucie");
    expect(poBezczynnosci(undefined)).toBe("po 2 godzinach");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
