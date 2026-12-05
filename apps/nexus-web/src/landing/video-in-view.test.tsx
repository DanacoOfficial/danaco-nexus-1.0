// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/video-in-view.test.tsx
// Responsibility:   Implements video-in-view.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 4.13 (wiersz wideo): zajawki filmów i nagrania dziedzin nie są pobierane przed
// wejściem w pole widzenia – `preload="none"` i źródło ustawiane dopiero po zgłoszeniu obserwatora.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SekcjaFilmy } from "./sections";
import { SekcjaNarzedzi } from "./section-tools";

type Wywolanie = (wpisy: Array<Partial<IntersectionObserverEntry>>) => void;
let obserwatory: Array<{ wywolanie: Wywolanie; cele: Element[] }> = [];

beforeEach(() => {
  obserwatory = [];
  class FalszywyObserwator {
    private wpis = { wywolanie: undefined as unknown as Wywolanie, cele: [] as Element[] };
    constructor(wywolanie: Wywolanie) {
      this.wpis.wywolanie = wywolanie;
      obserwatory.push(this.wpis);
    }
    observe(cel: Element) {
      this.wpis.cele.push(cel);
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal("IntersectionObserver", FalszywyObserwator);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function pokaz() {
  act(() => {
    for (const o of obserwatory) o.wywolanie(o.cele.map((cel) => ({ target: cel, isIntersecting: true })));
  });
}

describe("wideo strony produktu ładowane w polu widzenia", () => {
  it("zajawki filmów: preload none i brak src przed przewinięciem", () => {
    const { container } = render(<SekcjaFilmy />);
    const wideo = [...container.querySelectorAll("video")];
    expect(wideo.length).toBeGreaterThan(0);
    for (const film of wideo) {
      expect(film.getAttribute("preload")).toBe("none");
      expect(film.getAttribute("src")).toBeNull();
    }
    pokaz();
    for (const film of container.querySelectorAll("video")) expect(film.getAttribute("src")).toMatch(/\.(mp4|webm)$/);
  });

  it("nagranie dziedziny: preload none i brak elementów source przed przewinięciem", () => {
    const { container } = render(<SekcjaNarzedzi />);
    const film = container.querySelector("video");
    expect(film?.getAttribute("preload")).toBe("none");
    expect(container.querySelectorAll("video source")).toHaveLength(0);
    pokaz();
    expect(container.querySelectorAll("video source").length).toBeGreaterThan(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
