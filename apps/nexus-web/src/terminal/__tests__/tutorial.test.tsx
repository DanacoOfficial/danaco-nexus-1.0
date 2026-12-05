// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/tutorial.test.tsx
// Responsibility:   Implements tutorial.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Samouczek } from "../tutorial";
import { KROKI_SAMOUCZKA, samouczekObejrzany, zapamietajSamouczek } from "../tutorial-steps";
import { POLECENIA, programPolecenia } from "../commands";
import { dialogWJsdom } from "./dialog-jsdom";

dialogWJsdom();

function Uklad({ poczatek = true }: { poczatek?: boolean }) {
  const [otwarty, setOtwarty] = useState(poczatek);
  return (
    <div>
      <button type="button" onClick={() => setOtwarty(true)}>
        Samouczek
      </button>
      <Samouczek otwarty={otwarty} naZmiane={setOtwarty} />
    </div>
  );
}

beforeEach(() => {
  try {
    localStorage.clear();
  } catch {
    /* brak pamięci */
  }
});
afterEach(cleanup);

describe("samouczek terminala", () => {
  it("jest oknem dialogowym z tytułem i pierwszym krokiem", () => {
    render(<Uklad />);
    const okno = screen.getByRole("dialog", { name: "Samouczek terminala" });
    expect(okno).toBeTruthy();
    expect(screen.getByText(`Krok 1 z ${KROKI_SAMOUCZKA.length}`)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Czym jest terminal" })).toBeTruthy();
  });

  it("przeprowadza przez wszystkie kroki i kończy przyciskiem Zakończ", () => {
    render(<Uklad />);
    for (let krok = 1; krok < KROKI_SAMOUCZKA.length; krok += 1) fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect(screen.getByText(`Krok ${KROKI_SAMOUCZKA.length} z ${KROKI_SAMOUCZKA.length}`)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dalej" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zakończ" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ma siedem kroków, każdy z tytułem i treścią", () => {
    expect(KROKI_SAMOUCZKA).toHaveLength(7);
    for (const krok of KROKI_SAMOUCZKA) {
      expect(krok.tytul.trim().length, krok.tytul).toBeGreaterThan(0);
      expect(krok.tytul.endsWith("."), krok.tytul).toBe(false);
      expect(krok.tresc.length, krok.tytul).toBeGreaterThan(0);
    }
  });

  it("polecenia z kroków należą do wykazu 50 poleceń", () => {
    const znane = new Set(POLECENIA.map((polecenie) => programPolecenia(polecenie)));
    for (const krok of KROKI_SAMOUCZKA) {
      for (const przyklad of krok.polecenia ?? []) expect(znane.has(przyklad.split(" ")[0]!), przyklad).toBe(true);
    }
  });

  it("obejmuje wymagane tematy: Ctrl+C, kopiowanie, karty, 15 minut i limit", () => {
    const tresc = KROKI_SAMOUCZKA.map((krok) => `${krok.tytul} ${krok.tresc.join(" ")}`).join("\n");
    for (const fraza of ["Ctrl+C", "Ctrl+Shift+C", "Ctrl+Shift+V", "Karty", "15 minutach", "limit", "piaskownic", "50 podstawowych poleceń"]) expect(tresc).toContain(fraza);
  });

  it("Wstecz wraca do poprzedniego kroku, Pomiń zamyka", () => {
    render(<Uklad />);
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect(screen.getByText(/Krok 2 z/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wstecz" }));
    expect(screen.getByText(/Krok 1 z/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomiń" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Esc zamyka okno, a przycisk pozwala otworzyć je ponownie od pierwszego kroku", () => {
    render(<Uklad />);
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Samouczek" }));
    expect(screen.getByRole("dialog", { name: "Samouczek terminala" })).toBeTruthy();
    expect(screen.getByText(/Krok 1 z/)).toBeTruthy();
  });

  it("teksty nie zawierają pauzy „—” ani nazw silnika", () => {
    const wszystko = JSON.stringify(KROKI_SAMOUCZKA);
    expect(wszystko).not.toContain("—");
    expect(wszystko).not.toMatch(/claude|anthropic|openai|gpt|gemini|sonnet|opus/i);
    expect(wszystko).not.toMatch(/\bsam(o|a|i)?\b/i);
  });
});

describe("pamięć samouczka", () => {
  it("zapamiętuje obejrzenie", () => {
    expect(samouczekObejrzany()).toBe(false);
    zapamietajSamouczek();
    expect(samouczekObejrzany()).toBe(true);
  });

  it("działa bez dostępu do pamięci przeglądarki", () => {
    const zapis = Storage.prototype.setItem;
    const odczyt = Storage.prototype.getItem;
    Storage.prototype.setItem = () => {
      throw new Error("zablokowane");
    };
    Storage.prototype.getItem = () => {
      throw new Error("zablokowane");
    };
    try {
      expect(() => zapamietajSamouczek()).not.toThrow();
      expect(samouczekObejrzany()).toBe(false);
    } finally {
      Storage.prototype.setItem = zapis;
      Storage.prototype.getItem = odczyt;
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
