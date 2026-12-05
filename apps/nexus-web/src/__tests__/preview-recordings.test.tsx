// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/preview-recordings.test.tsx
// Responsibility:   Implements preview-recordings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Narzędzia (11.9): nagranie nie jest pobierane przy wejściu do katalogu.
// Plakat jest od razu, źródła pojawiają się po wejściu karty w widok, a odtwarzanie
// rusza dopiero po wskazaniu; przy ograniczonym ruchu nie ma ani źródeł, ani odtwarzania.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PodgladNagrania, ZWLOKA_ODTWARZANIA_MS } from "../modules/capabilities/preview-recordings";

const nagranie = { mp4: "/ruch/stany/czytanie.mp4", webm: "/ruch/stany/czytanie.webm" };
let obserwatorzy: Array<{ wywolaj: (widoczny: boolean) => void }> = [];

class FalszywyObserwator {
  private zwrotka: IntersectionObserverCallback;
  constructor(zwrotka: IntersectionObserverCallback) {
    this.zwrotka = zwrotka;
    obserwatorzy.push({ wywolaj: (widoczny) => this.zwrotka([{ isIntersecting: widoczny } as IntersectionObserverEntry], this as unknown as IntersectionObserver) });
  }
  observe() {}
  disconnect() {}
  unobserve() {}
  takeRecords() { return []; }
}

const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

beforeEach(() => {
  obserwatorzy = [];
  vi.stubGlobal("IntersectionObserver", FalszywyObserwator);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
  const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  void load;
  play.mockClear();
  pause.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  try {
    localStorage.clear();
  } catch {
    /* brak pamięci przeglądarki */
  }
});

describe("podgląd nagrania w Narzędziach", () => {
  it("przy wejściu pokazuje plakat i nie podpina źródeł (preload none)", () => {
    const { container } = render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    const wideo = container.querySelector("video")!;
    expect(wideo.getAttribute("preload")).toBe("none");
    expect(container.querySelectorAll("source")).toHaveLength(0);
    expect(container.textContent).toContain("F");
    expect(play).not.toHaveBeenCalled();
  });

  it("po wejściu karty w widok podpina źródła, ale nie odtwarza bez wskazania", () => {
    const { container } = render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    act(() => obserwatorzy[0]!.wywolaj(true));
    expect(container.querySelectorAll("source")).toHaveLength(2);
    expect(play).not.toHaveBeenCalled();
    // load() kazałoby przeglądarce pobrać plik mimo preload="none".
    expect(HTMLMediaElement.prototype.load).not.toHaveBeenCalled();
  });

  it("odtwarza po wskazaniu i zatrzymuje po zejściu kursora", () => {
    const { container, rerender } = render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    act(() => obserwatorzy[0]!.wywolaj(true));
    vi.useFakeTimers();
    rerender(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny />);
    expect(play).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(ZWLOKA_ODTWARZANIA_MS));
    vi.useRealTimers();
    expect(play).toHaveBeenCalledTimes(1);
    rerender(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    expect(pause).toHaveBeenCalled();
    expect(container.querySelector("video")).not.toBeNull();
  });

  it("krótkie przejechanie kursora po karcie nie uruchamia nagrania", () => {
    vi.useFakeTimers();
    const { rerender } = render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    act(() => obserwatorzy[0]!.wywolaj(true));
    rerender(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny />);
    act(() => void vi.advanceTimersByTime(ZWLOKA_ODTWARZANIA_MS - 50));
    rerender(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny={false} />);
    act(() => void vi.advanceTimersByTime(1000));
    vi.useRealTimers();
    expect(play).not.toHaveBeenCalled();
  });

  it("karta poza widokiem nie odtwarza nawet po wskazaniu", () => {
    render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny />);
    expect(play).not.toHaveBeenCalled();
  });

  it("przy ograniczonym ruchu nie ma źródeł ani odtwarzania", () => {
    vi.stubGlobal("matchMedia", (zapytanie: string) => ({
      matches: zapytanie.includes("prefers-reduced-motion"),
      media: zapytanie,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }));
    const { container } = render(<PodgladNagrania nagranie={nagranie} inicjal="F" aktywny />);
    act(() => obserwatorzy[0]?.wywolaj(true));
    expect(container.querySelectorAll("source")).toHaveLength(0);
    expect(play).not.toHaveBeenCalled();
  });

  it("narzędzie bez nagrania ma sam plakat", () => {
    const { container } = render(<PodgladNagrania nagranie={null} inicjal="Z" aktywny />);
    expect(container.querySelector("video")).toBeNull();
    expect(container.textContent).toBe("Z");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
