// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/__tests__/editor-image-file.test.tsx
// Responsibility:   Implements editor-image-file.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { KonfliktZapisu } from "../../../components/preview/editor-image";
import { popraw, wczytajObraz } from "../api";
import { zapiszObraz } from "../editor-image-file";

afterEach(() => vi.unstubAllGlobals());

const odpowiedz = (cialo: BodyInit | null, init: ResponseInit = {}) => new Response(cialo, init);

describe("zapis i odczyt obrazu z przestrzeni plików", () => {
  it("wczytuje surowe bajty i znacznik ETag", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => odpowiedz("PNG", { headers: { ETag: '"abc"' } })));
    const wynik = await wczytajObraz("p1");
    expect(wynik.etag).toBe('"abc"');
    expect(await wynik.blob.text()).toBe("PNG");
  });

  it("nadpisuje plik surowymi bajtami z If-Match i zwraca nowy znacznik", async () => {
    const zapytanie = vi.fn(async (_url: string, _init: RequestInit) => odpowiedz("{}", { headers: { ETag: '"nowy"' } }));
    vi.stubGlobal("fetch", zapytanie);
    const blob = new Blob(["dane"], { type: "image/png" });
    const wynik = await zapiszObraz("p1", blob, '"stary"');
    const [url, init] = zapytanie.mock.calls[0];
    expect(url).toBe("/api/files/p1/content");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(blob);
    const naglowki = new Headers(init.headers);
    expect(naglowki.get("If-Match")).toBe('"stary"');
    expect(naglowki.get("Content-Type")).toBe("image/png");
    expect(wynik.etag).toBe('"nowy"');
  });

  it("konflikt 412 zamienia się w KonfliktZapisu z aktualnym znacznikiem", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => odpowiedz(JSON.stringify({ wersja_serwera: null, sha256: "ff00" }), { status: 412 })),
    );
    const blad = await zapiszObraz("p1", new Blob(["x"], { type: "image/jpeg" }), '"stary"').catch((e) => e);
    expect(blad).toBeInstanceOf(KonfliktZapisu);
    expect((blad as KonfliktZapisu).etag).toBe('"ff00"');
  });

  it("gumka: zlecenie z maską jako data URL (202), potem odpytywanie zadania do końca", async () => {
    const wywolania: Array<{ url: string; cialo?: unknown }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        wywolania.push({ url: String(url), cialo: init?.body ? JSON.parse(String(init.body)) : undefined });
        const stan = String(url).endsWith("/eraser") ? "running" : "done";
        return odpowiedz(
          JSON.stringify({ id: "z1", kind: "erase", status: stan, progress: "", error: "", result: stan === "done" ? { summary: "", files: [{ id: "n1", name: "x_gumka.png" }] } : null }),
          { status: String(url).endsWith("/eraser") ? 202 : 200 },
        );
      }),
    );
    const maska = "data:image/png;base64,AAAA";
    const wynik = await popraw("p1", maska);
    expect(wywolania[0]).toEqual({ url: "/api/images/eraser", cialo: { file_id: "p1", mask: maska } });
    expect(wywolania[1].url).toBe("/api/images/tasks/z1");
    expect(wynik.status).toBe("done");
    expect(wynik.result?.files[0].name).toBe("x_gumka.png");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
