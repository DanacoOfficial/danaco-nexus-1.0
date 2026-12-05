// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/modules-empty-state.test.tsx
// Responsibility:   Implements modules-empty-state.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Puste stany modułów: ekran bez danych ma mówić, co moduł potrafi, a nie tylko
// pokazywać ramkę na plik. Testy pilnują tego, czego nie widać w typach.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listaStron = vi.fn();
const katalogKitu = vi.fn();

vi.mock("../modules/pages/api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../modules/pages/api")>();
  return {
    ...rzeczywisty,
    sitesApi: { ...rzeczywisty.sitesApi, list: listaStron, kit: katalogKitu },
  };
});

afterEach(cleanup);

beforeEach(() => {
  listaStron.mockResolvedValue([]);
  katalogKitu.mockResolvedValue({
    dostepny: true,
    motywy: ["premium-dark"],
    presety: [
      { preset: "law-firm", nazwa: "Kancelaria prawna", opis: "" },
      { preset: "restaurant", nazwa: "Restauracja i gastronomia", opis: "" },
    ],
    szablony: [{ id: "astro-blog", nazwa: "Astro Blog", charakter: ["blog"], podstrony: 8, licencja: "MIT" }],
  });
});

describe("moduł Strony bez żadnej strony", () => {
  it("proponuje gotowe układy branżowe, a nie tylko puste pole opisu", async () => {
    const { SiteList } = await import("../modules/pages/site-list");
    render(<SiteList onOpen={() => undefined} />);
    expect(await screen.findByText("Kancelaria prawna")).toBeTruthy();
    expect(screen.getByText("Restauracja i gastronomia")).toBeTruthy();
    // Identyfikator techniczny („law-firm”) idzie do agenta w ukrytym nagłówku – klient go nie widzi.
    expect(screen.queryByText("law-firm")).toBeNull();
  });

  it("obok presetów pokazuje gotowe witryny z kolekcji, z licencją przy każdej", async () => {
    const { SiteList } = await import("../modules/pages/site-list");
    render(<SiteList onOpen={() => undefined} />);
    expect(await screen.findByText("Astro Blog")).toBeTruthy();
    expect(screen.getByText("Blog · 8 podstron · MIT")).toBeTruthy();
  });

  it("nie pokazuje sekcji układów, gdy zestawu nie ma na serwerze", async () => {
    katalogKitu.mockResolvedValue({ dostepny: false, presety: [], motywy: [], szablony: [] });
    const { SiteList } = await import("../modules/pages/site-list");
    render(<SiteList onOpen={() => undefined} />);
    await waitFor(() => expect(listaStron).toHaveBeenCalled());
    expect(screen.queryByText("Albo zacznij od gotowego układu")).toBeNull();
    expect(screen.queryByText("Gotowe witryny z kolekcji")).toBeNull();
  });
});

describe("polecenia z presetów i szablonów stron", () => {
  it("polecenie z presetu nie wymienia narzędzi agenta, a identyfikator jest w ukrytym nagłówku", async () => {
    const { polecenieZPresetu } = await import("../modules/pages/site-list");
    const { sitePrefix, stripSitePrefix } = await import("../modules/_creative/logic");
    const polecenie = polecenieZPresetu("kancelaria-nowak", {
      preset: "law-firm",
      nazwa: "Kancelaria prawna",
      opis: "",
      sciezka: "/opt/test-kit/presets/law-firm",
    });

    expect(polecenie).not.toMatch(/site_|run_program|kit_catalog/);
    const widoczne = stripSitePrefix(sitePrefix("kancelaria-nowak") + polecenie);
    expect(widoczne).toContain("Kancelaria prawna");
    expect(widoczne).not.toContain("law-firm");
    expect(widoczne).not.toContain("/opt/test-");
    expect(polecenie).toContain("[Wzorzec: law-firm | /opt/test-kit/presets/law-firm]");
  });

  it("polecenie z szablonu też chowa identyfikator i katalog przed klientem", async () => {
    const { polecenieZSzablonu } = await import("../modules/pages/site-list");
    const { sitePrefix, stripSitePrefix } = await import("../modules/_creative/logic");
    const polecenie = polecenieZSzablonu("blog-ani", {
      id: "astro-blog",
      nazwa: "Astro Blog",
      charakter: ["blog"],
      podstrony: 8,
      licencja: "MIT",
      sciezka: "/opt/test-kolekcja/szablony/astro-blog",
    });

    const widoczne = stripSitePrefix(sitePrefix("blog-ani") + polecenie);
    expect(widoczne).toContain("Astro Blog");
    expect(widoczne).not.toMatch(/astro-blog|\/srv\//);
  });

  it("podpis szablonu ma rodzaj po polsku", async () => {
    const { opisSzablonu } = await import("../modules/pages/site-list");
    expect(opisSzablonu({ id: "x", nazwa: "X", charakter: ["motyw", "portfolio"], podstrony: 0, licencja: "", sciezka: "" })).toBe(
      "Portfolio · licencja w opisie",
    );
  });
});

describe("moduł Studio bez wgranego nagrania", () => {
  it("wypisuje, co zrobi z nagraniem", async () => {
    const { module: studio } = await import("../modules/studio");
    render(<studio.Page openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);
    expect(screen.getByText("Co Studio zrobi z nagraniem")).toBeTruthy();
    expect(screen.getByText("Transkrypcja")).toBeTruthy();
    expect(screen.getByText("Napisy")).toBeTruthy();
    expect(screen.getByText("Kompresja wideo")).toBeTruthy();
  });
});


describe("moduł Obrazy bez wgranego zdjęcia", () => {
  it("mówi, co zrobi ze zdjęciem, zamiast pokazywać samą ramkę na plik", async () => {
    const { module: obrazy } = await import("../modules/images");
    render(<obrazy.Page openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);
    expect(screen.getByText("Zdjęcie produktu bez tła")).toBeTruthy();
    expect(screen.getByText("Małe zdjęcie do druku")).toBeTruthy();
  });
});

describe("znaczniki strony dla wyszukiwarek", () => {
  it("ekran publiczny dostaje indeksowanie, a ekran za logowaniem — noindex", async () => {
    // Regresja: moduł `seo` istniał, ale nikt go nie wołał, więc wyszukiwarka widziała
    // znaczniki z `index.html` niezależnie od tego, co jest na ekranie.
    const { applyIndexing } = await import("../seo");
    const roboty = () => document.querySelector('meta[name="robots"]')?.getAttribute("content");

    applyIndexing("landing");
    expect(roboty()).toContain("index, follow");
    expect(document.title.length).toBeGreaterThan(0);

    applyIndexing("app");
    expect(roboty()).toContain("noindex");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
