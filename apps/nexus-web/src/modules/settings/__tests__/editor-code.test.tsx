// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/settings/__tests__/editor-code.test.tsx
// Responsibility:   Implements editor-code.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ustawienia: silnik edytora kodu dzieli wybór z przełącznikiem w oknie pliku (klucz nexus-silnik-kodu).

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSilnikKodu, zapamietajSilnik } from "../../../components/preview/engine-code";
import { PrzelacznikSilnika } from "../../../components/preview/switch-engine";
import { module as modulUstawien } from "..";

vi.mock("../../../api", () => ({
  apiRequest: vi.fn(async (_metoda: string, adres: string) =>
    adres === "/api/konto"
      ? { nazwa: "Ala", email: "ala@example.pl", firma: "", plan: "pro", gosc: false, adres_potwierdzony: true, wlasne_konto: true }
      : adres === "/api/nowosci"
        ? { pozycje: [], wszystkich: 0, wydanie: "" }
        : [],
  ),
  api: { voiceConfig: vi.fn(async () => Promise.reject(new Error("brak głosu w teście"))), logout: vi.fn() },
  speakText: vi.fn(),
}));

/** Odpowiednik otwartego edytora: przełącznik z paska narzędzi pliku i odczyt tego samego wyboru. */
function OtwartyEdytor() {
  const [silnik, ustaw] = useSilnikKodu();
  return (
    <div data-testid="edytor" data-silnik={silnik}>
      <PrzelacznikSilnika silnik={silnik} naZmiane={ustaw} bezOpisow />
    </div>
  );
}

const sekcja = async () => within((await screen.findByRole("heading", { name: "Edytor kodu" })).closest("section") as HTMLElement);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Ustawienia – edytor kodu", () => {
  it("sekcja ma listę z biblioteki ui (bez natywnego select) z domyślnym silnikiem komputera", async () => {
    const { container } = render(<modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);
    const w = await sekcja();
    expect(w.getByRole("combobox", { name: "Silnik edytora kodu" }).textContent).toContain("Rozbudowany");
    const wSekcji = (await screen.findByRole("heading", { name: "Edytor kodu" })).closest("section") as HTMLElement;
    expect(wSekcji.querySelector("select")).toBeNull();
    expect(container.querySelectorAll("select")).toHaveLength(0);
  });

  it("wybór w Ustawieniach zapisuje klucz i jest widoczny w otwartym edytorze", async () => {
    render(
      <>
        <OtwartyEdytor />
        <modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />
      </>,
    );
    expect(screen.getByTestId("edytor").dataset.silnik).toBe("monaco");
    const w = await sekcja();
    fireEvent.click(w.getByRole("combobox", { name: "Silnik edytora kodu" }));
    fireEvent.click(screen.getAllByRole("option", { name: /Lekki/ }).at(-1)!);
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("codemirror");
    expect(screen.getByTestId("edytor").dataset.silnik).toBe("codemirror");
    expect(w.getByRole("combobox", { name: "Silnik edytora kodu" }).textContent).toContain("Lekki");
  });

  it("zmiana w edytorze odświeża Ustawienia, a zmiana z innej karty (storage) także", async () => {
    render(
      <>
        <OtwartyEdytor />
        <modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />
      </>,
    );
    const w = await sekcja();
    act(() => zapamietajSilnik("codemirror"));
    expect(w.getByRole("combobox", { name: "Silnik edytora kodu" }).textContent).toContain("Lekki");
    localStorage.setItem("nexus-silnik-kodu", "monaco");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "nexus-silnik-kodu", newValue: "monaco" })));
    expect(screen.getByTestId("edytor").dataset.silnik).toBe("monaco");
    expect(w.getByRole("combobox", { name: "Silnik edytora kodu" }).textContent).toContain("Rozbudowany");
  });

  it("na telefonie (bez wskaźnika precyzyjnego) domyślnie wybrany jest lekki edytor", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    render(<modulUstawien.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);
    const w = await sekcja();
    expect(w.getByRole("combobox", { name: "Silnik edytora kodu" }).textContent).toContain("Lekki");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
