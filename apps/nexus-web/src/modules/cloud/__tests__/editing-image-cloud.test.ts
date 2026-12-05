// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/__tests__/editing-image-cloud.test.ts
// Responsibility:   Implements editing-image-cloud.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Adapter edytora obrazów dla Chmury: odczyt ze znacznikiem wersji i zapis nadpisaniem z If-Match.

import { afterEach, describe, expect, it, vi } from "vitest";
import { KonfliktZapisu } from "../../../components/preview/editor-image";
import { ApiError } from "../../../api";
import { czyObrazEdytowalny, wczytajObrazChmury, zapiszObrazChmury } from "../editing-image-cloud";

afterEach(() => vi.unstubAllGlobals());

const obraz = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

describe("czyObrazEdytowalny", () => {
  it("dopuszcza PNG i JPEG (po typie albo rozszerzeniu), nie SVG, GIF, folderów i tekstu", () => {
    const wpis = (name: string, mime: string | null, type: "file" | "folder" = "file") => ({ name, mime, type });
    expect(czyObrazEdytowalny(wpis("a.png", "image/png"))).toBe(true);
    expect(czyObrazEdytowalny(wpis("a.jpg", "image/jpeg"))).toBe(true);
    expect(czyObrazEdytowalny(wpis("a.JPEG", null))).toBe(true);
    expect(czyObrazEdytowalny(wpis("a.svg", "image/svg+xml"))).toBe(false);
    expect(czyObrazEdytowalny(wpis("a.gif", "image/gif"))).toBe(false);
    expect(czyObrazEdytowalny(wpis("a.png", "image/png", "folder"))).toBe(false);
    expect(czyObrazEdytowalny(wpis("a.txt", "text/plain"))).toBe(false);
  });
});

describe("wczytajObrazChmury", () => {
  it("bierze znacznik z nagłówka ETag pobrania", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { ETag: '"abc123"' } }));
    vi.stubGlobal("fetch", fetchMock);
    const wynik = await wczytajObrazChmury("/Zdjęcia/a.png");
    expect(wynik.etag).toBe('"abc123"');
    expect(wynik.blob.size).toBe(4);
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe("/api/cloud/download?path=%2FZdj%C4%99cia%2Fa.png&inline=1");
  });

  it("bez ETag liczy skrót SHA-256 treści (serwer przyjmuje oba znaczniki)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))));
    const { etag } = await wczytajObrazChmury("/a.png");
    expect(etag).toMatch(/^[0-9a-f]{64}$/);
  });

  it("błąd serwera zgłasza jako ApiError z komunikatem serwera", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "Nie ma takiego pliku." }), { status: 404 })));
    await expect(wczytajObrazChmury("/a.png")).rejects.toMatchObject({ status: 404, message: "Nie ma takiego pliku." });
  });
});

describe("zapiszObrazChmury", () => {
  it("nadpisuje plik surowymi bajtami z If-Match i zwraca nowy ETag", async () => {
    const fetchMock = vi.fn(async (..._: unknown[]) => new Response("{}", { status: 200, headers: { ETag: '"nowy"' } }));
    vi.stubGlobal("fetch", fetchMock);
    const wynik = await zapiszObrazChmury("/Zdjęcia/a.png", obraz(), '"stary"');
    expect(wynik).toEqual({ etag: '"nowy"' });
    const [adres, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(adres).toBe("/api/cloud/file?path=%2FZdj%C4%99cia%2Fa.png");
    expect(init.method).toBe("PUT");
    const naglowki = new Headers(init.headers);
    expect(naglowki.get("If-Match")).toBe('"stary"');
    expect(naglowki.get("Content-Type")).toBe("application/octet-stream");
    expect((init.body as ArrayBuffer).byteLength).toBe(4);
  });

  it("412 zgłasza jako KonfliktZapisu z aktualnym znacznikiem serwera", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ wersja_serwera: null, sha256: null, etag: '"serwer"' }), { status: 412 })),
    );
    const blad = await zapiszObrazChmury("/a.png", obraz(), '"stary"').catch((e: unknown) => e);
    expect(blad).toBeInstanceOf(KonfliktZapisu);
    expect((blad as KonfliktZapisu).etag).toBe('"serwer"');
  });

  it("inne błędy to ApiError, a brak sieci – ApiError o kodzie 0", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "Za duży." }), { status: 413 })));
    await expect(zapiszObrazChmury("/a.png", obraz(), "x")).rejects.toMatchObject({ status: 413, message: "Za duży." });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    const blad = await zapiszObrazChmury("/a.png", obraz(), "x").catch((e: unknown) => e);
    expect(blad).toBeInstanceOf(ApiError);
    expect((blad as ApiError).status).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
