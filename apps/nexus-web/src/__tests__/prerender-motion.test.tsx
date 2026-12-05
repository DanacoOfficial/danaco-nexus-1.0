// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/prerender-motion.test.tsx
// Responsibility:   Implements prerender-motion.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odwiedzający z ograniczonym ruchem w koncie (kopia w pamięci przeglądarki) i śladem logowania:
// hydratacja strony produktu nie zgłasza rozjazdu, a napisy dopasowują się zaraz po niej.

import { act, Suspense } from "react";
import { hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "../entry-server";
import { Landing } from "../landing/landing";
import { DostawcaDanych, wczytajDanePoczatkowe } from "../prerender/context";
import type { CennikPubliczny } from "../payments/api";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const SZUM = /multiple renderers concurrently|not configured to support act/;

beforeEach(() => {
  // Ustawienia odwiedzającego muszą być w pamięci przeglądarki, zanim cokolwiek je odczyta.
  window.localStorage.setItem("nexus:preferencje", JSON.stringify({ ograniczony_ruch: true }));
  window.localStorage.setItem("dn:byl-zalogowany", "1");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ waluta: "PLN", sprzedaz_aktywna: false, plany: [] } as unknown as CennikPubliczny))));
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(HTMLMediaElement.prototype, "muted", {
    configurable: true,
    get() { return this.hasAttribute("muted"); },
    set(wartosc: boolean) { this.toggleAttribute("muted", Boolean(wartosc)); },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("prerender przy ograniczonym ruchu i śladzie logowania", () => {
  it("HTML serwera jest stanem domyślnym, po hydratacji napisy odpowiadają ustawieniom", async () => {
    const wynik = await render("/");
    expect(wynik.html).toContain("Wycisz animacje");
    expect(wynik.html).toContain("Zaloguj się");
    const kontener = document.createElement("div");
    kontener.innerHTML = wynik.html;
    document.body.append(kontener);
    const dane = wczytajDanePoczatkowe(new DOMParser().parseFromString(`<body>${wynik.daneStart}</body>`, "text/html"));
    const bledy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await act(async () => {
      hydrateRoot(kontener, <DostawcaDanych dane={dane}><Suspense fallback={null}><Landing /></Suspense></DostawcaDanych>);
    });
    await act(async () => new Promise((gotowe) => setTimeout(gotowe, 100)));
    const zgloszone = bledy.mock.calls.map((wywolanie) => wywolanie.map(String).join(" ")).filter((tekst) => !SZUM.test(tekst));
    bledy.mockRestore();
    expect(zgloszone).toEqual([]);
    expect(kontener.textContent).toContain("Włącz animacje");
    expect(kontener.textContent).toContain("Otwórz aplikację");
    expect(kontener.textContent).not.toContain("Wycisz animacje");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
