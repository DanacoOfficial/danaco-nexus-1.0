// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/prerender-lib.test.ts
// Responsibility:   Implements prerender-lib.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Składanie dokumentu prerenderu: ścieżki plików, adresy z mapy witryny, znaczniki nagłówka.

import { describe, expect, it } from "vitest";
import {
  arkuszeKawalka,
  dolaczArkusze,
  sciezkaPliku,
  sciezkiZMapy,
  wydzielPreloady,
  zastosujGlowe,
  zlozDokument,
  type Znaczniki,
  type WpisWykazu,
} from "../../scripts/prerender-lib";

const POWLOKA = `<!doctype html>
<html lang="pl" dir="ltr" class="dark">
  <head>
    <title>Danaco Nexus – osobisty asystent AI w chmurze</title>
    <meta
      name="description"
      content="Opis powłoki."
    />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta property="og:title" content="Tytuł powłoki" />
    <script type="application/ld+json">{"@type":"Organization"}</script>
  </head>
  <body>
    <noscript><h1>Danaco Nexus potrzebuje JavaScriptu</h1></noscript>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>`;

const GLOWA: Znaczniki = {
  tytul: "Cennik – Danaco Nexus",
  meta: [
    ["name", "description", "Plany „Osobisty”, Pro i Grupa \"Nexus\" & różnice."],
    ["name", "robots", "index, follow, max-image-preview:large"],
    ["property", "og:title", "Cennik – Danaco Nexus"],
    ["property", "og:url", "https://danaco-nexus.pl/portal/cennik"],
  ],
  kanoniczny: "https://danaco-nexus.pl/portal/cennik",
  daneStrukturalne: '{"@type":"BreadcrumbList","name":"</script>"}',
};

describe("sciezkaPliku", () => {
  it("zapisuje stronę produktu jako korzeń, a resztę pod katalogiem ścieżki", () => {
    expect(sciezkaPliku("/")).toBe("index.html");
    expect(sciezkaPliku("/portal")).toBe("portal/index.html");
    expect(sciezkaPliku("/portal/blog/plany-nexusa")).toBe("portal/blog/plany-nexusa/index.html");
    expect(sciezkaPliku("/portal/cennik/?q=1#a")).toBe("portal/cennik/index.html");
  });
});

describe("sciezkiZMapy", () => {
  it("bierze ścieżki z mapy witryny bez hosta i bez powtórzeń", () => {
    const xml = `<urlset>
      <url><loc>https://danaco-nexus.pl/</loc></url>
      <url><loc>https://danaco-nexus.pl/portal</loc></url>
      <url><loc> https://danaco-nexus.pl/portal/blog/x/ </loc></url>
      <url><loc>https://danaco-nexus.pl/portal</loc></url>
      <url><loc>nie-adres</loc></url>
    </urlset>`;
    expect(sciezkiZMapy(xml)).toEqual(["/", "/portal", "/portal/blog/x"]);
  });
});

describe("zastosujGlowe", () => {
  it("podmienia istniejące znaczniki w miejscu, a brakujące dopisuje ze znacznikiem portalu", () => {
    const wynik = zastosujGlowe(POWLOKA, GLOWA);
    expect(wynik).toContain("<title>Cennik – Danaco Nexus</title>");
    // Opis rozpisany w wielu wierszach też zostaje podmieniony, bez drugiego znacznika.
    expect(wynik.match(/name="description"/g)).toHaveLength(1);
    expect(wynik).toContain(
      'content="Plany „Osobisty”, Pro i Grupa &quot;Nexus&quot; &amp; różnice."',
    );
    expect(wynik.match(/property="og:title"/g)).toHaveLength(1);
    expect(wynik).toContain('<meta property="og:url" content="https://danaco-nexus.pl/portal/cennik" data-portal-seo="1" />');
    expect(wynik).toContain('<link rel="canonical" href="https://danaco-nexus.pl/portal/cennik" data-portal-seo="1" />');
  });

  it("zapisuje dane strukturalne bez możliwości zamknięcia znacznika", () => {
    const wynik = zastosujGlowe(POWLOKA, GLOWA);
    expect(wynik).toContain('<script type="application/ld+json" data-portal-seo="1">');
    expect(wynik).toContain('"name":"\\u003c/script>"');
    // Blok powłoki zostaje obok bloku strony.
    expect(wynik.match(/application\/ld\+json/g)).toHaveLength(2);
  });

  it("usuwa adres kanoniczny strony z „noindex”", () => {
    const z = zastosujGlowe(
      POWLOKA.replace("</head>", '<link rel="canonical" href="https://danaco-nexus.pl/" /></head>'),
      { ...GLOWA, kanoniczny: null },
    );
    expect(z).not.toContain('rel="canonical"');
  });
});

