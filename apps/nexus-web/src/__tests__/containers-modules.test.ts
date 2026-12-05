// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/containers-modules.test.ts
// Responsibility:   Implements containers-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 7.4: układ Strony (edytor), Poczty i Kalendarza zależy od szerokości panelu modułu,
// nie okna. Klasy okna (`md:`, `lg:`) zastąpiły warianty kontenerowe Tailwind 4 z zachowaniem
// progów: `sm:` (40 rem) → `@xl:` (36 rem), `md:` (48 rem) → `@3xl:` (48 rem),
// `lg:` (64 rem) → `@5xl:` (64 rem), `xl:` (80 rem) → `@7xl:` (80 rem). W Tailwind 4 `@md` to 28 rem,
// a `md` to 48 rem, więc nazwa nie może pozostać ta sama.

import { createElement } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KalendarzPage } from "../modules/calendar/calendar-page";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface Modul {
  readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
}

async function zrodlo(sciezka: string): Promise<string> {
  const nazwa = "node:fs";
  const fs = (await import(/* @vite-ignore */ nazwa)) as Modul;
  return fs.readFileSync(`src/modules/${sciezka}`, "utf-8");
}

/** Pliki układu strony modułu (bez okien dialogowych, które są nakładkami na cały ekran). */
const UKLAD = ["pages/site-editor.tsx", "mail/message-view.tsx", "calendar/calendar-page.tsx", "calendar/panel-side.tsx"];
const OKNO = /(?<![\w@-])(?:sm|md|lg|xl|2xl):[a-z\[!-]/;

describe("warianty kontenerowe w układach modułów (7.4)", () => {
  it("układ nie używa klas zależnych od okna", async () => {
    for (const plik of UKLAD) {
      const tresc = await zrodlo(plik);
      const naruszenia = tresc.split("\n").filter((wiersz) => OKNO.test(wiersz) && !wiersz.trim().startsWith("//"));
      expect(naruszenia, `${plik}: ${naruszenia.join(" | ")}`).toEqual([]);
    }
  });

  it("Poczta: układ listy i czytania zależy od kontenera; stan „niepodłączona” może mieć klasy okna", async () => {
    const tresc = await zrodlo("mail/mail-page.tsx");
    const czesc = tresc.slice(tresc.indexOf("export function PocztaPage"));
    expect(OKNO.test(czesc)).toBe(false);
    expect(czesc).toContain("@5xl:w-96");
    expect(czesc).toContain("@3xl:hidden");
  });

  it("korzeń każdego z trzech modułów jest kontenerem, a okna dialogowe stoją poza nim", async () => {
    // `container-type` zamyka blok zawierający dla `position: fixed`: nakładki musiałyby
    // zmieścić się w module zamiast na całym ekranie, więc nie mogą być jego potomkami.
    for (const [plik, nakladka] of [
      ["mail/mail-page.tsx", "{compose && ("],
      ["calendar/calendar-page.tsx", "{dialog && ("],
      ["pages/site-editor.tsx", "{source && <PodgladKodu"],
    ] as const) {
      const tresc = await zrodlo(plik);
      const kontener = tresc.lastIndexOf('className="@container ');
      const zamkniecie = tresc.indexOf("</div>\n\n      " + nakladka, kontener);
      expect(kontener, `${plik}: brak @container`).toBeGreaterThan(-1);
      expect(zamkniecie, `${plik}: nakładki wewnątrz kontenera`).toBeGreaterThan(kontener);
    }
  });

  it("siatka tygodnia nie wypycha modułu poza panel: kolumna z widokiem ma min-w-0", async () => {
    expect(await zrodlo("calendar/calendar-page.tsx")).toContain('<div className="relative min-h-0 min-w-0 flex-1">');
  });

  it("przyciski paska Kalendarza mają nazwę także wtedy, gdy w wąskim panelu znika ich podpis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const dane = String(url).includes("/kalendarze") ? [{ id: "p", name: "Prywatny", color: "#7c5cff", writable: true, default: true }] : [];
        return new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } });
      }),
    );
    render(createElement(KalendarzPage, { openConversation: () => undefined, openModule: () => undefined, openChat: () => undefined }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Dodaj wydarzenie" })).toBeTruthy());
    expect(screen.getByRole("button", { name: "Zaplanuj z Nexusem" })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
