// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/card-file-panel.test.tsx
// Responsibility:   Implements card-file-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileInfo } from "../../api";
import { DostawcaPaneli, zawartoscPlikuRozmowy, type OtwieraniePaneli } from "../../shell/panels/context-panels";
import { canPreview, FileCard } from "../file-card";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const plik = (nazwa: string, mime: string): FileInfo => ({ id: "id-" + nazwa, name: nazwa, mime, size: 2048 });

function panele(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

function ustawSzerokosc(px: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: px });
}

beforeEach(() => ustawSzerokosc(1440));

describe("canPreview", () => {
  it.each([
    ["a.txt", "text/plain", true],
    ["a.md", "text/markdown", true],
    ["a.json", "application/json", true],
    ["a.html", "text/html", true],
    ["a.png", "image/png", true],
    ["a.pdf", "application/pdf", true],
    ["a.mp3", "audio/mpeg", true],
    ["a.mp4", "video/mp4", true],
    ["a.svg", "image/svg+xml", false],
    ["a.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", false],
    ["a.zip", "application/zip", false],
  ])("%s (%s) -> %s", (nazwa, mime, oczekiwane) => {
    expect(canPreview(plik(nazwa, mime))).toBe(oczekiwane);
  });
});

describe("FileCard w oknie roboczym", () => {
  it("kliknięcie karty od 1024 px otwiera plik w panelu obok", () => {
    const k = panele();
    const naPodglad = vi.fn();
    const f = plik("raport.md", "text/markdown");
    render(
      <DostawcaPaneli value={k}>
        <FileCard file={f} onPreview={naPodglad} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByText("raport.md"));
    expect(k.otworzObok).toHaveBeenCalledWith(zawartoscPlikuRozmowy(f));
    expect(naPodglad).not.toHaveBeenCalled();
  });

  it("przycisk Podgląd też otwiera panel", () => {
    const k = panele();
    const f = plik("a.txt", "text/plain");
    render(
      <DostawcaPaneli value={k}>
        <FileCard file={f} onPreview={vi.fn()} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Podgląd" }));
    expect(k.otworzObok).toHaveBeenCalledWith(zawartoscPlikuRozmowy(f));
  });

  it("poniżej 1024 px zostaje okno nakładkowe", () => {
    ustawSzerokosc(1023);
    const k = panele();
    const naPodglad = vi.fn();
    const f = plik("a.txt", "text/plain");
    render(
      <DostawcaPaneli value={k}>
        <FileCard file={f} onPreview={naPodglad} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByText("a.txt"));
    expect(naPodglad).toHaveBeenCalledWith(f);
    expect(k.otworzObok).not.toHaveBeenCalled();
  });

  it("pliku bez podglądu nie otwiera w panelu, tylko pobiera", () => {
    const k = panele();
    const okno = vi.spyOn(window, "open").mockReturnValue(null);
    render(
      <DostawcaPaneli value={k}>
        <FileCard file={plik("a.zip", "application/zip")} onPreview={vi.fn()} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByText("a.zip"));
    expect(k.otworzObok).not.toHaveBeenCalled();
    expect(okno).toHaveBeenCalled();
  });
});

describe("FileCard poza oknem roboczym", () => {
  it("bez dostawcy paneli używa okna nakładkowego", () => {
    const naPodglad = vi.fn();
    const f = plik("a.txt", "text/plain");
    render(<FileCard file={f} onPreview={naPodglad} />);
    fireEvent.click(screen.getByText("a.txt"));
    expect(naPodglad).toHaveBeenCalledWith(f);
  });
});

describe("FileCard – Pokaż w Plikach", () => {
  it("odsyłacz prowadzi do /m/pliki?plik=<id> i przechodzi bez przeładowania", () => {
    const f = plik("a.txt", "text/plain");
    const popstate = vi.fn();
    window.addEventListener("popstate", popstate);
    render(<FileCard file={f} onPreview={vi.fn()} />);
    const odsylacz = screen.getByRole("link", { name: "Pokaż w Plikach" });
    expect(odsylacz.getAttribute("href")).toBe("/m/pliki?plik=id-a.txt");
    fireEvent.click(odsylacz);
    expect(window.location.pathname + window.location.search).toBe("/m/pliki?plik=id-a.txt");
    expect(popstate).toHaveBeenCalledTimes(1);
    window.removeEventListener("popstate", popstate);
    window.history.pushState(null, "", "/");
  });

  it("klik z Ctrl zostaje zwykłym odsyłaczem", () => {
    const popstate = vi.fn();
    window.addEventListener("popstate", popstate);
    render(<FileCard file={plik("a.txt", "text/plain")} onPreview={vi.fn()} />);
    fireEvent.click(screen.getByRole("link", { name: "Pokaż w Plikach" }), { ctrlKey: true });
    expect(popstate).not.toHaveBeenCalled();
    window.removeEventListener("popstate", popstate);
  });

  it("identyfikator jest kodowany w adresie", () => {
    render(<FileCard file={{ ...plik("a.txt", "text/plain"), id: "a b/c" }} onPreview={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Pokaż w Plikach" }).getAttribute("href")).toBe("/m/pliki?plik=a%20b%2Fc");
  });

  it("kompaktowa karta (załącznik użytkownika) nie ma tego działania", () => {
    render(<FileCard file={plik("a.txt", "text/plain")} onPreview={vi.fn()} compact />);
    expect(screen.queryByRole("link", { name: "Pokaż w Plikach" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
