// Pierwszy ekran strony produktu i portalu: nazwa kategorii, oba profile odbiorców (decyzja 2.9)
// oraz nagłówek drugiego poziomu i akapit pod hasłem w limicie słów (karty 6.1 i 6.6).

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Brama } from "../landing/sekcje";
import { HERO_AKAPIT, HERO_H2, KARTY } from "../landing/tresc";
import { Glowna } from "../portal/strony/Glowna";
import { OFERTA } from "../portal/tresc";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const slowa = (tekst: string) => tekst.trim().split(/\s+/).filter((slowo) => slowo !== "–").length;

describe("akapit pod hasłem na stronie produktu", () => {
  it("ma najwyżej 25 słów", () => {
    expect(slowa(HERO_AKAPIT)).toBeLessThanOrEqual(25);
  });

  it("nazywa kategorię produktu", () => {
    expect(HERO_AKAPIT).toMatch(/agent AI/);
  });

  it("mówi do obu profili: dom i jednoosobowa firma oraz małe biuro", () => {
    expect(HERO_AKAPIT).toMatch(/domu/);
    expect(HERO_AKAPIT).toMatch(/jednoosobowej firmy/);
    expect(HERO_AKAPIT).toMatch(/małego biura/);
  });

  it("nie powtarza obietnicy z nagłówka drugiego poziomu", () => {
    expect(HERO_AKAPIT).not.toMatch(/jedn\S+ zdani/i);
    expect(HERO_AKAPIT).not.toMatch(/gotow/i);
  });

  it("nie używa form „sam”, pauzy ani nazw silnika", () => {
    expect(HERO_AKAPIT).not.toMatch(/\bsam[aeiy]?\b/i);
    expect(HERO_AKAPIT).not.toContain("—");
    expect(HERO_AKAPIT).not.toMatch(/claude|anthropic|gpt|openai/i);
  });
});

describe("nagłówek drugiego poziomu pod hasłem na stronie produktu", () => {
  it("niesie obietnicę: jedno zdanie, powrót do swoich spraw, gotowy wynik", () => {
    expect(HERO_H2).toMatch(/jednym zdaniem/);
    expect(HERO_H2).toMatch(/wracasz do swoich spraw/);
    expect(HERO_H2).toMatch(/pismo, arkusz czy plakat/);
  });

  it("nie kończy się kropką i nie używa form „sam”, pauzy „—” ani nazw silnika", () => {
    expect(HERO_H2).not.toMatch(/[.!?]$/);
    expect(HERO_H2).not.toMatch(/\bsam[aeiy]?\b/i);
    expect(HERO_H2).not.toContain("—");
    expect(HERO_H2).not.toMatch(/claude|anthropic|gpt|openai/i);
  });

  it("zwraca się do odbiorcy wielką literą", () => {
    expect(HERO_H2).toMatch(/\bCiebie\b/);
    expect(HERO_H2).not.toMatch(/\bciebie\b/);
  });
});

describe("przykłady w kolejności odbiorców", () => {
  it("na stronie produktu przykłady dla domu i jednoosobowej firmy stoją przed przykładami dla biura", () => {
    const naglowki = KARTY.map((karta) => karta.naglowek);
    const dom = naglowki.indexOf("Bajka na dobranoc, czytana na głos");
    const biuro = naglowki.indexOf("Skrzynka odpisana. Termin w kalendarzu");
    expect(dom).toBe(0);
    expect(biuro).toBeGreaterThan(dom);
    expect(naglowki.indexOf("Logo, ulotka i plakat do druku")).toBeLessThan(biuro);
    // Zastosowania wymagające dodatkowego programu stoją na końcu.
    expect(naglowki[naglowki.length - 1]).toBe("Sięga do Twojego komputera");
  });

  it("w ofercie portalu pozycja dla małego biura nie otwiera listy", () => {
    expect(OFERTA[0].dla).not.toMatch(/biuro/i);
    const pierwszeBiuro = OFERTA.findIndex((pozycja) => /biuro/i.test(pozycja.dla));
    expect(pierwszeBiuro).toBeGreaterThan(3);
  });
});

describe("pierwszy ekran portalu", () => {
  it("pod nagłówkiem nazywa kategorię i oba profile odbiorców", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 })));
    render(<Glowna />);
    const naglowek = screen.getByRole("heading", { level: 1 }).closest("header");
    const tekst = naglowek?.textContent ?? "";
    expect(tekst).toMatch(/agent AI/);
    expect(tekst).toMatch(/domu/);
    expect(tekst).toMatch(/jednoosobowej firmy/);
    expect(tekst).toMatch(/małego biura/);
  });
});

describe("Brama na końcu strony produktu", () => {
  it("zostawia przyciski bez zmian: „Pobieram” i „Zaloguj się”", () => {
    render(<Brama instaluj={<a href="#instalacja">Pobieram</a>} />);
    expect(screen.getByRole("link", { name: "Pobieram" })).toBeTruthy();
    expect(document.body.textContent).toMatch(/Zaloguj się/);
  });

  it("nagłówek nie kończy się kropką (decyzja 2.11)", () => {
    render(<Brama instaluj={null} />);
    const naglowek = screen.getByRole("heading", { level: 2 }).textContent ?? "";
    expect(naglowek).not.toMatch(/[.!?]$/);
  });
});

describe("nagłówek portalu (karta 6.8)", () => {
  it("główny przycisk to „Wypróbuj”, a „Aplikacja” jest drugim przyciskiem", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/konto/ja")
        ? { detail: "Wymagane logowanie." }
        : adres.includes("/stan")
          ? { registration_open: true, admin: false }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), {
        status: adres.includes("/konto/ja") ? 401 : 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const { Portal } = await import("../portal/Portal");
    render(<Portal />);
    const naglowek = document.querySelector("body header") as HTMLElement;
    const wyprobuj = within(naglowek).getByRole("link", { name: "Wypróbuj" });
    const aplikacja = within(naglowek).getByRole("link", { name: "Aplikacja" });
    expect(wyprobuj.getAttribute("href")).toBe("/wyprobuj");
    expect(aplikacja.getAttribute("href")).toBe("/zaloguj");
    expect(wyprobuj.className).toContain("bg-accent-fill");
    expect(aplikacja.className).not.toContain("bg-accent-fill");
    // Kolejność w pasku: główny przycisk przed drugim.
    expect(wyprobuj.compareDocumentPosition(aplikacja) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
