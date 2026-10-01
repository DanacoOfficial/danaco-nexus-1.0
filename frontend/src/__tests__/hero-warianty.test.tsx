// Pierwszy ekran: warianty haseł zmieniają się w pętli, a przy ograniczonym ruchu stoją.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HeroWarianty } from "../landing/HeroWarianty";
import { HERO_WARIANTY } from "../landing/tresc";

const widoczny = () => document.querySelector('[data-aktywny="true"]')?.textContent ?? "";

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
    act(() => vi.advanceTimersByTime(16000));
    expect(widoczny()).toContain(HERO_WARIANTY[0].haslo);
  });

  it("ukrywa nieaktywne warianty przed czytnikami ekranu", () => {
    render(<HeroWarianty />);
    const ukryte = document.querySelectorAll('[data-aktywny="false"][aria-hidden="true"]');
    expect(ukryte).toHaveLength(HERO_WARIANTY.length - 1);
  });

  it("przełącza wariant przyciskiem", () => {
    render(<HeroWarianty />);
    fireEvent.click(screen.getByRole("button", { name: "Hasło 3 z 3" }));
    expect(widoczny()).toContain(HERO_WARIANTY[2].haslo);
    expect(screen.getByRole("button", { name: "Hasło 3 z 3" }).getAttribute("aria-pressed")).toBe("true");
  });
});
