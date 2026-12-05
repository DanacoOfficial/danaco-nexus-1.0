// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/mail-sanitize.test.ts
// Responsibility:   Implements mail-sanitize.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Sanitizer poczty bez polegania na CSP: każde odwołanie do zasobu zdalnego znika z treści
// i jest liczone jako zablokowane. Przypadki 1–5 to sonda audytu (02-sonda-sanitizer-poczty),
// dalej odmiany tych samych dróg: napis w @import, ucieczki podwójne, komentarze, multimedia.

import { describe, expect, it } from "vitest";
import { sanitizeEmailHtml } from "../modules/mail/sanitize";

const OPCJE = {
  showImages: false,
  cidUrl: () => null,
  proxyUrl: (adres: string) => `/api/poczta/obraz?u=${encodeURIComponent(adres)}`,
};

const ZDALNE: Record<string, string> = {
  "img zdalny (kontrola)": '<img src="https://tracker.example/p.gif">',
  "style url() (kontrola)": '<div style="background:url(https://tracker.example/a.png)">x</div>',
  "style @import bez url()": '<style>@import "https://tracker.example/t.css";</style><p>Treść</p>',
  "style image-set() z napisem": "<div style=\"background-image:image-set('https://tracker.example/b.png' 1x)\">x</div>",
  "style ucieczka CSS \\75 rl(": '<div style="background-image:\\75 rl(https://tracker.example/c.png)">x</div>',
  "@import url() w elemencie style": '<style>@import url("https://tracker.example/u.css") screen;</style><p>x</p>',
  "-webkit-image-set w regule": "<style>.x{background:-webkit-image-set(url(https://tracker.example/w.png) 1x)}</style>",
  "cross-fade i image()": "<div style=\"background:cross-fade(url(https://tracker.example/f.png), image('https://tracker.example/g.png'))\">x</div>",
  "ucieczka podwójna \\5c 75rl(": '<div style="background:\\5c 75rl(https://tracker.example/d.png)">x</div>',
  "ucieczka w nazwie funkcji \\69 mage-set": "<div style=\"background:\\69 mage-set('https://tracker.example/i.png' 1x)\">x</div>",
  "komentarz w środku": '<style>.x{background:url(/**/https://tracker.example/k.png)}</style>',
  "url niedomknięty na końcu": '<div style="background:url(https://tracker.example/n.png">x</div>',
  "adres względem protokołu": '<div style="background:url(//tracker.example/r.png)">x</div>',
  "@font-face z czcionką zdalną": "<style>@font-face{font-family:X;src:url(https://tracker.example/x.woff2)}</style>",
  "wideo z plakatem i źródłem": '<video poster="https://tracker.example/v.png"><source src="https://tracker.example/v.mp4"></video>',
  "dźwięk ze źródłem": '<audio src="https://tracker.example/s.mp3"></audio>',
  "tło atrybutem": '<table background="https://tracker.example/t.png"><tr><td>x</td></tr></table>',
};

describe("sanitizer poczty: zasoby zdalne", () => {
  for (const [nazwa, html] of Object.entries(ZDALNE)) {
    it(`usuwa i liczy: ${nazwa}`, () => {
      const wynik = sanitizeEmailHtml(html, OPCJE);
      expect(wynik.html).not.toContain("tracker.example");
      expect(wynik.blockedImages).toBeGreaterThanOrEqual(1);
    });
  }

  it("zostawia obrazy data: w CSS i w img, a zwykły styl bez zmian", () => {
    const wynik = sanitizeEmailHtml(
      '<p style="color:#123456;background:url(data:image/png;base64,AAAA)">x</p><img src="data:image/png;base64,BBBB">',
      OPCJE,
    );
    expect(wynik.html).toContain("color:#123456");
    expect(wynik.html).toContain("url(data:image/png;base64,AAAA)");
    expect(wynik.html).toContain('src="data:image/png;base64,BBBB"');
    expect(wynik.blockedImages).toBe(0);
  });

  it("odkodowana ucieczka nie zamyka elementu style i nie wstawia znacznika", () => {
    const wynik = sanitizeEmailHtml(
      '<style>p{content:"\\3c /style\\3e \\3c img src=x onerror=alert(1)\\3e"}</style><p>Treść</p>',
      OPCJE,
    );
    const kontener = document.createElement("div");
    kontener.innerHTML = wynik.html;
    expect(kontener.querySelector("img")).toBeNull();
    expect(kontener.querySelectorAll("style")).toHaveLength(1);
    expect(kontener.querySelector("p")?.textContent).toBe("Treść");
  });

  it("po zgodzie obraz img idzie przez proxy, a zdalny CSS dalej znika", () => {
    const wynik = sanitizeEmailHtml(
      '<img src="https://example.org/a.png"><div style="background:url(https://tracker.example/a.png)">x</div>',
      { ...OPCJE, showImages: true },
    );
    expect(wynik.html).toContain(`/api/poczta/obraz?u=${encodeURIComponent("https://example.org/a.png")}`);
    expect(wynik.html).not.toContain("tracker.example");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
