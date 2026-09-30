import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileInfo } from "../../api";
import { DostawcaPaneli, zawartoscPlikuRozmowy, type OtwieraniePaneli } from "../../shell/panele/kontekstPaneli";
import { canPreview, FileCard } from "../FileCard";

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
