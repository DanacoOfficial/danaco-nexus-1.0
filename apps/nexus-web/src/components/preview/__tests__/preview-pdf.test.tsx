// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-pdf.test.tsx
// Responsibility:   Implements preview-pdf.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const stan = vi.hoisted(() => ({
  strony: 3,
  blad: null as null | { name: string },
  otwarcia: 0,
  zniszczono: 0,
  ustawienia: { workerPort: null as unknown },
  porty: [] as unknown[],
  zakonczone: [] as unknown[],
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: stan.ustawienia,
  getDocument: () => (stan.porty.push(stan.ustawienia.workerPort), {
    promise: stan.blad
      ? Promise.reject(stan.blad)
      : Promise.resolve({
          numPages: stan.strony,
          getPage: async () => ({
            getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve(), cancel: () => undefined }),
          }),
        }),
    destroy: () => void stan.zniszczono++,
  }),
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?worker", () => ({
  default: class {
    terminate() {
      stan.zakonczone.push(this);
    }
  },
}));

afterEach(() => {
  cleanup();
  stan.blad = null;
  stan.strony = 3;
  stan.zniszczono = 0;
  stan.porty = [];
  stan.zakonczone = [];
});

const dane = new TextEncoder().encode("%PDF-1.4").buffer as ArrayBuffer;

describe("PodgladPdf", () => {
  it("każde otwarcie dokumentu dostaje własny proces roboczy, zamykany po zniszczeniu zadania", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    const pierwszy = render(<PodgladPdf dane={dane} nazwa="a.pdf" />);
    await screen.findByRole("toolbar");
    pierwszy.unmount();
    render(<PodgladPdf dane={dane} nazwa="a.pdf" />);
    await screen.findByRole("toolbar");
    expect(stan.porty).toHaveLength(2);
    expect(stan.porty[0]).toBeTruthy();
    expect(stan.porty[1]).toBeTruthy();
    expect(stan.porty[0]).not.toBe(stan.porty[1]);
    await waitFor(() => expect(stan.zakonczone).toContain(stan.porty[0]));
    expect(stan.zakonczone).not.toContain(stan.porty[1]);
  });

  it("pokazuje liczbę stron, kanwy stron i sterowanie", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    render(<PodgladPdf dane={dane} nazwa="umowa.pdf" />);
    expect(screen.getByRole("status").textContent).toContain("Ładowanie");
    await screen.findByRole("toolbar", { name: "Sterowanie dokumentem PDF" });
    expect(screen.getByText("z 3")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: /^Strona \d$/ })).toHaveLength(3);
    expect(screen.getByRole("region", { name: /umowa\.pdf, 3 stron/ })).toBeTruthy();
  });

  it("powiększenie i pomniejszenie zmieniają wartość, dopasowanie ją wraca", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    render(<PodgladPdf dane={dane} nazwa="umowa.pdf" />);
    await screen.findByRole("toolbar");
    const odczyt = () => Number(screen.getByText(/^\d+ %$/).textContent!.replace(/\D/g, ""));
    const start = odczyt();
    fireEvent.click(screen.getByRole("button", { name: "Powiększ" }));
    expect(odczyt()).toBeGreaterThan(start);
    fireEvent.click(screen.getByRole("button", { name: "Dopasuj do szerokości" }));
    expect(odczyt()).toBe(start);
  });

  it("przejście do strony zmienia numer bieżącej strony", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    render(<PodgladPdf dane={dane} nazwa="umowa.pdf" />);
    await screen.findByRole("toolbar");
    const pole = screen.getByLabelText("Numer strony") as HTMLInputElement;
    fireEvent.change(pole, { target: { value: "3" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(pole.value).toBe("3");
    expect((screen.getByRole("button", { name: "Następna strona" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("plik chroniony hasłem i uszkodzony dają komunikaty po polsku", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    stan.blad = { name: "PasswordException" };
    const { unmount } = render(<PodgladPdf dane={dane} nazwa="a.pdf" />);
    expect((await screen.findByRole("alert")).textContent).toContain("chroniony hasłem");
    unmount();
    stan.blad = { name: "InvalidPDFException" };
    render(<PodgladPdf dane={dane} nazwa="a.pdf" />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("nie jest poprawnym dokumentem PDF"));
  });

  it("zwalnia dokument przy zamknięciu", async () => {
    const { PodgladPdf } = await import("../preview-pdf");
    const { unmount } = render(<PodgladPdf dane={dane} nazwa="a.pdf" />);
    await screen.findByRole("toolbar");
    unmount();
    expect(stan.zniszczono).toBe(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
