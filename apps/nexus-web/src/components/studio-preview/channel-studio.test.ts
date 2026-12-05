// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/studio-preview/channel-studio.test.ts
// Responsibility:   Implements channel-studio.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { adresStrumienia, kluczPiaskownicy, pobierzHaslo, pobierzPiaskownice } from "./channel-studio";

const ROZMOWA = "11111111-2222-4333-8444-555555555555";

afterEach(() => vi.restoreAllMocks());

describe("adres strumienia", () => {
  it("używa wss przy https i ws przy http, zawsze tej samej witryny", () => {
    const p = { rozmowa: ROZMOWA, rodzaj: "graphics" };
    expect(adresStrumienia(p, { protocol: "https:", host: "app.przyklad.pl" })).toBe(
      `wss://app.przyklad.pl/api/studio/conversations/${ROZMOWA}/sandboxes/graphics/ws`,
    );
    expect(adresStrumienia(p, { protocol: "http:", host: "127.0.0.1:8930" })).toBe(
      `ws://127.0.0.1:8930/api/studio/conversations/${ROZMOWA}/sandboxes/graphics/ws`,
    );
  });

  it("koduje składniki ścieżki", () => {
    expect(adresStrumienia({ rozmowa: "a/b", rodzaj: "3d?" }, { protocol: "http:", host: "h" })).toBe(
      "ws://h/api/studio/conversations/a%2Fb/sandboxes/3d%3F/ws",
    );
  });
});

describe("zapytania do API", () => {
  it("pobiera listę piaskownic konta", async () => {
    const piaskownica = { rozmowa: ROZMOWA, rodzaj: "video", opis: "film", profil: "wideo", profile: ["wideo"] };
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ piaskownice: [piaskownica] }));
    expect(await pobierzPiaskownice()).toEqual([piaskownica]);
    expect(String(fetch.mock.calls[0]?.[0])).toBe("/api/studio/sandboxes");
    expect(kluczPiaskownicy(piaskownica)).toBe(`${ROZMOWA}/video`);
  });

  it("pobiera hasło właściwej piaskownicy", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ haslo: "tajne" }));
    expect(await pobierzHaslo({ rozmowa: ROZMOWA, rodzaj: "3d" })).toBe("tajne");
    expect(String(fetch.mock.calls[0]?.[0])).toBe(`/api/studio/conversations/${ROZMOWA}/sandboxes/3d/access`);
  });

  it("odmowa serwera kończy się błędem", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ detail: "Nie znaleziono piaskownicy." }, { status: 404 }));
    await expect(pobierzHaslo({ rozmowa: ROZMOWA, rodzaj: "video" })).rejects.toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
