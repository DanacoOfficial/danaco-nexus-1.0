// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/__tests__/cloud-page.test.tsx
// Responsibility:   Implements cloud-page.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Chmura: podgląd na wspólnym PodgladPliku, klawiatura listy, zaznaczanie zbiorcze, ZIP, przeciąganie do rozmowy
// i edytor obrazów. PodgladPliku i edytor są atrapami: sprawdzamy, co Chmura im przekazuje.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CloudPage } from "../cloud-page";
import { TYP_PRZECIAGANIA_CHMURY, type CloudEntry } from "../api";

const wlasciwosciPodgladu = vi.fn();
const wlasciwosciEdytora = vi.fn();

vi.mock("../../../components/preview/preview-file", () => ({
  PodgladPliku: (props: Record<string, unknown>) => {
    wlasciwosciPodgladu(props);
    return (
      <section aria-label="Atrapa podglądu">
        <button type="button" onClick={() => (props.naZamknij as () => void)()}>
          Zamknij podgląd
        </button>
      </section>
    );
  },
}));

vi.mock("../editing-image-cloud", async (oryginal) => ({
  ...(await oryginal<typeof import("../editing-image-cloud")>()),
  default: (props: Record<string, unknown>) => {
    wlasciwosciEdytora(props);
    return <p>Atrapa edytora obrazu</p>;
  },
}));

function wpis(nazwa: string, mime: string | null, rodzaj: "file" | "folder" = "file"): CloudEntry {
  return {
    path: `/${nazwa}`,
    name: nazwa,
    type: rodzaj,
    size: rodzaj === "file" ? 12 : null,
    modified: "2026-09-01T10:00:00+02:00",
    mime,
    etag: "e",
    fileid: 1,
    favorite: false,
    permissions: "",
    has_preview: false,
    shared_link: false,
    shared: false,
  };
}

const WPISY = [wpis("Dokumenty", null, "folder"), wpis("notatka.md", "text/markdown"), wpis("zdjecie.png", "image/png"), wpis("skrypt.py", "text/x-python")];
const wywolania: { url: string; init?: RequestInit }[] = [];

function atrapaSerwera() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      wywolania.push({ url, init });
      const json = (dane: unknown, status = 200) => new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });
      if (url.startsWith("/api/cloud/list")) return json({ path: "/", folder: null, entries: WPISY });
      if (url.startsWith("/api/cloud/space")) return json({ used: 1, available: 2 });
      if (url.startsWith("/api/cloud/delete")) return json({ deleted: 1 });
      if (url.startsWith("/api/cloud/zip")) return new Response(new Blob(["PK"]), { status: 200 });
      return json([]);
    }),
  );
}

async function otworzChmure() {
  render(<CloudPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />);
  await screen.findByText("notatka.md");
}

const wiersz = (nazwa: string) => screen.getByRole("row", { name: new RegExp(nazwa) });

beforeEach(() => {
  wywolania.length = 0;
  wlasciwosciPodgladu.mockClear();
  wlasciwosciEdytora.mockClear();
  atrapaSerwera();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Chmura: podgląd", () => {
  it("otwiera plik we wspólnym podglądzie ze źródłem „chmura”, ścieżką i typem", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: /^notatka\.md/ }));
    await screen.findByRole("dialog", { name: "Podgląd: notatka.md" });
    const props = wlasciwosciPodgladu.mock.calls.at(-1)?.[0];
    expect(props).toMatchObject({
      zrodlo: { rodzaj: "chmura", kontekst: "/notatka.md" },
      sciezka: "/notatka.md",
      nazwa: "notatka.md",
      mime: "text/markdown",
    });
    expect(props.naPoprawZNexusem).toBeUndefined();
  });

  it("zamyka podgląd przyciskiem podglądu i klawiszem Esc", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: /^skrypt\.py/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Zamknij podgląd" }));
    expect(screen.queryByRole("dialog", { name: /Podgląd/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^skrypt\.py/ }));
    const okno = await screen.findByRole("dialog", { name: "Podgląd: skrypt.py" });
    fireEvent.keyDown(okno, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Podgląd/ })).toBeNull());
  });

  it("obraz PNG ma „Edytuj obraz”, a edytor dostaje plik bez zlecenia poprawy z Nexusem", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: /^zdjecie\.png/ }));
    await screen.findByRole("dialog", { name: "Podgląd: zdjecie.png" });
    fireEvent.click(screen.getByRole("button", { name: "Edytuj obraz" }));
    await screen.findByText("Atrapa edytora obrazu");
    const props = wlasciwosciEdytora.mock.calls.at(-1)?.[0];
    expect(props.entry).toMatchObject({ path: "/zdjecie.png", mime: "image/png" });
    expect(props.naPoprawZNexusem).toBeUndefined();
  });

  it("Esc w edytorze obrazu nie zamyka nakładki (o niezapisane zmiany pyta sam edytor)", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: /^zdjecie\.png/ }));
    await screen.findByRole("dialog", { name: "Podgląd: zdjecie.png" });
    fireEvent.click(screen.getByRole("button", { name: "Edytuj obraz" }));
    await screen.findByText("Atrapa edytora obrazu");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.getByText("Atrapa edytora obrazu")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: /Podgląd/ })).toBeNull();
  });

  it("tekst nie ma przycisku edycji obrazu", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: /^notatka\.md/ }));
    await screen.findByRole("dialog", { name: "Podgląd: notatka.md" });
    expect(screen.queryByRole("button", { name: "Edytuj obraz" })).toBeNull();
  });

  it("menu wiersza obrazu ma „Edytuj obraz” i otwiera od razu edytor", async () => {
    await otworzChmure();
    fireEvent.click(screen.getByRole("button", { name: "Działania: zdjecie.png" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Edytuj obraz/ }));
    await screen.findByText("Atrapa edytora obrazu");
  });
});

