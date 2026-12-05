// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/matrix-preview.test.tsx
// Responsibility:   Implements matrix-preview.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Macierz 8.1: siedem typów × pięć miejsc = 29 pól (HTML także w Stronach) + PDF – rozpoznanie typu i adapter każdego miejsca.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PodgladPliku } from "../preview-file";
import { adapterZrodla, rozpoznajTyp, type RodzajPodgladu, type ZrodloPliku } from "../sources";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());
vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 1,
      getPage: async () => ({
        getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
        render: () => ({ promise: Promise.resolve(), cancel: () => undefined }),
      }),
    }),
    destroy: () => undefined,
  }),
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?worker", () => ({ default: class {} }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface Typ {
  nazwa: string;
  mime: string;
  rodzaj: RodzajPodgladu;
  jezyk: string;
}
const TYPY: Record<string, Typ> = {
  HTML: { nazwa: "strona.html", mime: "text/html", rodzaj: "html", jezyk: "html" },
  PNG: { nazwa: "logo.png", mime: "image/png", rodzaj: "obraz", jezyk: "tekst" },
  JPEG: { nazwa: "zdjecie.jpg", mime: "image/jpeg", rodzaj: "obraz", jezyk: "tekst" },
  MD: { nazwa: "opis.md", mime: "text/markdown", rodzaj: "markdown", jezyk: "markdown" },
  TXT: { nazwa: "notatki.txt", mime: "text/plain", rodzaj: "tekst", jezyk: "tekst" },
  JSON: { nazwa: "dane.json", mime: "application/json", rodzaj: "json", jezyk: "json" },
  PY: { nazwa: "skrypt.py", mime: "text/x-python", rodzaj: "tekst", jezyk: "python" },
  PDF: { nazwa: "umowa.pdf", mime: "application/pdf", rodzaj: "pdf", jezyk: "tekst" },
};
const MIEJSCA: Record<string, (nazwa: string) => ZrodloPliku> = {
  rozmowa: (n) => ({ rodzaj: "plikiRozmow", kontekst: `id-${n}` }),
  Pliki: (n) => ({ rodzaj: "plikiRozmow", kontekst: `id-${n}` }),
  Chmura: () => ({ rodzaj: "chmura", kontekst: "" }),
  Kod: () => ({ rodzaj: "projektKodu", kontekst: "sklep" }),
  Strony: () => ({ rodzaj: "szkicStrony", kontekst: "moja-strona" }),
};

/** Pola macierzy z audytu 8.6: siedem typów w rozmowie, Plikach, Chmurze i Kodzie oraz HTML w Stronach. */
const POLA: Array<[string, string]> = [];
for (const typ of ["HTML", "PNG", "JPEG", "MD", "TXT", "JSON", "PY"]) {
  for (const miejsce of ["rozmowa", "Pliki", "Chmura", "Kod"]) POLA.push([typ, miejsce]);
}
POLA.push(["HTML", "Strony"]);

describe("macierz 8.1", () => {
  it("ma dokładnie 29 pól", () => {
    expect(POLA).toHaveLength(29);
    expect(new Set(POLA.map((p) => p.join("/"))).size).toBe(29);
  });

  it.each(POLA)("%s w miejscu „%s”: typ rozpoznany, adapter podaje adresy", (typ, miejsce) => {
    const t = TYPY[typ];
    expect(rozpoznajTyp(t.nazwa, t.mime)).toEqual({ rodzaj: t.rodzaj, jezyk: t.jezyk });
    // Sam typ MIME (bez rozszerzenia w nazwie) też wystarcza dla typów z tabeli MIME.
    if (typ !== "PNG" && typ !== "JPEG") expect(rozpoznajTyp("plik-bez-rozszerzenia", t.mime).rodzaj).toBe(t.rodzaj);
    const adapter = adapterZrodla(MIEJSCA[miejsce](t.nazwa));
    expect(adapter.adresPobrania(t.nazwa)).toMatch(/^\/api\//);
    expect(adapter.adresSurowy(t.nazwa)).toMatch(/^\/api\//);
    expect(typeof adapter.pobierz).toBe("function");
    expect(typeof adapter.pobierzFragment).toBe("function");
  });

  it.each(Object.keys(MIEJSCA).filter((m) => m !== "Strony"))("PDF w miejscu „%s” otwiera przeglądarkę stron", async (miejsce) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("%PDF-1.4")));
    const t = TYPY.PDF;
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    render(<PodgladPliku zrodlo={MIEJSCA[miejsce](t.nazwa)} sciezka={t.nazwa} nazwa={t.nazwa} mime={t.mime} />);
    expect(await screen.findByRole("toolbar", { name: "Sterowanie dokumentem PDF" })).toBeTruthy();
  });

  it("rozszerzenie ma pierwszeństwo przed typem MIME, a wielkość liter nie ma znaczenia", () => {
    expect(rozpoznajTyp("ZDJECIE.JPEG", "application/octet-stream").rodzaj).toBe("obraz");
    expect(rozpoznajTyp("Notatki.TXT", "application/octet-stream").rodzaj).toBe("tekst");
    expect(rozpoznajTyp("plik.md", "text/plain").rodzaj).toBe("markdown");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
