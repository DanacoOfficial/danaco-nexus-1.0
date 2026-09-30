import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import indeksHtml from "../../index.html?raw";
import { STRONY_SEO } from "../dane/strony-seo";
import { artykul, dolaczOferteAplikacji, oferta, ofertaAplikacji, seoStrony, usePozycjonowanie, witryna } from "./seo";
import { COOKIES, POLITYKA_PRYWATNOSCI, REGULAMIN } from "./tresc-prawna";
import { PREFIKS } from "./trasy";

/** Strony stałe portalu i strony produktu; tyle wpisów ma serwer (`znaczniki.STALE`). */
const STALE = [
  "/",
  "/start",
  "/wyprobuj",
  "/portal",
  "/portal/oferta",
  "/portal/funkcje",
  "/portal/zastosowania",
  "/portal/narzedzia",
  "/portal/cennik",
  "/portal/dokumentacja",
  "/portal/blog",
  "/portal/wiedza",
  "/portal/kontakt",
  "/portal/prywatnosc",
  "/portal/regulamin",
  "/portal/cookies",
];

function Strona({ adres }: { adres: string }) {
  usePozycjonowanie({ ...seoStrony(adres), sciezka: adres });
  return null;
}

/** Treść wszystkich bloków JSON-LD dokumentu (bez komentarzy HTML). */
const bloki = (dokument: string): string =>
  [...dokument.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");

const meta = (wybor: string): string =>
  document.head.querySelector<HTMLMetaElement>(wybor)?.getAttribute("content") ?? "";

beforeEach(() => {
  document.head.innerHTML = "";
});

describe("wspólne źródło tytułów i opisów (dane/strony-seo.json)", () => {
  it("ma wpis dla strony produktu i wszystkich stron stałych", () => {
    expect(Object.keys(STRONY_SEO).sort()).toEqual([...STALE].sort());
    for (const adres of STALE) {
      expect(STRONY_SEO[adres].tytul.length, adres).toBeGreaterThan(10);
      expect(STRONY_SEO[adres].opis.length, adres).toBeGreaterThan(40);
    }
  });

  it("tytuł i opis w przeglądarce są równe wpisowi, więc równe temu, co podaje serwer", () => {
    for (const adres of STALE.filter((wpis) => wpis.startsWith(PREFIKS))) {
      document.head.innerHTML = "";
      const { unmount } = render(<Strona adres={adres} />);
      expect(document.title, adres).toBe(STRONY_SEO[adres].tytul);
      expect(meta('meta[name="description"]'), adres).toBe(STRONY_SEO[adres].opis);
      expect(meta('meta[property="og:title"]'), adres).toBe(STRONY_SEO[adres].tytul);
      unmount();
    }
  });

  it("dokumenty prawne mają w komponentach tytuł i opis zgodne z wpisami", () => {
    const dokumenty = { "/portal/prywatnosc": POLITYKA_PRYWATNOSCI, "/portal/regulamin": REGULAMIN, "/portal/cookies": COOKIES };
    for (const [adres, dokument] of Object.entries(dokumenty)) {
      expect(`${dokument.tytul} — Danaco Nexus`, adres).toBe(STRONY_SEO[adres].tytul);
      expect(dokument.opis, adres).toBe(STRONY_SEO[adres].opis);
    }
  });

  it("statyczny index.html ma tytuł i opis wpisu „/” — surowy HTML strony produktu zgadza się z wykonanym", () => {
    const tytul = /<title>(.*?)<\/title>/s.exec(indeksHtml)?.[1];
    const opis = /<meta\s+name="description"\s+content="([^"]*)"/s.exec(indeksHtml)?.[1];
    expect(tytul).toBe(STRONY_SEO["/"].tytul);
    expect(opis).toBe(STRONY_SEO["/"].opis);
  });

  it("brak wpisu jest błędem programisty, a zapas obsługuje adres spoza pliku", () => {
    expect(() => seoStrony("/portal/nie-ma")).toThrow();
    expect(seoStrony("/portal/nie-ma", { tytul: "T", opis: "O" })).toEqual({ tytul: "T", opis: "O" });
  });
});

