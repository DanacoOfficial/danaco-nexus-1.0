// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/__tests__/files-page.test.tsx
// Responsibility:   Implements files-page.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PlikiPage } from "../files-page";

vi.mock("../../../components/preview/preview-file", () => ({
  PodgladPliku: ({ nazwa, zrodlo }: { nazwa: string; zrodlo: { rodzaj: string; kontekst: string } }) => (
    <div data-testid="podglad">{`${nazwa}|${zrodlo.rodzaj}|${zrodlo.kontekst}`}</div>
  ),
}));

const KATALOGI = [
  { id: "k1", parent_id: null, nazwa: "Faktury", opis: "", rodzaj: "katalog", kolor: "", przypiety: false, plikow: 1, updated_at: "2026-09-20T10:00:00Z" },
];
const plik = (id: string, name: string, size: number, dzien: number, mime = "text/plain") => ({
  id,
  name,
  tytul: "",
  mime,
  size,
  created_at: `2026-09-${String(dzien).padStart(2, "0")}T10:00:00Z`,
  katalog_id: null,
});
const ZAWARTOSC = {
  pliki: [plik("p1", "a.txt", 10, 3), plik("p2", "b.png", 3000, 2, "image/png"), plik("p3", "c.txt", 20, 1)],
  przestrzen: { zajete: 3030, limit: 1073741824, opis_limitu: "1 GB", plan: "Osobisty" },
};

interface Zapis {
  metoda: string;
  url: string;
  cialo: unknown;
}
let zapisy: Zapis[];

function serwer() {
  zapisy = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const metoda = init?.method ?? "GET";
      let cialo: unknown = init?.body;
      if (typeof cialo === "string") cialo = JSON.parse(cialo);
      zapisy.push({ metoda, url: String(url), cialo });
      if (String(url).endsWith("/zip")) return new Response(new Blob(["zip"]), { headers: { "content-type": "application/zip" } });
      if (String(url).endsWith("/delete")) return json({ ok: true, usuniete: (cialo as { ids: string[] }).ids.length });
      if (String(url).endsWith("/assign")) return json({ ok: true, przeniesione: (cialo as { pliki: string[] }).pliki.length });
      const pojedynczy = /\/api\/storage\/([^/?]+)$/.exec(String(url));
      if (metoda === "GET" && pojedynczy && pojedynczy[1] !== "directories") {
        return pojedynczy[1] === "stary"
          ? json(plik("stary", "z-2025.txt", 5, 1))
          : new Response(JSON.stringify({ detail: "Nie znaleziono pliku." }), { status: 404, headers: { "content-type": "application/json" } });
      }
      if (metoda === "PATCH") return json({ ...ZAWARTOSC.pliki[0], tytul: "Nowa" });
      return json(String(url).includes("/directories") ? KATALOGI : ZAWARTOSC);
    }),
  );
}
const json = (dane: unknown) => new Response(JSON.stringify(dane), { headers: { "content-type": "application/json" } });
const wywolano = (metoda: string, koniec: string) => zapisy.filter((z) => z.metoda === metoda && z.url.endsWith(koniec));
const wiersz = (nazwa: string) => screen.getByTitle(nazwa);

