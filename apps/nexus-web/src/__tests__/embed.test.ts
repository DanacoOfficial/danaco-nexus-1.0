// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/embed.test.ts
// Responsibility:   Implements embed.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from "vitest";
import type { AssistantTurn, UserTurn } from "../api";
import {
  allowedParentOrigin,
  assistantText,
  composeMessage,
  CONTEXT_TEXT_LIMIT,
  dataUrlToFile,
  formatContext,
  fromParent,
  parseOrigins,
  parseParentMessage,
  plainText,
  postToParent,
  splitContext,
} from "../shell/embed";
import { displayTurn } from "../shell/turn-display";

const TOKEN = "nxd_" + "a".repeat(43);
const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("parseParentMessage", () => {
  it("przyjmuje poprawny klucz urządzenia i odrzuca inne", () => {
    expect(parseParentMessage({ type: "nexus:auth", token: TOKEN })).toEqual({ type: "nexus:auth", token: TOKEN });
    expect(parseParentMessage({ type: "nexus:auth", token: "abc" })).toBeNull();
    expect(parseParentMessage({ type: "nexus:auth", token: "nxd_krotki" })).toBeNull();
    expect(parseParentMessage({ type: "nexus:auth", token: `${TOKEN}"<x>` })).toBeNull();
  });

  it("normalizuje kontekst strony i ekranu", () => {
    const parsed = parseParentMessage({
      type: "nexus:context",
      context: { kind: "page", title: " Opinie\n gości ", url: "https://booking.com/x y", text: "Treść", image: PNG, extra: 1 },
    });
    expect(parsed).toEqual({
      type: "nexus:context",
      context: { kind: "page", title: "Opinie gości", url: "https://booking.com/xy", text: "Treść", image: PNG },
    });
    expect(parseParentMessage({ type: "nexus:context", context: null })).toEqual({ type: "nexus:context", context: null });
    expect(parseParentMessage({ type: "nexus:context", context: { kind: "okno", title: "", url: "", text: "" } })).toBeNull();
  });

  it("odrzuca obraz, który nie jest obrazem data URL, i skraca długi tekst", () => {
    const parsed = parseParentMessage({
      type: "nexus:context",
      context: { kind: "screen", title: "Excel", url: "", text: "x".repeat(CONTEXT_TEXT_LIMIT + 50), image: "javascript:alert(1)" },
    });
    expect(parsed?.type).toBe("nexus:context");
    const context = parsed && parsed.type === "nexus:context" ? parsed.context : null;
    expect(context?.image).toBeUndefined();
    expect(context?.text.length).toBeLessThan(CONTEXT_TEXT_LIMIT + 40);
    expect(context?.text.endsWith("[…treść skrócona]")).toBe(true);
  });

  it("obsługuje prompt i pomija nieznane komunikaty", () => {
    expect(parseParentMessage({ type: "nexus:prompt", text: "Streść stronę", send: true })).toEqual({
      type: "nexus:prompt",
      text: "Streść stronę",
      send: true,
    });
    expect(parseParentMessage({ type: "nexus:prompt", text: "Szkic" })).toEqual({ type: "nexus:prompt", text: "Szkic", send: false });
    expect(parseParentMessage({ type: "nexus:prompt", text: "   " })).toBeNull();
    expect(parseParentMessage({ type: "inny" })).toBeNull();
    expect(parseParentMessage("nexus:auth")).toBeNull();
    expect(parseParentMessage(null)).toBeNull();
  });
});

describe("blok kontekstu", () => {
  const context = { kind: "page" as const, title: "Opinie gości", url: "https://booking.com/opinie", text: "Hałas w nocy." };

  it("ma format z umowy i poprzedza pytanie", () => {
    expect(formatContext(context)).toBe("[Kontekst: page „Opinie gości” https://booking.com/opinie]\nHałas w nocy.");
    expect(composeMessage("Odpowiedz uprzejmie", context)).toBe(
      "[Kontekst: page „Opinie gości” https://booking.com/opinie]\nHałas w nocy.\n\nOdpowiedz uprzejmie",
    );
    expect(composeMessage("Samo pytanie", null)).toBe("Samo pytanie");
    expect(formatContext({ kind: "screen", title: "Excel", url: "", text: "" })).toBe("[Kontekst: screen „Excel”]");
  });

  it("wiadomość z kontekstem wyświetla nagłówek i pytanie", () => {
    const message = composeMessage("Odpowiedz uprzejmie", { ...context, text: "Akapit 1\n\nAkapit 2" });
    expect(splitContext(message)).toEqual({
      header: "Kontekst: page „Opinie gości” https://booking.com/opinie",
      question: "Odpowiedz uprzejmie",
    });
    expect(splitContext("Zwykła wiadomość")).toEqual({ header: null, question: "Zwykła wiadomość" });
    const turn: UserTurn = { type: "user", id: 1, text: message, files: [], created_at: "" };
    expect(displayTurn(turn).text).toBe("[Kontekst: page „Opinie gości” https://booking.com/opinie]\n\nOdpowiedz uprzejmie");
  });
});

