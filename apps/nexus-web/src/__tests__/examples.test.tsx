// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/examples.test.tsx
// Responsibility:   Implements examples.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 6.4: wynik „przed i po” w „Jak to działa”, trzy pliki do pobrania w „Zaufaniu”, blok
// „Kto tworzy Nexusa” i teksty reklamowe „Czym to się różni”.

import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { SekcjaKroki, SekcjaRoznice, SekcjaZaufanie } from "../landing/sections";
import { PRZED_I_PO, PRZYKLADY_DO_POBRANIA, ROZNICE, WSTEPY_SEKCJI } from "../landing/content";

afterEach(cleanup);

// Lista plików w public/examples (rozmiar pilnuje backend/tests/test_materials_examples.py).
const PLIKI = new Set(Object.keys(import.meta.glob("../../public/examples/*")).map((sciezka) => sciezka.split("/").pop()));

describe("„Jak to działa” – przed i po", () => {
  it("pokazuje dwa obrazy z loading=lazy, wymiarami i opisem", () => {
    const { container } = render(<SekcjaKroki />);
    const obrazy = [...container.querySelectorAll<HTMLImageElement>("#jak-dziala figure img")];
    expect(obrazy).toHaveLength(2);
    for (const img of obrazy) {
      expect(img.getAttribute("loading")).toBe("lazy");
      expect(img.getAttribute("decoding")).toBe("async");
      expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
      expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
      expect(img.getAttribute("alt")?.length ?? 0).toBeGreaterThan(20);
      expect(img.getAttribute("src")).toMatch(/^\/examples\/.+\.webp$/);
    }
    expect(container.textContent).toContain("Przed");
    expect(container.textContent).toContain("Po");
  });

  it("obrazy leżą przed listą kroków (w pierwszych ekranach sekcji)", () => {
    const { container } = render(<SekcjaKroki />);
    const obraz = container.querySelector("figure");
    const lista = container.querySelector("ol");
    expect(obraz && lista && obraz.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("podpis mówi, że to przykład poglądowy, a odnośnik pobiera kartkę PDF", () => {
    const { container } = render(<SekcjaKroki />);
    expect(container.querySelector("figcaption")?.textContent).toMatch(/poglądowy/);
    const a = container.querySelector<HTMLAnchorElement>("figcaption a[download]");
    expect(a?.getAttribute("href")).toBe(PRZED_I_PO.plik.adres);
  });

  it("renderuje się na serwerze bez okna i bez ostrzeżeń", () => {
    const html = renderToString(<SekcjaKroki />);
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("/examples/photo-after.webp");
  });
});

describe("„Zaufanie” – pliki do pobrania", () => {
  it("ma trzy odnośniki z atrybutem download do plików z /examples/", () => {
    const { container } = render(<SekcjaZaufanie />);
    const odnosniki = [...container.querySelectorAll<HTMLAnchorElement>("a[download]")];
    expect(odnosniki.map((a) => a.getAttribute("href"))).toEqual(PRZYKLADY_DO_POBRANIA.map((p) => p.adres));
    expect(odnosniki).toHaveLength(3);
    expect(PRZYKLADY_DO_POBRANIA.map((p) => p.format)).toEqual(["PDF", "XLSX", "DOCX"]);
  });

  it("każdy plik do pobrania istnieje w public/examples", () => {
    for (const { adres } of PRZYKLADY_DO_POBRANIA) expect(PLIKI.has(adres.split("/").pop()), adres).toBe(true);
    for (const obraz of [PRZED_I_PO.przed, PRZED_I_PO.po]) expect(PLIKI.has(obraz.src.split("/").pop()), obraz.src).toBe(true);
  });

  it("nie zawiera opinii ani cytatów klientów", () => {
    const { container } = render(<SekcjaZaufanie />);
    expect(container.querySelector("blockquote")).toBeNull();
    expect(container.textContent).not.toMatch(/opini[ai] klient|polecam|„.*” – /i);
    expect(container.textContent).toContain("danych fikcyjnych");
  });

  it("sekcja nie ma bloku o autorze ani odsyłacza do strony autora (uwaga właściciela 3)", () => {
    const { container } = render(<SekcjaZaufanie />);
    expect(container.querySelector(".kto-tworzy")).toBeNull();
    expect(container.textContent).not.toContain("Kto tworzy Nexusa");
    expect(container.textContent).not.toContain("Dariusz");
    expect(container.querySelector('a[href="/portal/s/autor"]')).toBeNull();
  });

  it("renderuje się na serwerze bez okna", () => {
    expect(renderToString(<SekcjaZaufanie />)).toContain("Zobacz efekty, zanim zaczniesz");
  });
});

describe("„Czym to się różni” – tekst reklamowy", () => {
  it("zostają cztery karty pod wstępem „Więcej niż sztuczna inteligencja”, akapit mówi o wykonaniu pracy", () => {
    expect(ROZNICE).toHaveLength(4);
    const { container } = render(<SekcjaRoznice />);
    expect(container.querySelector("h2")?.textContent).toBe(WSTEPY_SEKCJI.dzialanie.tytul);
    expect(container.textContent).toContain(WSTEPY_SEKCJI.dzialanie.akapit);
    expect(container.textContent).toMatch(/Chodzi o wykonanie pracy/);
    expect(container.querySelectorAll("li h3")).toHaveLength(4);
    expect(container.textContent).not.toMatch(/\bsam[aeiy]?\b|—|claude|anthropic|gpt|openai/i);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
