// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/channel-frames.test.ts
// Responsibility:   Implements channel-frames.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { utworzKanalRamki } from "./channel-frames";
import type { ZdarzenieInspekcji } from "./types";

function ramka() {
  const el = document.createElement("iframe");
  document.body.appendChild(el);
  return el;
}
const nadaj = (zrodlo: MessageEventSource | null, dane: object) =>
  window.dispatchEvent(new MessageEvent("message", { data: { ns: "nexus-inspekcja", v: 1, ...dane }, source: zrodlo }));

describe("kanalRamki", () => {
  it("odtwarza wpisy sprzed podpięcia subskrybenta, od ostatniej nawigacji", () => {
    const el = ramka();
    const k = utworzKanalRamki(() => el);
    nadaj(el.contentWindow, { typ: "konsola", wpis: { poziom: "log", tekst: "stary dokument", czas: 1 } });
    nadaj(el.contentWindow, { typ: "gotowe", adres: "http://x/a.html" });
    nadaj(el.contentWindow, { typ: "konsola", wpis: { poziom: "error", tekst: "wczesny błąd", wiersz: 4, czas: 2 } });
    const cb = vi.fn<(z: ZdarzenieInspekcji) => void>();
    k.subskrybuj(cb);
    const rodzaje = cb.mock.calls.map((c) => c[0].rodzaj);
    expect(rodzaje).toEqual(["nawigacja", "konsola"]);
    expect(JSON.stringify(cb.mock.calls)).not.toContain("stary dokument");
    k.zamknij();
  });

  it("odbiera odpowiedź na zapytanie tylko od ramki", async () => {
    const el = ramka();
    const k = utworzKanalRamki(() => el);
    const obca = ramka();
    const wysylane: any[] = [];
    el.contentWindow!.postMessage = ((d: any) => wysylane.push(d)) as any;
    const obietnica = k.pobierzWezel("#a");
    const id = wysylane[0].id;
    nadaj(obca.contentWindow, { typ: "wezel", id, wezel: { selektor: "#podszyty", znacznik: "p", atrybuty: {} } });
    nadaj(el.contentWindow, { typ: "wezel", id, wezel: { selektor: "#a", znacznik: "p", atrybuty: {} } });
    expect((await obietnica)?.selektor).toBe("#a");
    k.zamknij();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