describe("pomocnicze", () => {
  it("zamienia obraz data URL na plik", async () => {
    const file = dataUrlToFile("data:image/jpeg;base64,/9j/4AAQ", "zrzut-ekranu");
    expect(file?.name).toBe("zrzut-ekranu.jpg");
    expect(file?.type).toBe("image/jpeg");
    expect(file?.size).toBe(6);
    expect(dataUrlToFile("data:text/html;base64,PGI+", "x")).toBeNull();
  });

  it("wyciąga sam tekst odpowiedzi", () => {
    const turn: AssistantTurn = {
      type: "assistant",
      run_id: "r",
      status: "done",
      error: "",
      created_at: "",
      items: [
        { kind: "thinking", text: "myślę" },
        { kind: "text", text: " Dzień dobry! " },
        { kind: "tool", tool_use_id: "t", name: "x", status: "done", summary: "", files: [] },
        { kind: "text", text: "Pozdrawiam" },
      ],
    };
    expect(assistantText(turn)).toBe("Dzień dobry!\n\nPozdrawiam");
  });

  it("zamienia Markdown odpowiedzi na zwykły tekst do wstawienia", () => {
    expect(plainText("## Odpowiedź\n\nDziękujemy za **ciepłe** słowa i *uwagi*.\n\n* śniadania\n* `cisza nocna`\n\n[Strona](https://x.pl)")).toBe(
      "Odpowiedź\n\nDziękujemy za ciepłe słowa i uwagi.\n\n- śniadania\n- cisza nocna\n\nStrona (https://x.pl)",
    );
    expect(plainText("Cena 2*3*4 zł")).toBe("Cena 2*3*4 zł");
  });

});

