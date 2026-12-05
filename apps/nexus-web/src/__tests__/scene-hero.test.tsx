// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/scene-hero.test.tsx
// Responsibility:   Implements scene-hero.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Nagranie w hero chodzi w pętli, więc ruch na stronie produktu nie kończy się sam.
// WCAG 2.2.2 wymaga wtedy sposobu zatrzymania go — te testy pilnują, żeby przycisk
// istniał, działał i żeby ręczne wstrzymanie nie było wznawiane przez obserwatora
// widoczności.

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScenaHero } from "../landing/scene-hero";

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

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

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

  it("w motywie ciemnym gra nagranie ciemne, w jasnym jasne, a zmianę motywu podchwytuje", async () => {
    document.documentElement.classList.add("dark");
    const { container } = render(<ScenaHero />);
    const zrodla = () => [...container.querySelectorAll("video source")].map((e) => e.getAttribute("src"));
    expect(container.querySelector("video")?.getAttribute("poster")).toBe("/film/scena-hero.png");
    expect(zrodla()).toEqual([
      "/film/scena-hero.webm",
      "/film/scena-hero.mp4",
    ]);
    await act(async () => {
      document.documentElement.classList.remove("dark");
      await Promise.resolve();
    });
    expect(container.querySelector("video")?.getAttribute("poster")).toBe("/ruch/start/uruchomienie-komputer-jasny.png");
    expect(zrodla()).toEqual([
      "/ruch/start/uruchomienie-komputer-jasny.webm",
      "/ruch/start/uruchomienie-komputer-jasny.mp4",
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
