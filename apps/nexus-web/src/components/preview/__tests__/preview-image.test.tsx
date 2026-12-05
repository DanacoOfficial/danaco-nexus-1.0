// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-image.test.tsx
// Responsibility:   Implements preview-image.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PodgladObrazu } from "../preview-image";

const zwolnione: string[] = [];
beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:test-${++n}`);
  URL.revokeObjectURL = vi.fn((url: string) => void zwolnione.push(url));
  zwolnione.length = 0;
});
afterEach(cleanup);

function zaladuj(szer = 800, wys = 600) {
  const obraz = screen.getByAltText("zdjecie.png") as HTMLImageElement;
  Object.defineProperty(obraz, "naturalWidth", { value: szer, configurable: true });
  Object.defineProperty(obraz, "naturalHeight", { value: wys, configurable: true });
  act(() => void fireEvent.load(obraz));
  return obraz;
}

const skala = () => document.querySelector('[aria-live="polite"]')!.textContent!.match(/^(\d+) %/)![1];
const dane = new Uint8Array([137, 80, 78, 71]).buffer;

describe("PodgladObrazu", () => {
  it("pokazuje wymiary w pikselach i tło szachownicy", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    zaladuj(800, 600);
    expect(screen.getByText(/800 × 600 px/)).toBeTruthy();
    expect(document.querySelector(".podglad-szachownica")).not.toBeNull();
  });

  it("obraz ładuje się wyłącznie przez <img> z adresu obiektu i zwalnia go przy zamknięciu", () => {
    const { unmount } = render(<PodgladObrazu dane={dane} mime="image/svg+xml" nazwa="zdjecie.png" />);
    const obraz = screen.getByAltText("zdjecie.png");
    expect(obraz.tagName).toBe("IMG");
    expect(obraz.getAttribute("src")).toBe("blob:test-1");
    unmount();
    expect(zwolnione).toEqual(["blob:test-1"]);
  });

  it("przyciski 100 %, powiększ i pomniejsz zmieniają skalę", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    zaladuj();
    fireEvent.click(screen.getByRole("button", { name: "100 %" }));
    expect(skala()).toBe("100");
    fireEvent.click(screen.getByRole("button", { name: "Powiększ" }));
    expect(skala()).toBe("125");
    fireEvent.click(screen.getByRole("button", { name: "Pomniejsz" }));
    fireEvent.click(screen.getByRole("button", { name: "Pomniejsz" }));
    expect(skala()).toBe("80");
  });

  it("kółko myszy powiększa, a strona się nie przewija", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    zaladuj();
    const scena = screen.getByRole("group");
    const zdarzenie = new WheelEvent("wheel", { deltaY: -200, cancelable: true, bubbles: true });
    act(() => void scena.dispatchEvent(zdarzenie));
    expect(zdarzenie.defaultPrevented).toBe(true);
    expect(Number(skala())).toBeGreaterThan(100);
  });

  it("klawisze: plus, minus, 0 i 1", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    zaladuj();
    const scena = screen.getByRole("group");
    fireEvent.keyDown(scena, { key: "1" });
    expect(skala()).toBe("100");
    fireEvent.keyDown(scena, { key: "+" });
    expect(skala()).toBe("125");
    fireEvent.keyDown(scena, { key: "0" });
    expect(screen.getByRole("button", { name: "Dopasuj" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("przesuwanie wyłącza tryb dopasowania", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    const obraz = zaladuj();
    const scena = screen.getByRole("group");
    fireEvent.pointerDown(scena, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(scena, { pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerUp(scena, { pointerId: 1 });
    expect(screen.getByRole("button", { name: "Dopasuj" }).getAttribute("aria-pressed")).toBe("false");
    expect(obraz.style.transform).toContain("translate(");
  });

  it("uszkodzony obraz daje komunikat po polsku", () => {
    render(<PodgladObrazu dane={dane} mime="image/png" nazwa="zdjecie.png" />);
    act(() => void fireEvent.error(screen.getByAltText("zdjecie.png")));
    expect(screen.getByRole("alert").textContent).toContain("Nie udało się wyświetlić obrazu");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
