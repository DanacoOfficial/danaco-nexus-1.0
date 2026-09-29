// Dane sprzedawcy na powierzchniach przed zakupem: pełne na stronie kontaktu, a stopki strony
// produktu i portalu podają samą nazwę spółki. Jedno źródło — portal/sprzedawca.ts.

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
  zdanieRejestrowe,
} from "./sprzedawca";
import { ADMINISTRATOR, POLITYKA_PRYWATNOSCI, REGULAMIN } from "./tresc-prawna";
import zrodloTresciPrawnej from "./tresc-prawna.ts?raw";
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
    const rejestr =
      "KRS 0000882447 · NIP 5482734802 · REGON 388115432 · " +
      "Sąd Rejonowy w Bielsku-Białej, VIII Wydział Gospodarczy KRS · kapitał zakładowy 555 000,00 zł";
    expect(zwykle(oznaczeniaRejestrowe().join(" · "))).toBe(rejestr);
    expect(zwykle(wierszSprzedawcy())).toBe(
      `Danaco Holding Group Sp. z o.o., ul. Gen. J. Hallera 81, 43-400 Cieszyn · ${rejestr}`,
    );
    expect(zwykle(wierszRejestrowy())).toBe(`Siedziba: ul. Gen. J. Hallera 81, 43-400 Cieszyn · ${rejestr}`);
  });

  it("pomijają sąd rejestrowy i kapitał, gdy ich nie ma", () => {
    const bez = { ...SPRZEDAWCA, sadRejestrowy: "", kapitalZakladowy: "" };
    expect(oznaczeniaRejestrowe(bez)).toHaveLength(3);
    expect(wierszRejestrowy(bez)).not.toContain("Sąd");
    expect(wierszRejestrowy(bez)).not.toContain("kapitał");
  });
});

describe("dane sprzedawcy w dokumentach prawnych", () => {
  it("są tym samym zdaniem co w sprzedawca.ts", () => {
    expect(ADMINISTRATOR.nazwa).toBe(SPRZEDAWCA.nazwa);
    expect(ADMINISTRATOR.poczta).toBe(SPRZEDAWCA.poczta);
    expect(ADMINISTRATOR.daneRejestrowe).toBe(zdanieRejestrowe());
  });

  it("stoją w regulaminie i w polityce prywatności zaraz po nazwie spółki", () => {
    for (const tresc of [REGULAMIN.sekcje[0].tresc, POLITYKA_PRYWATNOSCI.sekcje[0].tresc]) {
      sprawdzDane(zwykle(tresc));
    }
  });

  it("plik treści prawnych nie ma importów — witryna wczytuje go w izolacji", () => {
    // narzedzia/przenies-tresc-prawna.mjs w repozytorium witryny wyciąga z gita sam ten plik.
    expect(zrodloTresciPrawnej).not.toMatch(/^\s*import\s/m);
  });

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
    const tekst = zwykle(screen.getByRole("contentinfo").textContent);
    expect(tekst).toContain(SPRZEDAWCA.nazwa);
    expect(tekst).not.toContain("KRS 0000882447");
    expect(tekst).not.toContain(SPRZEDAWCA.ulica);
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
