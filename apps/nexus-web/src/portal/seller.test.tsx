// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/seller.test.tsx
// Responsibility:   Implements seller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dane sprzedawcy na powierzchniach przed zakupem: stopki strony produktu i portalu podają samą nazwę
// spółki, a dokumenty prawne są w Nexus Home. Jedno źródło — portal/seller.ts.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adresSiedziby,
  nipPoprawny,
  oznaczeniaRejestrowe,
  regonPoprawny,
  SPRZEDAWCA,
  wierszSprzedawcy,
  zdanieRejestrowe,
} from "./seller";
import { Stopka as StopkaStronyProduktu } from "../landing/landing";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

/** Tekst bez twardych spacji — w asercjach wygodniej porównywać zwykłe. */
const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/ /g, " ");

describe("dane sprzedawcy", () => {
  it("mają poprawne numery z rejestru", () => {
    expect(nipPoprawny(SPRZEDAWCA.nip)).toBe(true);
    expect(regonPoprawny(SPRZEDAWCA.regon)).toBe(true);
    expect(SPRZEDAWCA.krs).toMatch(/^\d{10}$/);
    expect(nipPoprawny("5482734803")).toBe(false);
    expect(regonPoprawny("388115433")).toBe(false);
  });

  it("składają adres i oznaczenia z twardą spacją między oznaczeniem a numerem", () => {
    expect(adresSiedziby()).toBe("ul. Gen. J. Hallera 81, 43-400 Cieszyn");
    const rejestr =
      "KRS 0000882447 · NIP 5482734802 · REGON 388115432 · " +
      "Sąd Rejonowy w Bielsku-Białej, VIII Wydział Gospodarczy KRS · kapitał zakładowy 555 000,00 zł";
    expect(zwykle(oznaczeniaRejestrowe().join(" · "))).toBe(rejestr);
    expect(zwykle(wierszSprzedawcy())).toBe(
      `Danaco Holding Group Sp. z o.o., ul. Gen. J. Hallera 81, 43-400 Cieszyn · ${rejestr}`,
    );
  });

  it("pomijają sąd rejestrowy i kapitał, gdy ich nie ma", () => {
    const bez = { ...SPRZEDAWCA, sadRejestrowy: "", kapitalZakladowy: "" };
    expect(oznaczeniaRejestrowe(bez)).toHaveLength(3);
    expect(wierszSprzedawcy(bez)).not.toContain("Sąd");
    expect(wierszSprzedawcy(bez)).not.toContain("kapitał");
  });
});

describe("zdanie rejestrowe sprzedawcy", () => {
  it("dopisuje sąd rejestrowy i kapitał w zdaniu rejestrowym, gdy są znane", () => {
    const zdanie = zwykle(
      zdanieRejestrowe({ ...SPRZEDAWCA, sadRejestrowy: "Sąd Rejonowy (przykład)", kapitalZakladowy: "5000 zł" }),
    );
    expect(zdanie).toContain("Krajowego Rejestru Sądowego prowadzonego przez Sąd Rejonowy (przykład), pod numerem");
    expect(zdanie).toMatch(/kapitał zakładowy 5000 zł\.$/);
  });
});

describe("powierzchnie przed zakupem", () => {
  // Stopka strony produktu podaje tylko nazwę spółki — bez oznaczeń rejestrowych i bez adresu
  // (to strona produktu, nie strona spółki). Pełne dane są na stronie kontaktu i w dokumentach
  // prawnych — sprawdzają to testy niżej.
  it("stopka strony produktu pokazuje nazwę firmy bez oznaczeń rejestrowych ani adresu", () => {
    render(<StopkaStronyProduktu />);
    const tekst = zwykle(screen.getByRole("contentinfo").textContent);
    expect(tekst).toContain(SPRZEDAWCA.nazwa);
    expect(tekst).not.toContain("KRS 0000882447");
    expect(tekst).not.toContain("NIP 5482734802");
    expect(tekst).not.toContain("REGON 388115432");
    expect(tekst).not.toContain(SPRZEDAWCA.ulica);
  });

  it("stopka portalu pokazuje nazwę firmy bez oznaczeń rejestrowych ani adresu", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/state")
        ? { admin: false }
        : adres.includes("/session")
          ? { konto: null }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const { Portal } = await import("./portal");
    render(<Portal />);
    await waitFor(() => expect(screen.getByRole("contentinfo")).toBeTruthy());
    const tekst = zwykle(screen.getByRole("contentinfo").textContent);
    expect(tekst).toContain(SPRZEDAWCA.nazwa);
    expect(tekst).not.toContain("KRS 0000882447");
    expect(tekst).not.toContain(SPRZEDAWCA.ulica);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