describe("pochodzenie rodzica panelu (fromParent, postToParent)", () => {
  const STALE_ID = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
  const NEXUS = "https://danaco-nexus.pl";

  /** Panel w ramce: okno z rodzicem (atrapa) i opcjonalną listą location.ancestorOrigins. */
  function ramka(ancestorOrigins?: string[]) {
    const parent = { postMessage: vi.fn() };
    const win = { parent, location: { origin: NEXUS, ancestorOrigins } } as unknown as Window;
    return { parent, win };
  }
  function oknoGlowne() {
    const win = { postMessage: vi.fn(), location: { origin: NEXUS } } as unknown as Window & { parent: Window };
    win.parent = win;
    return win;
  }
  const od = (source: unknown, origin: string, data: unknown = { type: "nexus:auth" }) =>
    new MessageEvent("message", { source: source as MessageEventSource | null, origin, data });

  it("strona WWW, która osadziła panel, nie jest jego rodzicem", () => {
    const { parent, win } = ramka();
    expect(fromParent(od(parent, "https://obca-strona.example"), win)).toBe(false);
    expect(fromParent(od(parent, "https://obca-strona.example"), win, [STALE_ID])).toBe(false);
  });

  it("rozszerzenie o stałym identyfikatorze z konfiguracji budowy jest rodzicem, inne rozszerzenie nie", () => {
    const { parent, win } = ramka();
    expect(fromParent(od(parent, STALE_ID), win, [STALE_ID])).toBe(true);
    expect(fromParent(od(parent, "chrome-extension://inneinneinneinneinneinneinneinne"), win, [STALE_ID])).toBe(false);
  });

  it("bez listy w konfiguracji budowy rodzicem może być dowolne rozszerzenie, ale nie strona WWW", () => {
    const { parent, win } = ramka();
    expect(fromParent(od(parent, "chrome-extension://lfendcglhglhmgmfddadfjmpejdfagmd"), win, [])).toBe(true);
    expect(fromParent(od(parent, "safari-web-extension://1a2b3c"), win, [])).toBe(true);
    expect(fromParent(od(parent, "https://danaco-nexus.pl"), win, [])).toBe(false);
    expect(fromParent(od(parent, "chrome-extension://"), win, [])).toBe(false);
  });

  it("pochodzenie „null” odrzuca, nawet od okna rodzica", () => {
    const { parent, win } = ramka();
    expect(fromParent(od(parent, "null"), win)).toBe(false);
    expect(fromParent(od(parent, "null"), win, [STALE_ID])).toBe(false);
    expect(fromParent(od(parent, ""), win)).toBe(false);
  });

  it("w ramce odrzuca komunikat spoza okna rodzica", () => {
    const { win } = ramka();
    expect(fromParent(od(null, STALE_ID), win, [STALE_ID])).toBe(false);
    expect(fromParent(od({}, STALE_ID), win, [STALE_ID])).toBe(false);
  });

  it("okno główne (WebView, Nexus Desktop): aplikacja natywna i skrypt aplikacji w tym samym oknie", () => {
    const win = oknoGlowne();
    expect(fromParent(od(null, ""), win)).toBe(true);
    // Preload Nexus Desktop i mostek Androida: window.postMessage(komunikat, location.origin).
    expect(fromParent(od(win, NEXUS), win)).toBe(true);
    expect(fromParent(od(win, "https://obca-strona.example"), win)).toBe(false);
    // Okno, które otworzyło panel (window.open) albo inne okno — nie.
    expect(fromParent(od({}, NEXUS), win)).toBe(false);
  });

  it("gotowość wysyła na pochodzenie rodzica z ancestorOrigins, potem na zapamiętane — nigdy na „*”", () => {
    const { parent, win } = ramka(["chrome-extension://lfendcglhglhmgmfddadfjmpejdfagmd", "https://booking.com"]);
    postToParent({ type: "nexus:ready" }, win, []);
    expect(parent.postMessage).toHaveBeenCalledWith(
      { type: "nexus:ready" },
      "chrome-extension://lfendcglhglhmgmfddadfjmpejdfagmd",
    );
    expect(fromParent(od(parent, "chrome-extension://lfendcglhglhmgmfddadfjmpejdfagmd"), win, [])).toBe(true);
    postToParent({ type: "nexus:insert", text: "Tekst" }, win, []);
    expect(parent.postMessage).toHaveBeenLastCalledWith(
      { type: "nexus:insert", text: "Tekst" },
      "chrome-extension://lfendcglhglhmgmfddadfjmpejdfagmd",
    );
    expect(parent.postMessage.mock.calls.every(([, cel]) => cel !== "*")).toBe(true);
  });

  it("rodzic spoza dozwolonych w ancestorOrigins nie dostaje nic", () => {
    const { parent, win } = ramka(["https://obca-strona.example"]);
    postToParent({ type: "nexus:ready" }, win, []);
    postToParent({ type: "nexus:copy", text: "Tekst" }, win, []);
    postToParent({ type: "nexus:ready" }, win, [STALE_ID]);
    expect(parent.postMessage).not.toHaveBeenCalled();
  });

  it("bez ancestorOrigins wysyła na każde pochodzenie z konfiguracji budowy, a bez niej nic", () => {
    const zKonfiguracja = ramka();
    postToParent({ type: "nexus:ready" }, zKonfiguracja.win, [STALE_ID, "moz-extension://1234"]);
    expect(zKonfiguracja.parent.postMessage.mock.calls.map(([, cel]) => cel)).toEqual([STALE_ID, "moz-extension://1234"]);

    const bezKonfiguracji = ramka();
    postToParent({ type: "nexus:ready" }, bezKonfiguracji.win, []);
    expect(bezKonfiguracji.parent.postMessage).not.toHaveBeenCalled();
  });

  it("okno główne wysyła na własne pochodzenie (odbiera skrypt aplikacji)", () => {
    const win = oknoGlowne();
    postToParent({ type: "nexus:copy", text: "Tekst" }, win);
    expect(win.postMessage).toHaveBeenCalledWith({ type: "nexus:copy", text: "Tekst" }, NEXUS);
  });

  it("lista z konfiguracji budowy: przecinki i odstępy, bez ukośnika na końcu, małymi literami", () => {
    expect(parseOrigins(` ${STALE_ID}/, moz-extension://ABC  safari-web-extension://x `)).toEqual([
      STALE_ID,
      "moz-extension://abc",
      "safari-web-extension://x",
    ]);
    expect(parseOrigins(undefined)).toEqual([]);
    expect(allowedParentOrigin(STALE_ID.toUpperCase(), [STALE_ID])).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
