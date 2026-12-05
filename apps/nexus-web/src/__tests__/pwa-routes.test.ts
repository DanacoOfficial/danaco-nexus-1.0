// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/pwa-routes.test.ts
// Responsibility:   Implements pwa-routes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { NAWIGACJA_POZA_POWLOKA, PARAMETRY_POWLOKI } from "../pwa-routes";
import { parseRoute } from "../shell/route";

/** Jak `NavigationRoute` z Workbox: dopasowanie do `pathname + search`. */
function zSieci(adres: string): boolean {
  const url = new URL(adres, "https://nexus.danaco-group.pl");
  return NAWIGACJA_POZA_POWLOKA.some((wzorzec) => wzorzec.test(url.pathname + url.search));
}

describe("nawigacja poza powłoką aplikacji (service worker)", () => {
  it.each([
    "/",
    "/?utm_source=newsletter",
    "/?gclid=abc&ref=x",
    "/portal",
    "/portal/",
    "/portal?q=cennik",
    "/portal/oferta",
    "/portal/cennik",
    "/portal/dokumentacja/pierwsze-kroki",
    "/portal/blog/jak-zaczac",
    "/portal/s/moja-strona",
    "/portal/atom.xml",
    "/portal/rss.xml",
    "/portal/konto",
    "/sitemap.xml",
    "/robots.txt",
    "/api/me",
    "/download/android",
    "/share-target",
    "/s/moja-strona",
    "/?widok=panel",
    "/czat?widok=panel",
  ])("%s idzie do sieci", (adres) => {
    expect(zSieci(adres)).toBe(true);
  });

  it.each([
    "/czat",
    "/czat?source=pwa",
    "/c/0f8fad5b-d9cb-469f-a165-70867728950e",
    "/m/pliki",
    "/m/plan",
    "/start",
    "/wyprobuj",
    "/zaloguj",
    "/?source=pwa",
    "/?source=shortcut",
    "/?utm_source=x&source=pwa",
    "/?share=1",
    "/?tekst=cos",
    "/?next=%2Fm%2Fpliki",
    "/portalowy",
    "/index.html",
  ])("%s zostaje w powłoce aplikacji", (adres) => {
    expect(zSieci(adres)).toBe(false);
  });
});

describe("parametry wejścia do aplikacji pod „/”", () => {
  it("lista worker zgadza się z listą serwera", async () => {
    // Frontend nie ma dostępu do listy serwera w kodzie, więc test czyta jego źródło.
    const modul = "node:fs";
    const fs = (await import(/* @vite-ignore */ modul)) as { readFileSync: (s: string, k: "utf-8") => string };
    const zrodlo = fs.readFileSync("../../services/nexus-api/nexus/api/markers.py", "utf-8");
    const wiersz = /PARAMETRY_POWLOKI = frozenset\(\{([^}]*)\}\)/.exec(zrodlo)?.[1] ?? "";
    const serwer = [...wiersz.matchAll(/"([a-z]+)"/g)].map((dopasowanie) => dopasowanie[1]);
    expect([...PARAMETRY_POWLOKI].sort()).toEqual(serwer.sort());
  });

  it.each(PARAMETRY_POWLOKI.filter((nazwa) => nazwa !== "widok"))("„/?%s=1” to trasa aplikacji, nie strona produktu", (nazwa) => {
    expect(parseRoute("/", `?${nazwa}=1`).view).not.toBe("landing");
    expect(zSieci(`/?${nazwa}=1`)).toBe(false);
  });

  it("„/” bez parametrów wejścia to strona produktu, którą podaje serwer", () => {
    expect(parseRoute("/", "?utm_source=x").view).toBe("landing");
    expect(zSieci("/?utm_source=x")).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