describe("Chmura: klawiatura listy", () => {
  it("strzałki przenoszą fokus między wierszami, Enter otwiera plik", async () => {
    await otworzChmure();
    const pierwszy = wiersz("Dokumenty");
    pierwszy.focus();
    fireEvent.keyDown(pierwszy, { key: "ArrowDown" });
    expect(document.activeElement).toBe(wiersz("notatka.md"));
    expect(wiersz("notatka.md").getAttribute("tabindex")).toBe("0");
    expect(pierwszy.getAttribute("tabindex")).toBe("-1");
    fireEvent.keyDown(wiersz("notatka.md"), { key: "Enter" });
    await screen.findByRole("dialog", { name: "Podgląd: notatka.md" });
  });

  it("F2 otwiera okno zmiany nazwy (nie window.prompt)", async () => {
    const prompt = vi.spyOn(window, "prompt");
    await otworzChmure();
    const el = wiersz("skrypt.py");
    el.focus();
    fireEvent.keyDown(el, { key: "F2" });
    const okno = await screen.findByRole("dialog", { name: "Zmień nazwę" });
    expect((within(okno).getByLabelText("Nazwa") as HTMLInputElement).value).toBe("skrypt.py");
    expect(prompt).not.toHaveBeenCalled();
  });

  it("Delete pyta o potwierdzenie i dopiero po nim usuwa", async () => {
    await otworzChmure();
    const el = wiersz("skrypt.py");
    el.focus();
    fireEvent.keyDown(el, { key: "Delete" });
    const okno = await screen.findByRole("dialog", { name: "Przenieść do kosza?" });
    expect(wywolania.some((w) => w.url.startsWith("/api/cloud/delete"))).toBe(false);
    fireEvent.click(within(okno).getByRole("button", { name: "Przenieś do kosza" }));
    await waitFor(() => expect(wywolania.some((w) => w.url.startsWith("/api/cloud/delete"))).toBe(true));
    const zadanie = wywolania.find((w) => w.url.startsWith("/api/cloud/delete"));
    expect(JSON.parse(String(zadanie?.init?.body))).toEqual({ paths: ["/skrypt.py"] });
  });

  it("Spacja zaznacza wiersz, a Ctrl+A zaznacza wszystkie", async () => {
    await otworzChmure();
    const el = wiersz("notatka.md");
    el.focus();
    fireEvent.keyDown(el, { key: " " });
    expect(screen.getByText("Zaznaczono: 1")).toBeTruthy();
    fireEvent.keyDown(el, { key: "a", ctrlKey: true });
    expect(screen.getByText(`Zaznaczono: ${WPISY.length}`)).toBeTruthy();
  });
});

describe("Chmura: działania zbiorcze", () => {
  it("usuwa zbiorczo zaznaczone pliki jednym żądaniem", async () => {
    await otworzChmure();
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Zaznacz notatka.md" })[0]!);
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Zaznacz skrypt.py" })[0]!);
    const pasek = screen.getByRole("toolbar", { name: "Działania na zaznaczonych" });
    fireEvent.click(within(pasek).getByRole("button", { name: /Usuń/ }));
    const okno = await screen.findByRole("dialog", { name: "Przenieść do kosza?" });
    fireEvent.click(within(okno).getByRole("button", { name: "Przenieś do kosza" }));
    await waitFor(() => expect(wywolania.some((w) => w.url.startsWith("/api/cloud/delete"))).toBe(true));
    const zadanie = wywolania.find((w) => w.url.startsWith("/api/cloud/delete"));
    expect(JSON.parse(String(zadanie?.init?.body)).paths.sort()).toEqual(["/notatka.md", "/skrypt.py"]);
  });

  it("pobiera zaznaczone jako ZIP", async () => {
    const utworz = vi.fn(() => "blob:zip");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: utworz, revokeObjectURL: vi.fn() }));
    const klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    await otworzChmure();
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Zaznacz zdjecie.png" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Pobierz ZIP/ }));
    await waitFor(() => expect(klik).toHaveBeenCalled());
    const zadanie = wywolania.find((w) => w.url === "/api/cloud/zip");
    expect(zadanie?.init?.method).toBe("POST");
    expect(JSON.parse(String(zadanie?.init?.body))).toEqual({ paths: ["/zdjecie.png"] });
    klik.mockRestore();
  });

  it("przeciągany wiersz niesie ścieżki w typie x-nexus-chmura (dla rozmowy)", async () => {
    await otworzChmure();
    const dane: Record<string, string> = {};
    const dataTransfer = { setData: (typ: string, wartosc: string) => (dane[typ] = wartosc), effectAllowed: "" };
    fireEvent.dragStart(wiersz("notatka.md"), { dataTransfer });
    expect(TYP_PRZECIAGANIA_CHMURY).toBe("application/x-nexus-chmura");
    expect(JSON.parse(dane[TYP_PRZECIAGANIA_CHMURY]!)).toEqual({ paths: ["/notatka.md"] });
    // Zaznaczone wiersze jadą razem.
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Zaznacz notatka.md" })[0]!);
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Zaznacz skrypt.py" })[0]!);
    fireEvent.dragStart(wiersz("skrypt.py"), { dataTransfer });
    expect(JSON.parse(dane[TYP_PRZECIAGANIA_CHMURY]!).paths.sort()).toEqual(["/notatka.md", "/skrypt.py"]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
