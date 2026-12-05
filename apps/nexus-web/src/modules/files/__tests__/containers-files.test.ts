// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/__tests__/containers-files.test.ts
// Responsibility:   Implements containers-files.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 7.4: układ Plików zależy od szerokości panelu modułu, nie okna. Klasy okna
// (`sm:`, `md:`, `lg:`, `xl:`) zastąpiły warianty kontenerowe z tym samym mapowaniem progów co w
// Poczcie i Kalendarzu (`md` 48 rem → `@3xl`, `lg` 64 rem → `@5xl`, `sm` 40 rem → `@xl`).
// Okno podglądu (PodgladOkno) jest nakładką na cały ekran, więc zostaje poza regułą.

import { describe, expect, it } from "vitest";

interface Modul {
  readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
}
async function zrodlo(plik: string): Promise<string> {
  const nazwa = "node:fs";
  const fs = (await import(/* @vite-ignore */ nazwa)) as Modul;
  return fs.readFileSync(`src/modules/files/${plik}`, "utf-8");
}

const OKNO = /(?<![\w@-])(?:sm|md|lg|xl|2xl):[a-z[!-]/;

describe("warianty kontenerowe w Plikach (7.4)", () => {
  it.each(["files-page.tsx", "view-files.tsx", "directories-panel.tsx"])("%s nie używa klas zależnych od okna", async (plik) => {
    const naruszenia = (await zrodlo(plik)).split("\n").filter((wiersz) => OKNO.test(wiersz) && !wiersz.trim().startsWith("//"));
    expect(naruszenia, naruszenia.join(" | ")).toEqual([]);
  });

  it("korzeń strony jest kontenerem, a okna i nakładki stoją poza nim", async () => {
    // `container-type` zamyka blok zawierający dla `position: fixed`.
    const tresc = await zrodlo("files-page.tsx");
    const kontener = tresc.indexOf('className="@container ');
    const zamkniecie = tresc.indexOf("</div>\n      {podglad && (", kontener);
    expect(kontener).toBeGreaterThan(-1);
    expect(zamkniecie).toBeGreaterThan(kontener);
    expect(tresc.indexOf("{oknoPotwierdzenia}")).toBeGreaterThan(zamkniecie);
  });

  it("panel katalogów pojawia się od @3xl, a przełącznik znika w tym samym progu", async () => {
    const tresc = await zrodlo("directories-panel.tsx");
    expect(tresc).toContain("@3xl:flex");
    expect(tresc).toContain("@3xl:hidden");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
