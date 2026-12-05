// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/esc-stop.test.ts
// Responsibility:   Implements esc-stop.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Esc zatrzymuje bieg agenta, ale nie wtedy, gdy klawisz należy do otwartego okna.

import { describe, expect, it } from "vitest";
import { czyZatrzymac } from "../shell/use-esc-stop";

function dokument(html: string): Document {
  const d = document.implementation.createHTMLDocument("proba");
  d.body.innerHTML = html;
  return d;
}

describe("czyZatrzymac", () => {
  it("zatrzymuje bieg przy pustym ekranie", () => {
    expect(czyZatrzymac({ key: "Escape", defaultPrevented: false }, dokument(""))).toBe(true);
  });

  it("pomija inne klawisze", () => {
    expect(czyZatrzymac({ key: "Enter", defaultPrevented: false }, dokument(""))).toBe(false);
  });

  it("pomija zdarzenie już obsłużone", () => {
    expect(czyZatrzymac({ key: "Escape", defaultPrevented: true }, dokument(""))).toBe(false);
  });

  it("oddaje klawisz otwartemu oknu dialogowemu", () => {
    expect(czyZatrzymac({ key: "Escape", defaultPrevented: false }, dokument('<div role="dialog"></div>'))).toBe(false);
  });

  it("oddaje klawisz otwartemu elementowi dialog", () => {
    expect(czyZatrzymac({ key: "Escape", defaultPrevented: false }, dokument("<dialog open></dialog>"))).toBe(false);
  });
});

describe("czyZatrzymac – fokus i obszar rozmowy", () => {
  const esc = (cel: Element | null) => ({ key: "Escape", defaultPrevented: false, target: cel });

  function ustaw(html: string) {
    const d = dokument(html);
    return { d, obszar: d.querySelector("#czat"), el: (selektor: string) => d.querySelector(selektor) };
  }

  const uklad = `
    <aside><input id="szukaj" /><div role="menu" id="menuKonta"><button id="pozycja" role="menuitem">Ustawienia</button></div></aside>
    <div id="czat">
      <div id="tresc"><p id="akapit">Odpowiedź</p></div>
      <textarea aria-label="Wiadomość do Nexusa" id="pole"></textarea>
      <button id="rozwijane" aria-expanded="true">Więcej</button>
      <ul role="listbox"><li id="opcja" role="option">A</li></ul>
    </div>
    <input id="pole-modulu" />`;

  it("zatrzymuje bieg, gdy fokus jest w polu wiadomości", () => {
    const { d, obszar, el } = ustaw(uklad);
    expect(czyZatrzymac(esc(el("#pole")), d, obszar)).toBe(true);
  });

  it("zatrzymuje bieg, gdy fokus jest na treści rozmowy albo nigdzie (kliknięcie w tekst)", () => {
    const { d, obszar, el } = ustaw(uklad);
    expect(czyZatrzymac(esc(el("#akapit")), d, obszar)).toBe(true);
    expect(czyZatrzymac(esc(d.body), d, obszar)).toBe(true);
  });

  it("nie zatrzymuje z pól input i textarea poza polem wiadomości", () => {
    const { d, obszar, el } = ustaw(uklad + '<textarea id="inne"></textarea>');
    expect(czyZatrzymac(esc(el("#szukaj")), d, obszar)).toBe(false);
    expect(czyZatrzymac(esc(el("#pole-modulu")), d, obszar)).toBe(false);
    expect(czyZatrzymac(esc(el("#inne")), d, obszar)).toBe(false);
  });

  it("nie zatrzymuje z otwartego menu, listy ani rozwijanego przycisku", () => {
    const { d, obszar, el } = ustaw(uklad);
    expect(czyZatrzymac(esc(el("#pozycja")), d, obszar)).toBe(false);
    expect(czyZatrzymac(esc(el("#opcja")), d, obszar)).toBe(false);
    expect(czyZatrzymac(esc(el("#rozwijane")), d, obszar)).toBe(false);
  });

  it("nie zatrzymuje z fokusu poza widokiem rozmowy (panel boczny, moduł)", () => {
    const { d, obszar, el } = ustaw(uklad);
    expect(czyZatrzymac(esc(el("#szukaj")), d, obszar)).toBe(false);
    expect(czyZatrzymac(esc(el("#menuKonta")), d, obszar)).toBe(false);
  });
});

describe("czyZatrzymac – dwie rozmowy obok siebie", () => {
  const esc = (cel: Element | null) => ({ key: "Escape", defaultPrevented: false, target: cel });

  function dwaPanele() {
    const d = dokument('<div id="a"><textarea aria-label="Wiadomość do Nexusa"></textarea></div><div id="b"><textarea aria-label="Wiadomość do Nexusa"></textarea></div>');
    return { d, a: d.querySelector("#a"), b: d.querySelector("#b"), poleA: d.querySelector("#a textarea"), poleB: d.querySelector("#b textarea") };
  }

  it("bez fokusu reaguje tylko panel aktywny", () => {
    const { d, a, b } = dwaPanele();
    expect(czyZatrzymac(esc(d.body), d, a, true)).toBe(true);
    expect(czyZatrzymac(esc(d.body), d, b, false)).toBe(false);
    expect(czyZatrzymac(esc(null), d, b, false)).toBe(false);
  });

  it("fokus w polu rozmowy zatrzymuje tylko tę rozmowę", () => {
    const { d, a, b, poleA } = dwaPanele();
    expect(czyZatrzymac(esc(poleA), d, a, false)).toBe(true);
    expect(czyZatrzymac(esc(poleA), d, b, true)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
