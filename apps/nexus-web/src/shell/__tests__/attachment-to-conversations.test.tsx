// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/attachment-to-conversations.test.tsx
// Responsibility:   Implements attachment-to-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zrzut i wycinek z panelu podglądu trafiają do rozmowy jako obraz: powłoka wgrywa go przez POST /api/files
// i dodaje kartę pliku do pola wiadomości; błąd wgrania nie gubi tekstu.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setDeviceToken } from "../../api";
import type { Route } from "../route";
import { wyczyscWersje } from "../../components/versions-work";
import { nazwaWycinkaElementu, nazwaZrzutuPodgladu, zalacznikZDolaczenia } from "../attachment-to-conversations";

vi.mock("../../modules/registry", async () => {
  const { useOtwieraniePaneli } = await import("../panels/context-panels");
  const Sonda = () => {
    const okno = useOtwieraniePaneli();
    const blob = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
    return (
      <div>
        <h2>Sonda modułu</h2>
        <button type="button" onClick={() => okno?.dolaczDoRozmowy("Zrzut ekranu podglądu", undefined, { nazwa: "zrzut-podgladu-20260930-101500.png", mime: "image/png", blob: blob() })}>
          sonda-z-obrazem
        </button>
        <button type="button" onClick={() => okno?.dolaczDoRozmowy("Sam tekst")}>
          sonda-sam-tekst
        </button>
      </div>
    );
  };
  const ikona = () => null;
  const MODULES = [{ id: "sonda", label: "Sonda", description: "Moduł próbny", icon: ikona, order: 1, Page: Sonda }];
  return { MODULES, findModule: (id: string | null) => MODULES.find((m) => m.id === id) };
});

vi.mock("../../voice/player", () => ({ unlockAudio: vi.fn() }));

const { Workspace } = await import("../workspace");

const json = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });

const wgrania: { adres: string; nazwa: string; conversationId: FormDataEntryValue | null; typ: string }[] = [];
let odpowiedzWgrania: { status: number; body: unknown } = { status: 200, body: {} };

class FakeXHR {
  status = 0;
  responseText = "";
  upload = { onprogress: null as unknown };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  private adres = "";
  open(_metoda: string, adres: string) {
    this.adres = adres;
  }
  setRequestHeader() {}
  abort() {}
  send(form: FormData) {
    const plik = form.get("file") as File;
    wgrania.push({ adres: this.adres, nazwa: plik.name, conversationId: form.get("conversation_id"), typ: plik.type });
    this.status = odpowiedzWgrania.status;
    this.responseText = JSON.stringify(odpowiedzWgrania.body);
    queueMicrotask(() => this.onload?.());
  }
}

const LISTA = [{ id: "B", title: "Notatki", updated_at: "2026-09-30T07:00:00Z", active: false }];

beforeEach(() => {
  wyczyscWersje();
  setDeviceToken(null);
  wgrania.length = 0;
  odpowiedzWgrania = { status: 200, body: { id: "obraz-1", name: "zrzut-podgladu-20260930-101500.png", mime: "image/png", size: 4 } };
  localStorage.clear();
  localStorage.setItem("nexus:co-tu-jest", "1");
  localStorage.setItem(
    "nexus-uklad-paneli:v1",
    JSON.stringify({ panele: [{ rodzaj: "modul", modul: "sonda" }, { rodzaj: "rozmowa", id: "B" }], proporcja: 0.5, aktywny: 0 }),
  );
  (window as { innerWidth: number }).innerWidth = 1440;
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string) => {
      if (adres === "/api/conversations") return json(LISTA);
      if (adres === "/api/conversations/B") return json({ id: "B", title: "Notatki", files: [], active_run: null, turns: [] });
      if (adres.startsWith("/api/voice/config")) return json({ available: false, voices: [], default_voice: "" });
      if (adres.includes("tasks")) return json([]);
      return json({});
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const trasa: Route = { view: "module", moduleId: "sonda" };

function otworz() {
  render(<Workspace username="Anna" cloudUrl="" route={trasa} navigate={vi.fn()} onLoggedOut={() => undefined} />);
}

describe("dolaczDoRozmowy z załącznikiem", () => {
  it("wgrywa obraz przez POST /api/files bez rozmowy i dodaje kartę pliku obok tekstu", async () => {
    otworz();
    fireEvent.click(await screen.findByRole("button", { name: "sonda-z-obrazem" }));
    const prawyPanel = screen.getByRole("region", { name: /Panel prawy/ });
    const pole = (await within(prawyPanel).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    await waitFor(() => expect(pole.value).toBe("Zrzut ekranu podglądu"));
    await waitFor(() => expect(within(prawyPanel).getByText("zrzut-podgladu-20260930-101500.png")).toBeTruthy());
    expect(wgrania).toEqual([{ adres: "/api/files", nazwa: "zrzut-podgladu-20260930-101500.png", conversationId: null, typ: "image/png" }]);
  });

  it("bez załącznika nie wgrywa niczego", async () => {
    otworz();
    fireEvent.click(await screen.findByRole("button", { name: "sonda-sam-tekst" }));
    const prawyPanel = screen.getByRole("region", { name: /Panel prawy/ });
    const pole = (await within(prawyPanel).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    await waitFor(() => expect(pole.value).toBe("Sam tekst"));
    expect(wgrania).toHaveLength(0);
  });

  it("błąd wgrania: czytelny komunikat, tekst zostaje w polu", async () => {
    odpowiedzWgrania = { status: 413, body: { detail: "Plik jest za duży." } };
    otworz();
    fireEvent.click(await screen.findByRole("button", { name: "sonda-z-obrazem" }));
    const prawyPanel = screen.getByRole("region", { name: /Panel prawy/ });
    const pole = (await within(prawyPanel).findByLabelText("Wiadomość do Nexusa")) as HTMLTextAreaElement;
    await waitFor(() => expect(pole.value).toBe("Zrzut ekranu podglądu"));
    expect(await screen.findByText(/Nie udało się dołączyć obrazu do rozmowy \(Plik jest za duży\.\)/)).toBeTruthy();
    expect(within(prawyPanel).queryByText("zrzut-podgladu-20260930-101500.png")).toBeNull();
  });
});

describe("nazwy i załącznik z narzędzi inspekcji", () => {
  it("nazwa zrzutu podglądu ma datę i godzinę", () => {
    expect(nazwaZrzutuPodgladu(new Date(2026, 8, 30, 9, 5, 7))).toBe("zrzut-podgladu-20260930-090507.png");
  });

  it("nazwa wycinka to skrót selektora", () => {
    expect(nazwaWycinkaElementu("main > section.hero:nth-of-type(2) h1")).toBe("element-main-section-hero-nth-of-type-2-h1.png");
    expect(nazwaWycinkaElementu("###")).toBe("element-wycinek.png");
  });

  it("zalacznikZDolaczenia: bez zrzutu brak załącznika, z selektorem – wycinek, bez selektora – zrzut podglądu", () => {
    const blob = new Blob(["x"], { type: "image/png" });
    expect(zalacznikZDolaczenia({ opis: "Popraw ten element", selektor: "h1" })).toBeUndefined();
    expect(zalacznikZDolaczenia({ opis: "Popraw ten element", selektor: "h1", zrzut: blob })).toEqual({ nazwa: "element-h1.png", mime: "image/png", blob });
    expect(zalacznikZDolaczenia({ opis: "Zrzut ekranu podglądu", zrzut: blob }, new Date(2026, 8, 30, 1, 2, 3))?.nazwa).toBe("zrzut-podgladu-20260930-010203.png");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
