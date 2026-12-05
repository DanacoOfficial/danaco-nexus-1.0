// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/licenses-typefaces.test.ts
// Responsibility:   Implements licenses-typefaces.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Licencja krojów pisma. Figtree, Inter i Cascadia Code są na licencji SIL Open Font License 1.1,
// której warunek 2 wymaga, żeby każda kopia kroju szła z notą o prawach autorskich i tekstem
// licencji. Aplikacja podaje kroje spod /kroje/ (kopiuje je z pakietu marki
// `frontend/scripts/assets.py`), a wiadomości — spod /marka/e-mail/v1/kroje/. W obu katalogach
// licencja to plik `OFL.txt` obok krojów; test pilnuje, żeby nowy krój nie wszedł bez wpisu.

import { describe, expect, it } from "vitest";
import licencjaAplikacji from "../../public/typefaces/OFL.txt?raw";
import licencjaPoczty from "../../public/brand/e-mail/v1/typefaces/OFL.txt?raw";

const KATALOG_KROJOW_POCZTY = "public/brand/e-mail/v1/typefaces";

/** Treść licencji od zdania wstępnego do końca — ta sama w obu plikach. */
function trescLicencji(plik: string): string {
  return plik.slice(plik.indexOf("This Font Software is licensed under"));
}

async function modulFs() {
  // Import przez zmienną: tsconfig aplikacji nie ma typów Node, a ten test biegnie
  // wyłącznie w vitest, gdzie moduł jest dostępny. Arkusz czytamy z dysku, bo vitest
  // podaje pliki CSS jako puste moduły, także z `?raw`.
  const modul = "node:fs";
  return (await import(/* @vite-ignore */ modul)) as {
    readdirSync: (sciezka: string) => string[];
    readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
  };
}

async function krojePoczty(): Promise<string[]> {
  const fs = await modulFs();
  return fs.readdirSync(KATALOG_KROJOW_POCZTY).filter((nazwa) => nazwa.endsWith(".woff2"));
}

describe("licencja krojów pisma (OFL 1.1)", () => {
  it("każdy krój z arkusza aplikacji ma wpis z notą autorów w licencji obok krojów", async () => {
    const arkusz = (await modulFs()).readFileSync("src/styles.css", "utf-8");
    const kroje = [...arkusz.matchAll(/url\("\/typefaces\/([^"]+\.woff2)"\)/g)].map((trafienie) => trafienie[1]);
    expect(kroje.length).toBeGreaterThan(0);
    for (const plik of kroje) {
      expect(licencjaAplikacji, plik).toMatch(new RegExp(`^${plik.replace(".", "\\.")} — .+\\nCopyright`, "m"));
    }
  });

  it("noty autorów zgadzają się z krojami, w tym zastrzeżona nazwa Cascadia Code", () => {
    expect(licencjaAplikacji).toContain(
      "Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree)",
    );
    expect(licencjaAplikacji).toContain("Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)");
    expect(licencjaAplikacji).toContain("with Reserved Font Name Cascadia Code.");
  });

  it("kroje wiadomości mają wpis w licencji swojego katalogu", async () => {
    const kroje = await krojePoczty();
    expect(kroje.length).toBeGreaterThan(0);
    for (const plik of kroje) {
      expect(licencjaPoczty, plik).toMatch(new RegExp(`^${plik.replace(".", "\\.")} — .+\\nCopyright`, "m"));
    }
  });

  it("oba pliki mają pełny, ten sam tekst licencji", () => {
    for (const plik of [licencjaAplikacji, licencjaPoczty]) {
      expect(plik).toContain("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007");
      for (const czesc of ["PREAMBLE", "DEFINITIONS", "PERMISSION & CONDITIONS", "TERMINATION", "DISCLAIMER"]) {
        expect(plik).toContain(czesc);
      }
    }
    expect(trescLicencji(licencjaPoczty)).toBe(trescLicencji(licencjaAplikacji));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
