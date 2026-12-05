// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/tools.test.ts
// Responsibility:   Implements tools.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import ZRODLO from "../../../public/preview/tools.js?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Komunikat = Record<string, any>;
let odebrane: Komunikat[] = [];
const oryginalneKonsola = { ...console };
const oryginalnyFetch = globalThis.fetch;

function nasluch(e: MessageEvent) {
  if (e.data?.ns === "nexus-inspekcja") odebrane.push(e.data);
}
const wczekaj = () => new Promise((r) => setTimeout(r, 10));

function wczytaj() {
  // eslint-disable-next-line no-eval
  (0, eval)(ZRODLO);
}

beforeEach(() => {
  odebrane = [];
  delete (window as any).__nexusInspekcja;
  window.addEventListener("message", nasluch);
  wczytaj();
});

afterEach(() => {
  window.removeEventListener("message", nasluch);
  Object.assign(console, oryginalneKonsola);
  globalThis.fetch = oryginalnyFetch;
});

describe("narzedzia.js w ramce", () => {
  it("zgłasza gotowość z wersją protokołu", async () => {
    await wczekaj();
    expect(odebrane.some((m) => m.typ === "gotowe" && m.v === 1)).toBe(true);
  });

  it("przechwytuje console.error i przekazuje wywołanie dalej", async () => {
    const spy = vi.fn();
    delete (window as any).__nexusInspekcja;
    console.error = spy;
    wczytaj();
    console.error("zły", { a: 1 });
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "konsola");
    expect(m?.wpis).toMatchObject({ poziom: "error", tekst: 'zły {"a":1}' });
    expect(spy).toHaveBeenCalled();
  });

  it("zapisuje błąd skryptu z plikiem, wierszem i kolumną", async () => {
    window.dispatchEvent(
      new ErrorEvent("error", {
        message: "x is not defined",
        filename: "http://localhost/s/pracownia/app.js",
        lineno: 12,
        colno: 7,
      }),
    );
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "konsola" && x.wpis.wiersz === 12);
    expect(m?.wpis).toMatchObject({ poziom: "error", zrodlo: "app.js", wiersz: 12, kolumna: 7 });
    expect(m?.wpis.tekst).toContain("x is not defined");
  });

  it("nie dubluje przedrostka „Uncaught” z komunikatu przeglądarki", async () => {
    window.dispatchEvent(new ErrorEvent("error", { message: "Uncaught ReferenceError: x is not defined", lineno: 1 }));
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "konsola" && x.wpis.wiersz === 1);
    expect(m?.wpis.tekst).toBe("Uncaught ReferenceError: x is not defined");
  });

  it("zapisuje odrzucone obietnice", async () => {
    const zdarzenie = new Event("unhandledrejection") as any;
    zdarzenie.reason = new Error("odrzucone");
    window.dispatchEvent(zdarzenie);
    await wczekaj();
    expect(odebrane.some((m) => m.typ === "konsola" && m.wpis.tekst.includes("odrzucone"))).toBe(true);
  });

  it("zapisuje fetch z adresem, statusem i czasem", async () => {
    delete (window as any).__nexusInspekcja;
    globalThis.fetch = vi.fn(async () => new Response("", { status: 404 })) as any;
    window.fetch = globalThis.fetch;
    wczytaj();
    await window.fetch("/dane.json");
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "siec");
    expect(m?.wpis).toMatchObject({ metoda: "GET", adres: "/dane.json", status: 404, rodzaj: "fetch" });
    expect(typeof m?.wpis.czasMs).toBe("number");
  });

  it("wskazywanie: klik zgłasza węzeł z selektorem i outerHTML", async () => {
    document.body.innerHTML = '<main><section class="hero" id="glowna"><h1>Tytuł</h1></section></main>';
    window.dispatchEvent(
      new MessageEvent("message", {
        data: { ns: "nexus-inspekcja", v: 1, typ: "wlacz-wskazywanie" },
        source: window.parent,
      }),
    );
    document.querySelector("h1")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "wskazano");
    expect(m?.wezel.selektor).toBe("#glowna > h1");
    expect(m?.wezel.outerHTML).toBe("<h1>Tytuł</h1>");
  });

  it("pobierz-wezel zwraca węzeł na polecenie od rodzica", async () => {
    document.body.innerHTML = '<p id="a">x</p>';
    window.dispatchEvent(
      new MessageEvent("message", {
        data: { ns: "nexus-inspekcja", v: 1, typ: "pobierz-wezel", id: 5, selektor: "#a" },
        source: window.parent,
      }),
    );
    await wczekaj();
    const m = odebrane.find((x) => x.typ === "wezel" && x.id === 5);
    expect(m?.wezel.znacznik).toBe("p");
  });

  it("ignoruje polecenia nie od rodzica i o obcej wersji", async () => {
    const obcy = document.createElement("iframe");
    document.body.appendChild(obcy);
    document.body.innerHTML += '<p id="a">x</p>';
    const wyslijPolecenie = (dane: object, zrodlo: MessageEventSource | null) =>
      window.dispatchEvent(new MessageEvent("message", { data: dane, source: zrodlo }));
    wyslijPolecenie({ ns: "nexus-inspekcja", v: 1, typ: "pobierz-wezel", id: 1, selektor: "#a" }, obcy.contentWindow);
    wyslijPolecenie({ ns: "nexus-inspekcja", v: 1, typ: "pobierz-wezel", id: 2, selektor: "#a" }, null);
    wyslijPolecenie({ ns: "nexus-inspekcja", v: 2, typ: "pobierz-wezel", id: 3, selektor: "#a" }, window.parent);
    await wczekaj();
    expect(odebrane.some((m) => m.typ === "wezel")).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
