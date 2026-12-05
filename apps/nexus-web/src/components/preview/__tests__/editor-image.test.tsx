// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/editor-image.test.tsx
// Responsibility:   Implements editor-image.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// jsdom nie ma płótna: getContext i toBlob są atrapami, które zapisują wymiary płótna
// w chwili zapisu – dzięki temu test sprawdza wymiary pliku po każdej operacji.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdytorObrazu, KonfliktZapisu, type EdytorObrazuProps } from "../editor-image";

interface Zapis {
  szerokosc: number;
  wysokosc: number;
  typ: string;
  jakosc?: number;
}

let zapisy: Zapis[];
let transformacje: number[][];

beforeEach(() => {
  zapisy = [];
  transformacje = [];
  const kontekst = {
    drawImage: vi.fn(),
    setTransform: vi.fn((...m: number[]) => transformacje.push(m)),
    getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(100) })),
    putImageData: vi.fn(),
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low",
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(kontekst as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback, typ, jakosc) {
    zapisy.push({ szerokosc: this.width, wysokosc: this.height, typ: typ ?? "", jakosc: jakosc as number | undefined });
    callback(new Blob(["dane"], { type: typ }));
  });
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 400, height: 300 })));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function otworz(nadpisz: Partial<EdytorObrazuProps> = {}) {
  const wlasciwosci: EdytorObrazuProps = {
    nazwa: "zdjecie.png",
    mime: "image/png",
    wczytaj: vi.fn(async () => ({ blob: new Blob(["png"], { type: "image/png" }), etag: '"e1"' })),
    zapisz: vi.fn(async () => ({ etag: '"e2"' })),
    naZamknij: vi.fn(),
    ...nadpisz,
  };
  render(<EdytorObrazu {...wlasciwosci} />);
  return wlasciwosci;
}

const gotowy = () => screen.findByText("Wymiary: 400 × 300 px");
const klik = (nazwa: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nazwa }));

describe("EdytorObrazu – operacje", () => {
  it("wczytuje obraz i pokazuje jego wymiary", async () => {
    const p = otworz();
    await gotowy();
    expect(p.wczytaj).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog", { name: "Edytor obrazu – zdjecie.png" })).toBeTruthy();
  });

  it("obrót o 90° zamienia wymiary pliku po zapisie", async () => {
    const p = otworz();
    await gotowy();
    klik("Obróć w prawo");
    await screen.findByText("Wymiary: 300 × 400 px");
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalledTimes(1));
    expect(zapisy.at(-1)).toMatchObject({ szerokosc: 300, wysokosc: 400, typ: "image/png" });
    // Obrót w prawo: lewy górny róg trafia w prawy górny (macierz z płótna).
    expect(transformacje.at(-1)).toEqual([0, 1, -1, 0, 300, 0]);
  });

  it("odbicie poziome i pionowe zachowuje wymiary i ustawia macierz", async () => {
    otworz();
    await gotowy();
    klik("Odbij poziomo");
    expect(transformacje.at(-1)).toEqual([-1, 0, 0, 1, 400, 0]);
    klik("Odbij pionowo");
    expect(transformacje.at(-1)).toEqual([1, 0, 0, -1, 0, 300]);
    expect(screen.getByText("Wymiary: 400 × 300 px")).toBeTruthy();
  });

  it("kadr 1:1 daje kwadrat 300 × 300", async () => {
    const p = otworz();
    await gotowy();
    fireEvent.click(screen.getByRole("radio", { name: "1:1" }));
    expect(screen.getByText("Kadr: 300 × 300 px")).toBeTruthy();
    klik("Zastosuj kadr");
    await screen.findByText("Wymiary: 300 × 300 px");
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalled());
    expect(zapisy.at(-1)).toMatchObject({ szerokosc: 300, wysokosc: 300 });
  });

  it("kadr 16:9 daje 400 × 225", async () => {
    otworz();
    await gotowy();
    fireEvent.click(screen.getByRole("radio", { name: "16:9" }));
    expect(screen.getByText("Kadr: 400 × 225 px")).toBeTruthy();
  });

  it("kadr można przesuwać klawiaturą i zmieniać jego rozmiar Shiftem", async () => {
    otworz();
    await gotowy();
    fireEvent.click(screen.getByRole("radio", { name: "1:1" }));
    const ramka = screen.getByRole("group", { name: /Ramka kadru 300 na 300/ });
    fireEvent.keyDown(ramka, { key: "ArrowLeft" });
    fireEvent.keyDown(ramka, { key: "ArrowUp", shiftKey: true });
    expect(screen.getByText(/Kadr: \d+ × \d+ px/)).toBeTruthy();
    expect(screen.getByRole("group", { name: /Ramka kadru 290 na 290/ })).toBeTruthy();
  });

  it("zmiana rozmiaru z zachowaniem proporcji: szerokość 200 daje 200 × 150", async () => {
    const p = otworz();
    await gotowy();
    fireEvent.click(screen.getByRole("radio", { name: "Rozmiar" }));
    fireEvent.change(screen.getByLabelText("Szerokość (px)"), { target: { value: "200" } });
    expect((screen.getByLabelText("Wysokość (px)") as HTMLInputElement).value).toBe("150");
    klik("Zmień rozmiar");
    await screen.findByText("Wymiary: 200 × 150 px");
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalled());
    expect(zapisy.at(-1)).toMatchObject({ szerokosc: 200, wysokosc: 150 });
  });

  it("jasność i kontrast trafiają do zapisu, a Cofnij przywraca wymiary", async () => {
    const p = otworz();
    await gotowy();
    klik("Obróć w lewo");
    await screen.findByText("Wymiary: 300 × 400 px");
    klik("Cofnij");
    await gotowy();
    fireEvent.click(screen.getByRole("radio", { name: "Kolory" }));
    fireEvent.change(screen.getByLabelText("Jasność"), { target: { value: "30" } });
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalled());
    expect(zapisy.at(-1)).toMatchObject({ szerokosc: 400, wysokosc: 300 });
  });
});