async function otworz() {
  render(<PlikiPage />);
  await waitFor(() => expect(screen.getByTitle("a.txt")).toBeTruthy());
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/m/pliki");
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:zip"), revokeObjectURL: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("przeglądarka plików", () => {
  it("domyślnie sortuje po dacie malejąco i pozwala zmienić kierunek", async () => {
    serwer();
    await otworz();
    const nazwy = () => [...document.querySelectorAll("button[data-otworz]")].map((b) => b.getAttribute("title"));
    expect(nazwy()).toEqual(["a.txt", "b.png", "c.txt"]);
    fireEvent.click(screen.getByRole("button", { name: "Kolejność malejąca" }));
    expect(nazwy()).toEqual(["c.txt", "b.png", "a.txt"]);
  });

  it("zapamiętuje widok siatki w localStorage", async () => {
    serwer();
    await otworz();
    fireEvent.click(screen.getByRole("button", { name: "Widok siatki" }));
    expect(window.localStorage.getItem("nexus.pliki.widok")).toBe("siatka");
    cleanup();
    await otworz();
    expect(screen.getByRole("button", { name: "Widok siatki" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("działa też bez pamięci przeglądarki", async () => {
    serwer();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("zablokowana");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("zablokowana");
    });
    await otworz();
    fireEvent.click(screen.getByRole("button", { name: "Widok siatki" }));
    expect(screen.getByRole("button", { name: "Widok siatki" }).getAttribute("aria-pressed")).toBe("true");
    vi.restoreAllMocks();
  });

  it("miniatura obrazu pochodzi z /thumbnail", async () => {
    serwer();
    await otworz();
    expect(document.querySelector('img[src="/api/files/p2/thumbnail"]')).toBeTruthy();
  });

  it("Enter otwiera podgląd ze źródłem plików rozmów", async () => {
    serwer();
    await otworz();
    fireEvent.click(wiersz("a.txt"));
    expect((await screen.findByTestId("podglad")).textContent).toBe("a.txt|plikiRozmow|p1");
  });

  it("strzałki przenoszą fokus, Spacja zaznacza, Shift+strzałka rozszerza zaznaczenie", async () => {
    serwer();
    await otworz();
    wiersz("a.txt").focus();
    fireEvent.keyDown(wiersz("a.txt"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(wiersz("b.png"));
    fireEvent.keyDown(wiersz("b.png"), { key: " " });
    fireEvent.keyDown(wiersz("b.png"), { key: "ArrowDown", shiftKey: true });
    expect(screen.getByText("Zaznaczono 2")).toBeTruthy();
  });

  it("Shift+klik zaznacza zakres, Ctrl+A wszystko", async () => {
    serwer();
    await otworz();
    fireEvent.click(wiersz("a.txt"), { ctrlKey: true });
    fireEvent.click(wiersz("c.txt"), { shiftKey: true });
    expect(screen.getByText("Zaznaczono 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Odznacz" }));
    fireEvent.keyDown(wiersz("b.png"), { key: "a", ctrlKey: true });
    expect(screen.getByText("Zaznaczono 3")).toBeTruthy();
  });

  it("F2 otwiera okno zmiany nazwy i zapisuje własną nazwę", async () => {
    serwer();
    await otworz();
    fireEvent.keyDown(wiersz("a.txt"), { key: "F2" });
    const okno = await screen.findByRole("dialog", { name: "Zmień nazwę pliku" });
    fireEvent.change(within(okno).getByLabelText("Nazwa pliku"), { target: { value: "Nowa" } });
    fireEvent.click(within(okno).getByRole("button", { name: "Zmień" }));
    await waitFor(() => expect(wywolano("PATCH", "/api/storage/p1")[0]?.cialo).toEqual({ tytul: "Nowa" }));
  });

  it("Delete pyta o potwierdzenie i usuwa zbiorczo jednym żądaniem", async () => {
    serwer();
    await otworz();
    fireEvent.click(wiersz("a.txt"), { ctrlKey: true });
    fireEvent.click(wiersz("c.txt"), { ctrlKey: true });
    fireEvent.keyDown(wiersz("a.txt"), { key: "Delete" });
    const okno = await screen.findByRole("dialog", { name: "Usunąć 2 pliki?" });
    expect(wywolano("POST", "/api/storage/delete")).toHaveLength(0);
    fireEvent.click(within(okno).getByRole("button", { name: "Usuń" }));
    await waitFor(() => expect(wywolano("POST", "/api/storage/delete")[0]?.cialo).toEqual({ ids: ["p1", "p3"] }));
  });

  it("anulowanie potwierdzenia niczego nie usuwa", async () => {
    serwer();
    await otworz();
    fireEvent.keyDown(wiersz("a.txt"), { key: "Delete" });
    const okno = await screen.findByRole("dialog", { name: "Usunąć „a.txt”?" });
    fireEvent.click(within(okno).getByRole("button", { name: "Anuluj" }));
    expect(wywolano("POST", "/api/storage/delete")).toHaveLength(0);
  });

  it("Pobierz ZIP wysyła zaznaczone identyfikatory", async () => {
    serwer();
    await otworz();
    fireEvent.click(wiersz("b.png"), { ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Pobierz ZIP" }));
    await waitFor(() => expect(wywolano("POST", "/api/storage/zip")[0]?.cialo).toEqual({ ids: ["p2"] }));
  });

  it("wysłanie do rozmowy zgłasza zdarzenie powłoce, a bez odbiorcy mówi wprost, że nie działa", async () => {
    serwer();
    await otworz();
    const odbiorca = vi.fn((zdarzenie: Event) => zdarzenie.preventDefault());
    window.addEventListener("nexus:pliki-do-rozmowy", odbiorca);
    fireEvent.click(wiersz("a.txt"), { ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Wyślij do rozmowy" }));
    expect(odbiorca).toHaveBeenCalledTimes(1);
    expect((odbiorca.mock.calls[0][0] as CustomEvent).detail.pliki[0]).toEqual({ id: "p1", nazwa: "a.txt", mime: "text/plain" });
    expect(screen.queryByRole("alert")).toBeNull();
    window.removeEventListener("nexus:pliki-do-rozmowy", odbiorca);
    fireEvent.click(screen.getByRole("button", { name: "Wyślij do rozmowy" }));
    expect((await screen.findByRole("alert")).textContent).toContain("nie jest jeszcze dostępne");
  });

  it("przeciągany wiersz niesie identyfikator w typie application/x-nexus-plik", async () => {
    serwer();
    await otworz();
    const dane: Record<string, string> = {};
    fireEvent.dragStart(wiersz("b.png").closest("li")!, {
      dataTransfer: { setData: (typ: string, wartosc: string) => (dane[typ] = wartosc), effectAllowed: "" },
    });
    expect(JSON.parse(dane["application/x-nexus-plik"])).toMatchObject({ id: "p2", nazwa: "b.png", mime: "image/png" });
  });

  it("adres ?plik=<id> otwiera podgląd tego pliku i zaznacza wiersz", async () => {
    serwer();
    window.history.replaceState(null, "", "/m/pliki?plik=p3");
    render(<PlikiPage />);
    expect((await screen.findByTestId("podglad")).textContent).toBe("c.txt|plikiRozmow|p3");
    expect(wiersz("c.txt").closest("li")!.className).toContain("border-accent");
  });

  it("adres ?plik= z identyfikatorem spoza listy pobiera plik wprost i otwiera podgląd", async () => {
    serwer();
    window.history.replaceState(null, "", "/m/pliki?plik=stary");
    render(<PlikiPage />);
    expect((await screen.findByTestId("podglad")).textContent).toBe("z-2025.txt|plikiRozmow|stary");
    expect(wywolano("GET", "/api/storage/stary")).toHaveLength(1);
  });

  it("adres ?plik= z nieznanym identyfikatorem (404) pokazuje czytelny komunikat", async () => {
    serwer();
    window.history.replaceState(null, "", "/m/pliki?plik=nie-ma");
    render(<PlikiPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("Nie znaleziono pliku");
    expect(screen.queryByTestId("podglad")).toBeNull();
    expect(wywolano("GET", "/api/storage/nie-ma")).toHaveLength(1);
  });

  it("przenoszenie z menu wiersza wysyła przypisanie do katalogu", async () => {
    serwer();
    await otworz();
    fireEvent.click(screen.getByRole("button", { name: "Działania pliku a.txt" }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Faktury" }));
    await waitFor(() => expect(wywolano("POST", "/api/storage/assign")[0]?.cialo).toEqual({ pliki: ["p1"], katalog_id: "k1" }));
  });

  it("spóźniona odpowiedź na starsze zapytanie nie nadpisuje wyników wyszukiwania", async () => {
    let pierwsza: (odpowiedz: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (String(url).includes("/directories")) return Promise.resolve(json(KATALOGI));
        if (String(url).includes("q=b")) return Promise.resolve(json({ ...ZAWARTOSC, pliki: [ZAWARTOSC.pliki[1]] }));
        return new Promise<Response>((gotowa) => {
          pierwsza = gotowa;
        });
      }),
    );
    render(<PlikiPage />);
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "b" } });
    await waitFor(() => expect(screen.getByTitle("b.png")).toBeTruthy());
    pierwsza(json(ZAWARTOSC));
    await new Promise((koniec) => setTimeout(koniec, 20));
    expect(screen.queryByTitle("a.txt")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
