// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/hero-variants.test.tsx
// Responsibility:   Implements hero-variants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pierwszy ekran: warianty haseł zmieniają się w pętli, a przy ograniczonym ruchu stoją.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HeroWarianty } from "../landing/hero-variants";
import { ustawOgraniczonyRuch } from "../preferences";
import { HERO_WARIANTY } from "../landing/content";

const widoczny = () => document.querySelector('[data-aktywny="true"]')?.textContent ?? "";
const segmenty = () => screen.getAllByRole("button", { name: /^Hasło \d z \d$/ });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("HeroWarianty", () => {
  it("zaczyna od pierwszego wariantu i przechodzi do kolejnych w pętli", () => {
    vi.useFakeTimers();
    render(<HeroWarianty />);
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
    act(() => vi.advanceTimersByTime(8000));
    expect(widoczny()).toContain(HERO_WARIANTY[1].haslo);
    act(() => vi.advanceTimersByTime(8000));
    expect(widoczny()).toContain(HERO_WARIANTY[2].haslo);
    act(() => vi.advanceTimersByTime(8000));
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
  });

  it("pokazuje hasło z podhasłem, a nieaktywne warianty ukrywa przed czytnikami ekranu", () => {
    render(<HeroWarianty />);
    const ukryte = document.querySelectorAll('[data-aktywny="false"][aria-hidden="true"]');
    expect(ukryte).toHaveLength(HERO_WARIANTY.length - 1);
    const akapity = [...document.querySelectorAll('[data-aktywny="true"] p')].map((element) => element.textContent);
    expect(akapity).toEqual([HERO_WARIANTY[0].haslo, HERO_WARIANTY[0].podhaslo]);
  });

  it("wstrzymuje zmianę przy wskazaniu i dolicza tylko pozostały czas", () => {
    vi.useFakeTimers();
    const { container } = render(<HeroWarianty />);
    const blok = container.firstElementChild as HTMLElement;
    act(() => vi.advanceTimersByTime(5000));
    fireEvent.mouseEnter(blok);
    act(() => vi.advanceTimersByTime(20000));
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
    fireEvent.mouseLeave(blok);
    act(() => vi.advanceTimersByTime(2900));
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
    act(() => vi.advanceTimersByTime(200));
    expect(widoczny()).toContain(HERO_WARIANTY[1].haslo);
  });

  it("wstrzymuje zmianę przy fokusie", () => {
    vi.useFakeTimers();
    render(<HeroWarianty />);
    fireEvent.focus(segmenty()[0]);
    act(() => vi.advanceTimersByTime(30000));
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
  });

  it("przy ograniczonym ruchu hasło stoi", () => {
    ustawOgraniczonyRuch(true);
    try {
      vi.useFakeTimers();
      render(<HeroWarianty />);
      act(() => vi.advanceTimersByTime(30000));
      expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
    } finally {
      ustawOgraniczonyRuch(false);
    }
  });

  it("kreska postępu ma segment na wariant z celem dotykowym 44 px i wypełnia tylko aktywny", () => {
    render(<HeroWarianty />);
    expect(segmenty()).toHaveLength(HERO_WARIANTY.length);
    for (const segment of segmenty()) expect(segment.className).toMatch(/\bh-11\b.*\bw-11\b/);
    expect(document.querySelectorAll(".hero-postep-wypelnienie")).toHaveLength(1);
  });

  it("przełącza wariant segmentem, a segmenty wcześniejszych haseł są jaśniejsze", () => {
    render(<HeroWarianty />);
    fireEvent.click(screen.getByRole("button", { name: "Hasło 3 z 3" }));
    expect(widoczny()).toContain(HERO_WARIANTY[2].haslo);
    expect(screen.getByRole("button", { name: "Hasło 3 z 3" }).getAttribute("aria-pressed")).toBe("true");
    expect(segmenty().map((segment) => segment.dataset.miniony)).toEqual(["true", "true", "false"]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
