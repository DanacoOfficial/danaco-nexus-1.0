// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/files.test.tsx
// Responsibility:   Implements files.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlikiPage } from "../modules/files/files-page";
import { module as modulPlikow } from "../modules/files";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const KATALOGI = [
  { id: "k1", parent_id: null, nazwa: "Faktury", opis: "", rodzaj: "projekt", kolor: "", przypiety: true, plikow: 2, updated_at: "2026-09-20T10:00:00Z" },
  { id: "k2", parent_id: null, nazwa: "Zdjęcia z wakacji", opis: "", rodzaj: "katalog", kolor: "", przypiety: false, plikow: 0, updated_at: "2026-09-20T10:00:00Z" },
];

const ZAWARTOSC = {
  pliki: [
    { id: "p1", name: "scan_0012.pdf", tytul: "Umowa najmu", mime: "application/pdf", size: 1024, created_at: "2026-09-20T10:00:00Z", katalog_id: "k1" },
    { id: "p2", name: "morze.jpg", tytul: "", mime: "image/jpeg", size: 2048, created_at: "2026-09-19T10:00:00Z", katalog_id: null },
  ],
  przestrzen: { zajete: 3072, limit: 1073741824, opis_limitu: "1 GB", plan: "Osobisty" },
};

function serwer(zawartosc = ZAWARTOSC) {
  const wywolania: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      wywolania.push(String(url));
      const dane = String(url).includes("/directories") ? KATALOGI : zawartosc;
      return new Response(JSON.stringify(dane), { headers: { "content-type": "application/json" } });
    }),
  );
  return wywolania;
}

describe("przestrzeń plików", () => {
  it("pokazuje katalogi użytkownika, pliki i zajęte miejsce", async () => {
    serwer();
    render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Faktury")).toBeTruthy());
    expect(screen.getByText("Zdjęcia z wakacji")).toBeTruthy();
    // Własny tytuł wygrywa z nazwą z dysku, ale nazwa nadal jest widoczna.
    // Katalogi i zawartość katalogu to dwa osobne żądania — czekamy na oba, inaczej test
    // bywał czerwony na obciążonej maszynie (kontrola wydania), choć nic się nie zepsuło.
    await waitFor(() => expect(screen.getByText("Umowa najmu")).toBeTruthy());
    expect(screen.getByText("scan_0012.pdf")).toBeTruthy();
    expect(screen.getByText("morze.jpg")).toBeTruthy();
    // Pasek przestrzeni jest i w panelu bocznym, i w przełączniku wąskiego modułu (CSS wybiera jeden).
    expect(screen.getAllByText("z 1 GB").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Plan Osobisty").length).toBeGreaterThan(0);
  });

  it("filtr rodzaju pyta serwer o wskazaną grupę", async () => {
    const wywolania = serwer();
    render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Faktury")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Zdjęcia" }));
    await waitFor(() => expect(wywolania.some((url) => url.includes("rodzaj=zdjecia"))).toBe(true));
  });

  it("wyszukiwanie trafia do zapytania", async () => {
    const wywolania = serwer();
    render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Faktury")).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText("Szukaj po nazwie…"), { target: { value: "umowa" } });
    await waitFor(() => expect(wywolania.some((url) => url.includes("q=umowa"))).toBe(true), { timeout: 2000 });
  });

  it("pusty katalog tłumaczy, co zrobić, zamiast pokazywać pustkę", async () => {
    serwer({ pliki: [], przestrzen: ZAWARTOSC.przestrzen });
    render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Tu jeszcze nic nie ma")).toBeTruthy());
    expect(screen.getByText(/Dodaj pliki albo poproś Nexusa/)).toBeTruthy();
  });

  it("karty plików wchodzą kaskadą, a zaznaczanie działa dalej", async () => {
    // `Stagger` klonuje dzieci, dopisując klasę i opóźnienie. Gdyby przy okazji zgubił
    // `key` albo nadpisał `className` pozycji, lista straciłaby stan zaznaczenia i styl
    // wybranej karty — dlatego test sprawdza kaskadę **i** zachowanie razem.
    serwer();
    const { container } = render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Umowa najmu")).toBeTruthy());
    const karty = [...container.querySelectorAll("li")];
    expect(karty.length).toBeGreaterThan(0);
    expect(karty[0]?.className).toContain("ui-wejscie");
    // Klasy własne pozycji zostają — kaskada dokłada, nie podmienia.
    expect(karty[0]?.className).toContain("rounded-xl");
  });

  it("moduł nie zagnieżdża drugiego głównego regionu (4.16)", async () => {
    // Powłoka aplikacji ma już `main`; Pliki muszą używać `section`.
    serwer();
    const { container } = render(<PlikiPage />);
    await waitFor(() => expect(screen.getByText("Umowa najmu")).toBeTruthy());
    expect(container.querySelectorAll("main").length).toBe(0);
    expect(container.querySelector("section")).toBeTruthy();
  });

  it("moduł ma krótką etykietę mieszczącą się w pasku", () => {
    expect(modulPlikow.id).toBe("pliki");
    expect(modulPlikow.label.length).toBeLessThanOrEqual(9);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
