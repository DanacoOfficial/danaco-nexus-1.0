// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/first-screen.test.tsx
// Responsibility:   Implements first-screen.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pierwszy ekran strony produktu i portalu: nazwa kategorii, oba profile odbiorców
// oraz hasła i odznaki pierwszego ekranu strony produktu.

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrzyciskInstalacji } from "../landing/install-section";
import { WezwanieKoncowe } from "../landing/sections";
import { HERO_ODZNAKI, HERO_WARIANTY, KARTY } from "../landing/content";
import { Glowna } from "../portal/pages/home";
import { OFERTA } from "../portal/content";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const slowa = (tekst: string) => tekst.trim().split(/\s+/).filter((slowo) => slowo !== "–").length;

describe("warianty pierwszego ekranu strony produktu", () => {
  it("są trzy, każdy z hasłem i podhasłem, bez akapitu", () => {
    expect(HERO_WARIANTY).toHaveLength(3);
    for (const wariant of HERO_WARIANTY) {
      expect(Object.keys(wariant)).toEqual(["haslo", "podhaslo"]);
      expect(slowa(wariant.haslo)).toBeGreaterThan(0);
      expect(slowa(wariant.podhaslo)).toBeGreaterThan(0);
    }
  });

  it("nie używają form „sam”, pauzy ani nazw silnika", () => {
    for (const tekst of HERO_WARIANTY.flatMap((wariant) => [wariant.haslo, wariant.podhaslo])) {
      expect(tekst).not.toMatch(/\bsam[aeiy]?\b/i);
      expect(tekst).not.toContain("—");
      expect(tekst).not.toMatch(/claude|anthropic|gpt|openai/i);
    }
  });
});

describe("odznaki pierwszego ekranu", () => {
  it("bez odznaki „Bez rejestracji” — pozostałe odznaki zostają tekstem", () => {
    expect(HERO_ODZNAKI.map((odznaka) => odznaka.etykieta)).toEqual([
      "Bez instalacji",
      "Działa w przeglądarce",
      "Windows · Android · iPhone",
    ]);
    expect(HERO_ODZNAKI.filter((odznaka) => odznaka.adres)).toEqual([]);
  });
});

describe("przykłady w kolejności odbiorców", () => {
  it("na stronie produktu przykłady dla domu i jednoosobowej firmy stoją przed przykładami dla biura", () => {
    const naglowki = KARTY.map((karta) => karta.naglowek);
    const dom = naglowki.indexOf("Bajka na dobranoc czytana na głos");
    const biuro = naglowki.indexOf("Skrzynka pod kontrolą");
    expect(dom).toBe(0);
    expect(biuro).toBeGreaterThan(dom);
    expect(naglowki.indexOf("Grafika gotowa do druku")).toBeLessThan(biuro);
    // Zastosowania wymagające dodatkowego programu stoją na końcu.
    expect(naglowki[naglowki.length - 1]).toBe("Twój komputer w zasięgu rozmowy");
  });

  it("w ofercie portalu pozycja dla małego biura nie otwiera listy", () => {
    expect(OFERTA[0].dla).not.toMatch(/biuro/i);
    const pierwszeBiuro = OFERTA.findIndex((pozycja) => /biuro/i.test(pozycja.dla));
    expect(pierwszeBiuro).toBeGreaterThan(3);
  });
});

describe("pierwszy ekran portalu", () => {
  it("hasło jest uniwersalne, a zdanie pod nim nazywa kategorię i odbiorców (plan spójności, R2)", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 })));
    render(<Glowna />);
    const naglowek = screen.getByRole("heading", { level: 1 }).closest("header");
    const tekst = naglowek?.textContent ?? "";
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Jedna aplikacja. Nieskończone możliwości");
    expect(tekst).toMatch(/asystent AI/);
    expect(tekst).toMatch(/domu/);
    expect(tekst).toMatch(/firmy/);
    expect(tekst).toMatch(/rodziny/);
  });
});

describe("Wezwanie końcowe na końcu strony produktu", () => {
  it("ma przyciski „Pobierz Nexus” i „Zaloguj się”", () => {
    render(<WezwanieKoncowe instaluj={<PrzyciskInstalacji />} />);
    expect(screen.getByRole("link", { name: "Pobierz Nexus" })).toBeTruthy();
    expect(document.body.textContent).toMatch(/Zaloguj się/);
  });

  it("nagłówek nie kończy się kropką", () => {
    render(<WezwanieKoncowe instaluj={null} />);
    const naglowek = screen.getByRole("heading", { level: 2 }).textContent ?? "";
    expect(naglowek).not.toMatch(/[.!?]$/);
  });
});

describe("nagłówek portalu", () => {
  it("pasek portalu to pasek witryny: logowanie kontem Home i „Pobierz Nexus” jak na stronie produktu", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/account/me")
        ? { detail: "Wymagane logowanie." }
        : adres.includes("/state")
          ? { admin: false }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), {
        status: adres.includes("/account/me") ? 401 : 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const { Portal } = await import("../portal/portal");
    render(<Portal />);
    const naglowek = document.querySelector("body header") as HTMLElement;
    expect(naglowek.hasAttribute("data-pasek-witryny")).toBe(true);
    const aplikacja = within(naglowek).getByRole("link", { name: "Zaloguj się" });
    const pobierz = within(naglowek).getByRole("link", { name: "Pobierz Nexus" });
    expect(within(naglowek).queryByRole("link", { name: /Wypróbuj/ })).toBeNull();
    expect(aplikacja.getAttribute("href")).toBe("/api/auth/home/login?next=%2Fczat");
    expect(pobierz.getAttribute("href")).toBe("/#instalacja");
    // Kolejność w pasku jak na stronie produktu: logowanie, instalacja.
    expect(aplikacja.compareDocumentPosition(pobierz) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
