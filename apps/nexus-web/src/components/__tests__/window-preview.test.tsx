// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/window-preview.test.tsx
// Responsibility:   Implements window-preview.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileInfo } from "../../api";
import { OknoPodgladu } from "../window-preview";

const zaslepka = vi.hoisted(() => ({ propsy: null as null | Record<string, unknown> }));

vi.mock("../preview/preview-file", () => ({
  PodgladPliku: (propsy: Record<string, unknown>) => {
    zaslepka.propsy = propsy;
    return (
      <section aria-label="Podgląd pliku">
        <button type="button" onClick={() => (propsy.naZamknij as () => void)()}>
          Zamknij podgląd
        </button>
        <button type="button" onClick={() => (propsy.naZmiany as (z: boolean) => void)(true)}>
          Zmień
        </button>
      </section>
    );
  },
}));

afterEach(() => {
  cleanup();
  zaslepka.propsy = null;
});

const plik: FileInfo = { id: "f1", name: "raport.txt", mime: "text/plain", size: 12 };

describe("OknoPodgladu", () => {
  it("osadza PodgladPliku ze źródłem plików rozmów", () => {
    render(<OknoPodgladu file={plik} onClose={() => undefined} />);
    expect(screen.getByRole("dialog", { name: "raport.txt" })).toBeTruthy();
    expect(zaslepka.propsy).toMatchObject({
      zrodlo: { rodzaj: "plikiRozmow", kontekst: "f1" },
      sciezka: "raport.txt",
      nazwa: "raport.txt",
      mime: "text/plain",
    });
  });

  it("Esc zamyka okno", () => {
    const zamknij = vi.fn();
    render(<OknoPodgladu file={plik} onClose={zamknij} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(zamknij).toHaveBeenCalledTimes(1);
  });

  it("kliknięcie w tło zamyka, kliknięcie w treść nie", () => {
    const zamknij = vi.fn();
    render(<OknoPodgladu file={plik} onClose={zamknij} />);
    fireEvent.click(screen.getByRole("button", { name: "Zamknij podgląd" }).parentElement as HTMLElement);
    expect(zamknij).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("dialog"));
    expect(zamknij).toHaveBeenCalledTimes(1);
  });

  it("przy niezapisanych zmianach Esc i tło nie zamykają okna", () => {
    const zamknij = vi.fn();
    render(<OknoPodgladu file={plik} onClose={zamknij} />);
    fireEvent.click(screen.getByRole("button", { name: "Zmień" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("dialog"));
    expect(zamknij).not.toHaveBeenCalled();
  });

  it("dołączenie do rozmowy tylko z podpiętym hostem", () => {
    const { rerender } = render(<OknoPodgladu file={plik} onClose={() => undefined} />);
    expect(zaslepka.propsy?.naDolaczDoRozmowy).toBeUndefined();
    const dolacz = vi.fn();
    rerender(<OknoPodgladu file={plik} onClose={() => undefined} onAttachToChat={dolacz} />);
    (zaslepka.propsy?.naDolaczDoRozmowy as (t: string) => void)("fragment");
    expect(dolacz).toHaveBeenCalledWith("fragment");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