describe("dane strukturalne: jedna organizacja i oferta z cennika", () => {
  const kwoty = { waluta: "pln", plany: [
    { kod: "start", nazwa: "Start", opis: "Na próbę", cena_miesiac_gr: 0, do_kupienia: { miesiac: false } },
    { kod: "osobisty", nazwa: "Osobisty", opis: "Dla ciebie", cena_miesiac_gr: 8900, do_kupienia: { miesiac: true } },
    { kod: "pro", nazwa: "Pro", opis: "Do pracy", cena_miesiac_gr: 24900, do_kupienia: { miesiac: true } },
  ] };

  it("index.html definiuje jedną Organization z @id, a witrynę i aplikację wiąże z nią przez @id", () => {
    const blok = bloki(indeksHtml);
    const graf = (JSON.parse(blok) as { "@graph": Record<string, unknown>[] })["@graph"];
    const organizacje = graf.filter((wezel) => wezel["@type"] === "Organization");
    expect(organizacje).toHaveLength(1);
    expect(organizacje[0]["@id"]).toBe("https://danaco-nexus.pl/#organizacja");
    for (const wezel of graf.filter((w) => w["@type"] !== "Organization")) {
      expect(wezel.publisher).toEqual({ "@id": "https://danaco-nexus.pl/#organizacja" });
    }
    // Kwoty nie stoją w statycznym dokumencie — rozjeżdżałyby się z cennikiem serwera.
    expect(blok).not.toContain('"offers"');
    expect(blok).not.toContain('"price"');
  });

  it("żadne dane strukturalne nie zawierają aggregateRating (brak prawdziwych opinii)", () => {
    const wszystko = JSON.stringify([
      witryna(),
      artykul({ tytul: "T", opis: "O", sciezka: "/portal/blog/t", autor: "Anna", opublikowano: null, zmieniono: "2026-09-01" }),
      ofertaAplikacji(kwoty),
      oferta({ opis: "O", waluta: "PLN", sciezka: "/portal/cennik", plany: [] }),
    ]);
    expect(wszystko).not.toContain("aggregateRating");
    expect(bloki(indeksHtml)).not.toContain("aggregateRating");
  });

  it("artykuł: wydawca przez @id, autor z adresem strony autora, bez podpisu pisze organizacja", () => {
    const wpis = artykul({ tytul: "T", opis: "O", sciezka: "/portal/blog/t", autor: "Anna Nowak", opublikowano: "2026-09-01", zmieniono: "2026-09-02" });
    expect(wpis.publisher).toEqual({ "@id": "http://localhost:3000/#organizacja" });
    expect(wpis.author).toEqual({ "@type": "Person", name: "Anna Nowak", url: "http://localhost:3000/portal/s/autor" });
    const bezAutora = artykul({ tytul: "T", opis: "O", sciezka: "/portal/blog/t", autor: "", opublikowano: null, zmieniono: "2026-09-02" });
    expect(bezAutora.author).toEqual({ "@id": "http://localhost:3000/#organizacja" });
    expect(JSON.stringify(wpis)).not.toContain('"Organization"');
  });

  it("oferta aplikacji z cennika: widełki cen i oferty tylko płatnych planów", () => {
    const dane = ofertaAplikacji(kwoty) as { lowPrice: string; highPrice: string; priceCurrency: string; offers: { sku: string }[] };
    expect(dane.priceCurrency).toBe("PLN");
    expect(dane.lowPrice).toBe("89.00");
    expect(dane.highPrice).toBe("249.00");
    expect(dane.offers.map((pozycja) => pozycja.sku)).toEqual(["osobisty", "pro"]);
  });

  it("oferta trafia do węzła WebApplication z index.html, bez drugiego węzła o tym samym @id", () => {
    document.head.innerHTML = `<script type="application/ld+json">${bloki(indeksHtml)}</script>`;
    expect(dolaczOferteAplikacji(kwoty)).toBe(true);
    const skrypty = document.head.querySelectorAll('script[type="application/ld+json"]');
    expect(skrypty).toHaveLength(1);
    const graf = (JSON.parse(skrypty[0].textContent ?? "{}") as { "@graph": Record<string, unknown>[] })["@graph"];
    const aplikacje = graf.filter((wezel) => wezel["@type"] === "WebApplication");
    expect(aplikacje).toHaveLength(1);
    expect(aplikacje[0]["@id"]).toBe("https://danaco-nexus.pl/#aplikacja");
    expect((aplikacje[0].offers as { lowPrice: string }).lowPrice).toBe("89.00");
    expect(graf.filter((wezel) => wezel["@type"] === "Organization")).toHaveLength(1);
  });

  it("bez węzła aplikacji albo bez płatnych planów dokument zostaje bez zmian", () => {
    document.head.innerHTML = "";
    expect(dolaczOferteAplikacji(kwoty)).toBe(false);
    document.head.innerHTML = `<script type="application/ld+json">${bloki(indeksHtml)}</script>`;
    const przed = document.head.innerHTML;
    expect(dolaczOferteAplikacji({ waluta: "pln", plany: [kwoty.plany[0]] })).toBe(false);
    expect(document.head.innerHTML).toBe(przed);
  });
  it("cennik bez płatnych planów nie daje oferty aplikacji", () => {
    expect(ofertaAplikacji({ waluta: "pln", plany: [kwoty.plany[0]] })).toBeNull();
  });
});