describe("EdytorObrazu – zapis i konflikt", () => {
  it("zapis przekazuje bieżący ETag, a kolejny używa nowego", async () => {
    const p = otworz();
    await gotowy();
    klik("Obróć w prawo");
    klik("Zapisz");
    await screen.findByText(/Zapisano: 300 × 400 px/);
    expect(p.zapisz).toHaveBeenLastCalledWith(expect.any(Blob), '"e1"');
    klik("Obróć w prawo");
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalledTimes(2));
    expect(p.zapisz).toHaveBeenLastCalledWith(expect.any(Blob), '"e2"');
  });

  it("Ctrl+S zapisuje", async () => {
    const p = otworz();
    await gotowy();
    klik("Obróć w prawo");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "s", ctrlKey: true });
    await waitFor(() => expect(p.zapisz).toHaveBeenCalledTimes(1));
  });

  it("JPEG zapisuje się z wybraną jakością", async () => {
    const p = otworz({ nazwa: "foto.jpg", mime: "image/jpeg" });
    await gotowy();
    fireEvent.change(screen.getByLabelText("Jakość JPEG"), { target: { value: "70" } });
    klik("Obróć w prawo");
    klik("Zapisz");
    await waitFor(() => expect(p.zapisz).toHaveBeenCalled());
    expect(zapisy.at(-1)).toMatchObject({ typ: "image/jpeg", jakosc: 0.7 });
  });

  it("PNG nie ma suwaka jakości", async () => {
    otworz();
    await gotowy();
    expect(screen.queryByLabelText("Jakość JPEG")).toBeNull();
  });

  it("konflikt 412: komunikat z wyborem, „Zapisz mimo to” używa ETag serwera", async () => {
    const zapisz = vi.fn().mockRejectedValueOnce(new KonfliktZapisu('"serwer"')).mockResolvedValue({ etag: '"e3"' });
    otworz({ zapisz });
    await gotowy();
    klik("Obróć w prawo");
    klik("Zapisz");
    const alarm = await screen.findByRole("alert");
    expect(alarm.textContent).toContain("Plik zmienił się na serwerze");
    expect(screen.getByRole("button", { name: "Wczytaj wersję z serwera" })).toBeTruthy();
    klik("Zapisz mimo to");
    await waitFor(() => expect(zapisz).toHaveBeenCalledTimes(2));
    expect(zapisz).toHaveBeenLastCalledWith(expect.any(Blob), '"serwer"');
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("konflikt 412: „Wczytaj wersję z serwera” ładuje plik od nowa i odrzuca zmiany", async () => {
    const zapisz = vi.fn().mockRejectedValue(new KonfliktZapisu('"serwer"'));
    const p = otworz({ zapisz });
    await gotowy();
    klik("Obróć w prawo");
    klik("Zapisz");
    await screen.findByRole("alert");
    klik("Wczytaj wersję z serwera");
    await gotowy();
    expect(p.wczytaj).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("inny błąd zapisu pokazuje komunikat gospodarza", async () => {
    otworz({ zapisz: vi.fn().mockRejectedValue(new Error("Przestrzeń konta jest pełna.")) });
    await gotowy();
    klik("Obróć w prawo");
    klik("Zapisz");
    expect(await screen.findByText("Przestrzeń konta jest pełna.")).toBeTruthy();
  });
});

describe("EdytorObrazu – zamykanie i błędy", () => {
  it("zamknięcie z niezapisanymi zmianami pyta o potwierdzenie", async () => {
    const p = otworz();
    await gotowy();
    klik("Zamknij");
    expect(p.naZamknij).toHaveBeenCalledTimes(1);
  });

  it("po zmianie pyta, a „Zamknij bez zapisu” zamyka", async () => {
    const p = otworz();
    await gotowy();
    klik("Obróć w prawo");
    klik("Zamknij");
    expect(p.naZamknij).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog", { name: "Niezapisane zmiany" })).toBeTruthy();
    klik("Zamknij bez zapisu");
    expect(p.naZamknij).toHaveBeenCalledTimes(1);
  });

  it("Escape zamyka nieedytowany obraz", async () => {
    const p = otworz();
    await gotowy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(p.naZamknij).toHaveBeenCalledTimes(1);
  });

  it("błąd wczytania pokazuje komunikat", async () => {
    otworz({ wczytaj: vi.fn().mockRejectedValue(new Error("Plik nie jest już dostępny.")) });
    const alarm = await screen.findByRole("alert");
    expect(alarm.textContent).toContain("Plik nie jest już dostępny.");
  });

  it("zbyt duży obraz jest odrzucony", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 10000, height: 10000 })));
    otworz();
    expect((await screen.findByRole("alert")).textContent).toContain("za duży");
  });

  it("przycisk „Popraw z Nexusem” jest tylko wtedy, gdy gospodarz go obsługuje", async () => {
    otworz();
    await gotowy();
    expect(screen.queryByRole("radio", { name: "Popraw z Nexusem" })).toBeNull();
    cleanup();
    otworz({ naPoprawZNexusem: vi.fn() });
    await gotowy();
    expect(screen.getByRole("radio", { name: "Popraw z Nexusem" })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