describe("wydzielPreloady", () => {
  it("wycina tylko początkowy ciąg podpowiedzi", () => {
    expect(wydzielPreloady('<link rel="preload" as="image" href="/a"/><div><link rel="preload" href="/b"/></div>')).toEqual({
      html: '<div><link rel="preload" href="/b"/></div>',
      preloady: ['<link rel="preload" as="image" href="/a"/>'],
    });
    expect(wydzielPreloady("<div></div>")).toEqual({ html: "<div></div>", preloady: [] });
  });
});

describe("zlozDokument", () => {
  const dane = { html: "<main><h1>Cennik</h1></main>", glowa: GLOWA, daneStart: '<script type="application/json" id="dane-poczatkowe">{}</script>' };

  it("wypełnia #root, oznacza dokument i wstawia dane początkowe przed skryptem modułu", () => {
    const wynik = zlozDokument(POWLOKA, dane);
    expect(wynik).toContain('<div id="root"><main><h1>Cennik</h1></main></div>');
    expect(wynik).toContain('<html data-prerender="1" lang="pl"');
    const indeksDanych = wynik.indexOf('id="dane-poczatkowe"');
    expect(indeksDanych).toBeGreaterThan(wynik.indexOf('<div id="root">'));
    expect(indeksDanych).toBeLessThan(wynik.indexOf('<script type="module"'));
  });

  it("usuwa komunikat „potrzebuje JavaScriptu” przeznaczony dla pustej powłoki", () => {
    expect(POWLOKA).toContain("<noscript>");
    expect(zlozDokument(POWLOKA, dane)).not.toContain("noscript");
  });

  it("strona bez własnego nagłówka zostawia znaczniki powłoki", () => {
    const wynik = zlozDokument(POWLOKA, { ...dane, glowa: null });
    expect(wynik).toContain("<title>Danaco Nexus – osobisty asystent AI w chmurze</title>");
    expect(wynik).not.toContain("data-portal-seo");
  });

  it("podpowiedzi ładowania obrazów idą do <head>, a #root zaczyna się od treści", () => {
    const wynik = zlozDokument(POWLOKA, {
      ...dane,
      html: '<link rel="preload" as="image" href="/znak/a.svg"/><link rel="preload" as="image" href="/znak/b.svg"/><!--$--><main></main><!--/$-->',
    });
    expect(wynik).toContain('<div id="root"><!--$--><main></main><!--/$--></div>');
    const glowa = wynik.slice(0, wynik.indexOf("</head>"));
    expect(glowa).toContain('<link rel="preload" as="image" href="/znak/a.svg"/>');
    expect(glowa).toContain('<link rel="preload" as="image" href="/znak/b.svg"/>');
  });

  it("odmawia powłoki, w której #root nie jest pusty", () => {
    expect(() => zlozDokument(POWLOKA.replace('<div id="root"></div>', '<div id="root">x</div>'), dane)).toThrow("root");
  });
});

describe("arkusze leniwych kawałków", () => {
  const wykaz: Record<string, WpisWykazu> = {
    "src/landing/landing.tsx": { file: "assets/Landing.js", css: ["assets/Landing.css"], imports: ["_Plany.js"] },
    "_Plany.js": { file: "assets/Plany.js", css: ["assets/Plany.css"] },
    "src/portal/portal.tsx": { file: "assets/Portal.js", dynamicImports: ["src/portal/pages/pricing.tsx"] },
    "src/portal/pages/pricing.tsx": { file: "assets/Cennik.js", imports: ["_Plany.js"] },
  };

  it("zbiera arkusze kawałka, kawałków importowanych i ładowanych leniwie, bez powtórzeń", () => {
    expect(arkuszeKawalka(wykaz, "src/landing/landing.tsx")).toEqual(["assets/Landing.css", "assets/Plany.css"]);
    // Kawałek portalu: strony ładowane z niego leniwie też.
    expect(arkuszeKawalka(wykaz, "src/portal/portal.tsx", true)).toEqual(["assets/Plany.css"]);
    expect(arkuszeKawalka(wykaz, "src/portal/portal.tsx")).toEqual([]);
    expect(arkuszeKawalka(wykaz, "src/nie-ma.tsx")).toEqual([]);
  });

  it("dopisuje arkusze do <head> tylko raz i tylko brakujące", () => {
    const wynik = dolaczArkusze(POWLOKA, ["assets/Landing.css", "assets/Plany.css"]);
    expect(wynik).toContain('<link rel="stylesheet" crossorigin href="/assets/Landing.css">');
    expect(wynik.indexOf("Landing.css")).toBeLessThan(wynik.indexOf("</head>"));
    expect(dolaczArkusze(wynik, ["assets/Landing.css", "assets/Plany.css"])).toBe(wynik);
    expect(dolaczArkusze(POWLOKA, [])).toBe(POWLOKA);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
