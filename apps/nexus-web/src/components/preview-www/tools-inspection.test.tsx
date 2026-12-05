// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/tools-inspection.test.tsx
// Responsibility:   Implements tools-inspection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NarzedziaInspekcji } from "./tools-inspection";
import type { WezelDom, ZdarzenieInspekcji, ZrodloInspekcji } from "./types";

afterEach(cleanup);

const WEZEL: WezelDom = {
  selektor: "main > section.hero",
  znacznik: "section",
  atrybuty: { class: "hero" },
  outerHTML: '<section class="hero"><h1>Tytuł</h1></section>',
  style: { display: "block" },
  pudelko: { szerokosc: 100, wysokosc: 50, margines: [0, 0, 0, 0], ramka: [1, 1, 1, 1], wypelnienie: [8, 8, 8, 8] },
  dzieci: [{ selektor: "main > section.hero > h1", znacznik: "h1", atrybuty: {} }],
};

function atrapa() {
  let cb: (z: ZdarzenieInspekcji) => void = () => {};
  const zrodlo: ZrodloInspekcji & { emituj: (z: ZdarzenieInspekcji) => void } = {
    subskrybuj: vi.fn((f) => {
      cb = f;
      return () => {};
    }),
    wlaczWskazywanie: vi.fn(),
    wylaczWskazywanie: vi.fn(),
    pobierzWezel: vi.fn(async () => WEZEL),
    zrzut: vi.fn(async () => new Blob(["x"], { type: "image/png" })),
    dostepnosc: vi.fn(async () => [
      {
        id: "image-alt",
        waznosc: "critical" as const,
        opis: "Obrazy mają alternatywny tekst",
        pomoc: "Obrazy muszą mieć tekst alternatywny",
        wezly: [{ selektor: "img.logo", html: "<img>" }],
      },
    ]),
    emituj: (z) => act(() => cb(z)),
  };
  return zrodlo;
}

describe("NarzedziaInspekcji", () => {
  it("konsola pokazuje błąd z plikiem i wierszem oraz licznik", async () => {
    const z = atrapa();
    render(<NarzedziaInspekcji zrodlo={z} />);
    z.emituj({ rodzaj: "konsola", wpis: { poziom: "error", tekst: "Uncaught TypeError: x", zrodlo: "app.js", wiersz: 12, kolumna: 7, czas: 1 } });
    const karta = screen.getByRole("tab", { name: /Konsola/ });
    expect(karta.textContent).toContain("1");
    fireEvent.click(karta);
    expect(screen.getByText("Uncaught TypeError: x")).toBeTruthy();
    expect(screen.getByText("app.js:12:7")).toBeTruthy();
  });

  it("sieć wyświetla żądania", () => {
    const z = atrapa();
    render(<NarzedziaInspekcji zrodlo={z} />);
    z.emituj({ rodzaj: "siec", wpis: { metoda: "GET", adres: "/dane.json", status: 404, czasMs: 12, rodzaj: "fetch" } });
    fireEvent.click(screen.getByRole("tab", { name: "Sieć" }));
    expect(screen.getByText("/dane.json")).toBeTruthy();
    expect(screen.getByText("404")).toBeTruthy();
  });

  it("wskazanie elementu pokazuje selektor, a „Popraw ten element z Nexusem” dołącza selektor i HTML", async () => {
    const z = atrapa();
    const naDolacz = vi.fn();
    render(<NarzedziaInspekcji zrodlo={z} naDolaczDoRozmowy={naDolacz} />);
    fireEvent.click(screen.getByRole("button", { name: "Wskaż element" }));
    expect(z.wlaczWskazywanie).toHaveBeenCalled();
    z.emituj({ rodzaj: "wskazano", wezel: WEZEL });
    expect(screen.getByTestId("selektor-elementu").textContent).toBe("main > section.hero");
    fireEvent.click(screen.getByRole("button", { name: "Popraw ten element z Nexusem" }));
    await waitFor(() => expect(naDolacz).toHaveBeenCalled());
    const dane = naDolacz.mock.calls[0]![0];
    expect(dane.selektor).toBe("main > section.hero");
    expect(dane.html).toContain("<h1>Tytuł</h1>");
    expect(dane.zrzut).toBeInstanceOf(Blob);
    expect(z.zrzut).toHaveBeenCalledWith("main > section.hero");
  });

  it("brak wycinka zrzutu nie blokuje dołączenia elementu", async () => {
    const z = atrapa();
    z.zrzut = vi.fn(async () => {
      throw new Error("brak");
    });
    const naDolacz = vi.fn();
    render(<NarzedziaInspekcji zrodlo={z} naDolaczDoRozmowy={naDolacz} />);
    z.emituj({ rodzaj: "wskazano", wezel: WEZEL });
    fireEvent.click(screen.getByRole("button", { name: "Popraw ten element z Nexusem" }));
    await waitFor(() => expect(naDolacz).toHaveBeenCalled());
    expect(naDolacz.mock.calls[0]![0].zrzut).toBeUndefined();
  });

  it("bez zrzutów (rozmowa przyjmuje sam tekst) nie robi wycinka i chowa „Zrzut ekranu do rozmowy”", async () => {
    const z = atrapa();
    const naDolacz = vi.fn();
    render(<NarzedziaInspekcji zrodlo={z} naDolaczDoRozmowy={naDolacz} zrzuty={false} />);
    expect(screen.queryByRole("button", { name: "Zrzut ekranu do rozmowy" })).toBeNull();
    z.emituj({ rodzaj: "wskazano", wezel: WEZEL });
    fireEvent.click(screen.getByRole("button", { name: "Popraw ten element z Nexusem" }));
    await waitFor(() => expect(naDolacz).toHaveBeenCalled());
    expect(naDolacz.mock.calls[0]![0].zrzut).toBeUndefined();
    expect(z.zrzut).not.toHaveBeenCalled();
  });

  it("„Zrzut ekranu do rozmowy” dołącza zrzut całego podglądu", async () => {
    const z = atrapa();
    const naDolacz = vi.fn();
    render(<NarzedziaInspekcji zrodlo={z} naDolaczDoRozmowy={naDolacz} />);
    fireEvent.click(screen.getByRole("button", { name: "Zrzut ekranu do rozmowy" }));
    await waitFor(() => expect(naDolacz).toHaveBeenCalled());
    expect(naDolacz.mock.calls[0]![0].zrzut).toBeInstanceOf(Blob);
    expect(naDolacz.mock.calls[0]![0].selektor).toBeUndefined();
  });

  it("dostępność: lista naruszeń z odnośnikiem do elementu", async () => {
    const z = atrapa();
    render(<NarzedziaInspekcji zrodlo={z} />);
    fireEvent.click(screen.getByRole("tab", { name: /Dostępność/ }));
    fireEvent.click(screen.getByRole("button", { name: "Sprawdź dostępność" }));
    await screen.findByText(/Obrazy muszą mieć tekst alternatywny/);
    fireEvent.click(screen.getByRole("button", { name: "img.logo" }));
    await waitFor(() => expect(z.pobierzWezel).toHaveBeenCalledWith("img.logo"));
    await screen.findByTestId("selektor-elementu");
  });

  it("nawigacja ramki czyści konsolę", () => {
    const z = atrapa();
    render(<NarzedziaInspekcji zrodlo={z} />);
    z.emituj({ rodzaj: "konsola", wpis: { poziom: "warn", tekst: "stare", czas: 1 } });
    z.emituj({ rodzaj: "nawigacja", adres: "http://x/" });
    fireEvent.click(screen.getByRole("tab", { name: /Konsola/ }));
    expect(screen.queryByText("stare")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
