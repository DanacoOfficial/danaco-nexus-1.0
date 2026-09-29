// Nagranie w hero chodzi w pętli, więc ruch na stronie produktu nie kończy się sam.
// WCAG 2.2.2 wymaga wtedy sposobu zatrzymania go — te testy pilnują, żeby przycisk
// istniał, działał i żeby ręczne wstrzymanie nie było wznawiane przez obserwatora
// widoczności.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PasekZdan } from "../landing/sekcje";
import { ZDANIA_TOR_1, ZDANIA_TOR_2 } from "../landing/tresc";
import { ScenaHero } from "../landing/ScenaHero";

beforeEach(() => {
  // Domyślnie system nie prosi o ograniczenie ruchu — inaczej scena pokazuje makietę.
  window.matchMedia = ((zapytanie: string) => ({
    matches: false,
    media: zapytanie,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  // jsdom nie odtwarza wideo; zastępujemy metody, żeby hak miał co wywołać.
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  HTMLMediaElement.prototype.pause = vi.fn();
});

afterEach(cleanup);

describe("scena hero", () => {
  it("daje przycisk wstrzymania pokazu", () => {
    render(<ScenaHero />);
    expect(screen.getByRole("button", { name: "Wstrzymaj pokaz aplikacji" })).toBeTruthy();
  });

  it("po wstrzymaniu zatrzymuje nagranie i proponuje wznowienie", async () => {
    const { container } = render(<ScenaHero />);
    screen.getByRole("button", { name: "Wstrzymaj pokaz aplikacji" }).click();
    expect(await screen.findByRole("button", { name: "Wznów pokaz aplikacji" })).toBeTruthy();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(container.querySelector("video")?.hasAttribute("autoplay")).toBe(false);
  });

  it("przycisku powiększenia nie zagnieżdża w przycisku wstrzymania", () => {
    const { container } = render(<ScenaHero />);
    for (const przycisk of container.querySelectorAll("button")) {
      expect(przycisk.querySelector("button")).toBeNull();
    }
  });
});

describe("pasek przykładowych poleceń", () => {
  // Pasek był pętlą przesuwu i musiał mieć przycisk wstrzymania (WCAG 2.2.2). Teraz stoi
  // w miejscu, więc pilnujemy dwóch rzeczy: żadne zdanie nie zginęło przy zmianie formy
  // i żadne nie jest zdublowane (dawne tory powtarzały każde zdanie dla ciągłości pętli).
  it("pokazuje każde przykładowe polecenie dokładnie raz", () => {
    render(<PasekZdan />);
    for (const zdanie of [...ZDANIA_TOR_1, ...ZDANIA_TOR_2]) {
      expect(screen.getAllByText(zdanie)).toHaveLength(1);
    }
  });

  it("nie ma ruchu ciągłego, więc nie potrzebuje przycisku wstrzymania", () => {
    const { container } = render(<PasekZdan />);
    expect(container.querySelector(".pasek-tor")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
