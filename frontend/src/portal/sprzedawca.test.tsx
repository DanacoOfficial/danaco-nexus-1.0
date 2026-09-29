// Dane sprzedawcy na powierzchniach przed zakupem: stopka strony produktu, stopka portalu (także
// pod cennikiem) i strona kontaktu. Jedno źródło — portal/sprzedawca.ts.

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adresSiedziby,
  nipPoprawny,
  oznaczeniaRejestrowe,
  regonPoprawny,
  SPRZEDAWCA,
  wierszRejestrowy,
  wierszSprzedawcy,
} from "./sprzedawca";
import { Stopka as StopkaStronyProduktu } from "../landing/Landing";
import { Kontakt } from "./strony/Kontakt";
import { DostawcaNawigacji } from "./ui";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

/** Tekst bez twardych spacji — w asercjach wygodniej porównywać zwykłe. */
const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/ /g, " ");

function sprawdzDane(tekst: string) {
  expect(tekst).toContain(SPRZEDAWCA.nazwa);
  expect(tekst).toContain("ul. Gen. J. Hallera 81, 43-400 Cieszyn");
  expect(tekst).toContain("KRS 0000882447");
  expect(tekst).toContain("NIP 5482734802");
  expect(tekst).toContain("REGON 388115432");
}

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
    expect(oznaczeniaRejestrowe()).toEqual(["KRS 0000882447", "NIP 5482734802", "REGON 388115432"]);
    expect(zwykle(wierszSprzedawcy())).toBe(
      "Danaco Holding Group Sp. z o.o., ul. Gen. J. Hallera 81, 43-400 Cieszyn · KRS 0000882447 · NIP 5482734802 · REGON 388115432",
    );
    expect(zwykle(wierszRejestrowy())).toBe(
      "Siedziba: ul. Gen. J. Hallera 81, 43-400 Cieszyn · KRS 0000882447 · NIP 5482734802 · REGON 388115432",
    );
  });

  it("dopisują sąd rejestrowy i kapitał dopiero wtedy, gdy są znane", () => {
    const pelne = { ...SPRZEDAWCA, sadRejestrowy: "Sąd Rejonowy (przykład)", kapitalZakladowy: "5000 zł" };
    expect(oznaczeniaRejestrowe(pelne).slice(3)).toEqual(["Sąd Rejonowy (przykład)", "kapitał zakładowy 5000 zł"]);
    expect(wierszRejestrowy()).not.toContain("Sąd");
    expect(wierszRejestrowy()).not.toContain("kapitał");
  });
});

describe("powierzchnie przed zakupem", () => {
  it("stopka strony produktu pokazuje firmę, siedzibę, KRS i NIP", () => {
    render(<StopkaStronyProduktu />);
    sprawdzDane(zwykle(screen.getByRole("contentinfo").textContent));
  });

  it("stopka portalu pokazuje firmę, siedzibę, KRS i NIP", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/stan")
        ? { registration_open: true, admin: false }
        : adres.includes("/sesja")
          ? { konto: null }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const { Portal } = await import("./Portal");
    render(<Portal />);
    await waitFor(() => expect(screen.getByRole("contentinfo")).toBeTruthy());
    sprawdzDane(zwykle(screen.getByRole("contentinfo").textContent));
  });

  it("strona kontaktu podaje dane firmy obok adresu poczty", () => {
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Kontakt />
      </DostawcaNawigacji>,
    );
    const dane = screen.getByRole("heading", { name: "Dane firmy" }).nextElementSibling;
    expect(dane?.tagName).toBe("ADDRESS");
    sprawdzDane(zwykle(within(dane as HTMLElement).getByText(/Danaco Holding/).closest("address")?.textContent));
  });
});
