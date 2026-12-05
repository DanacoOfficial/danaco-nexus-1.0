// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/__tests__/container.test.ts
// Responsibility:   Implements container.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 7.4: układ Chmury zależy od szerokości jej kontenera (`@container`), nie okna, bo moduł działa też w panelu.
// Warianty okna (`sm:`, `md:`, `lg:`, `xl:`) zmieniłyby układ po szerokości okna zamiast panelu.

import { describe, expect, it } from "vitest";

interface Modul {
  readdirSync: (sciezka: string) => string[];
  readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
}

async function zrodla(): Promise<Array<{ nazwa: string; tresc: string }>> {
  const nazwa = "node:fs";
  const fs = (await import(/* @vite-ignore */ nazwa)) as Modul;
  return fs
    .readdirSync("src/modules/cloud")
    .filter((plik) => /\.tsx$/.test(plik))
    .map((plik) => ({ nazwa: plik, tresc: fs.readFileSync(`src/modules/cloud/${plik}`, "utf-8") }));
}

describe("Chmura: układ po szerokości kontenera", () => {
  it("klasy responsywne to warianty kontenera, a korzeń strony jest kontenerem", async () => {
    const pliki = await zrodla();
    const okienne: string[] = [];
    for (const { nazwa, tresc } of pliki) {
      for (const dopasowanie of tresc.matchAll(/(?<![@\w-])(sm|md|lg|xl|2xl):[\w[\]-]+/g)) okienne.push(`${nazwa}: ${dopasowanie[0]}`);
    }
    expect(okienne).toEqual([]);
    const strona = pliki.find(({ nazwa }) => nazwa === "cloud-page.tsx")!.tresc;
    expect(strona).toContain('className="@container');
    expect(strona).toContain("@3xl:flex-row");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
