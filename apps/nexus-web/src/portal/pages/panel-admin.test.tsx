// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/panel-admin.test.tsx
// Responsibility:   Implements panel-admin.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Testy panelu administratora: obsługa zgłoszenia z formularza kontaktowego — znacznik
// „Odpowiedziano” z datą ustawianą przez serwer i kategoria zgłoszenia.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelAdministratora } from "./panel-admin";
import { DostawcaNawigacji } from "../ui";
import type { WiadomoscKontaktowa } from "../api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const ZGLOSZENIE: WiadomoscKontaktowa = {
  id: "0b7f5c1e-2d3a-4c5b-8e9f-1a2b3c4d5e6f",
  name: "Anna Kowalska",
  email: "anna@example.com",
  subject: "Zakres pracy",
  body: "Czy plan Pro wystarczy na 200 stron miesięcznie?",
  handled: false,
  created_at: "2026-09-28T10:00:00+00:00",
  odpowiedziano_at: null,
  kategoria: "",
};

interface Wywolanie {
  metoda: string;
  adres: string;
  dane: Record<string, unknown> | undefined;
}

function podstawFetch(odpowiedzObslugi: () => { status: number; dane: unknown }) {
  const wywolania: Wywolanie[] = [];
  vi.stubGlobal("fetch", async (adres: string, init: RequestInit = {}) => {
    const metoda = init.method ?? "GET";
    wywolania.push({ metoda, adres, dane: init.body ? JSON.parse(String(init.body)) : undefined });
    let status = 200;
    let dane: unknown = { items: [], total: 0, page: 1, pages: 1, per_page: 50 };
    if (adres.endsWith("/admin/wiadomosci")) dane = [ZGLOSZENIE];
    if (metoda === "PATCH") ({ status, dane } = odpowiedzObslugi());
    return new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });
  });
  return wywolania;
}

function pokaz() {
  return render(
    <DostawcaNawigacji nawiguj={() => {}}>
      <PanelAdministratora administrator />
    </DostawcaNawigacji>,
  );
}

describe("obsługa zgłoszeń z formularza", () => {
  it("oznacza zgłoszenie jako odpowiedziane i pokazuje datę z serwera", async () => {
    const wywolania = podstawFetch(() => ({
      status: 200,
      dane: { id: ZGLOSZENIE.id, handled: true, odpowiedziano_at: "2026-09-28T12:30:00+00:00", kategoria: "" },
    }));
    pokaz();
    const znacznik = await screen.findByRole("checkbox", { name: "Odpowiedziano" });
    fireEvent.click(znacznik);
    await waitFor(() => {
      const zaznaczony = screen.getByRole("checkbox", { name: /Odpowiedziano 28/ }) as HTMLInputElement;
      expect(zaznaczony.checked).toBe(true);
    });
    const zmiana = wywolania.find((wywolanie) => wywolanie.metoda === "PATCH");
    expect(zmiana?.adres).toContain(`/api/portal/admin/wiadomosci/${ZGLOSZENIE.id}`);
    expect(zmiana?.dane).toEqual({ odpowiedziano: true });
  });

  it("zapisuje kategorię, a błąd serwera pokazuje przy zgłoszeniu", async () => {
    let odpowiedz: { status: number; dane: unknown } = {
      status: 200,
      dane: { id: ZGLOSZENIE.id, handled: false, odpowiedziano_at: null, kategoria: "firma" },
    };
    const wywolania = podstawFetch(() => odpowiedz);
    pokaz();
    const kategoria = (await screen.findByRole("combobox", { name: /Kategoria/ })) as HTMLSelectElement;
    fireEvent.change(kategoria, { target: { value: "firma" } });
    await waitFor(() => expect(kategoria.value).toBe("firma"));
    expect(wywolania.find((wywolanie) => wywolanie.metoda === "PATCH")?.dane).toEqual({ kategoria: "firma" });

    odpowiedz = { status: 422, dane: { detail: "Nieznana kategoria." } };
    fireEvent.change(kategoria, { target: { value: "inne" } });
    expect(await screen.findByText("Nieznana kategoria.")).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
