// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/prerender-hooks.test.tsx
// Responsibility:   Implements prerender-hooks.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zaczepy stanu zależnego od przeglądarki: startują z wartości serwera i poprawiają się po hydratacji.

import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WEJSCIE_LOGOWANIA } from "../trace-login";
import { useWidocznosc } from "../motion";
import { useOgraniczonyRuch } from "../motion/limited";
import { useOtwarcie } from "../motion/opening";
import { wejscieDoAplikacji } from "../trace-login";
import { DostawcaDanych, type DanePoczatkowe } from "../prerender/context";
import { useZasob } from "../portal/data";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

type Wywolanie = (wpisy: { isIntersecting: boolean }[]) => void;
const obserwatory: { wywolanie: Wywolanie }[] = [];

beforeEach(() => {
  obserwatory.length = 0;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(wywolanie: Wywolanie) {
        obserwatory.push({ wywolanie });
      }
      observe() {}
      disconnect() {}
    },
  );
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

/** Serwer rysuje HTML, przeglądarka go przejmuje; zwraca kontener po hydratacji. */
async function zHydratacja(drzewo: () => React.ReactElement) {
  const kontener = document.createElement("div");
  kontener.innerHTML = renderToString(drzewo());
  document.body.append(kontener);
  const html = kontener.innerHTML;
  await act(async () => {
    hydrateRoot(kontener, drzewo());
  });
  return { kontener, html };
}

function Widocznosc() {
  const [ref, widoczne, zmierzone] = useWidocznosc<HTMLDivElement>();
  return (
    <div ref={ref} data-widoczny={widoczne ? "true" : "false"} data-zmierzone={zmierzone ? "true" : "false"}>
      sekcja
    </div>
  );
}

describe("useWidocznosc po hydratacji", () => {
  it("serwer rysuje sekcję jako widoczną, pomiar chowa tę poza kadrem bez rozjazdu HTML-u", async () => {
    const blad = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { kontener, html } = await zHydratacja(() => <Widocznosc />);
    expect(html).toContain('data-widoczny="true"');
    expect(kontener.querySelector("div")?.getAttribute("data-zmierzone")).toBe("false");
    expect(blad).not.toHaveBeenCalled();
    await act(async () => obserwatory[0].wywolanie([{ isIntersecting: false }]));
    expect(kontener.querySelector("div")?.getAttribute("data-widoczny")).toBe("false");
    expect(kontener.querySelector("div")?.getAttribute("data-zmierzone")).toBe("true");
    blad.mockRestore();
  });

  it("sekcja w kadrze zostaje widoczna po pierwszym pomiarze", async () => {
    const { kontener } = await zHydratacja(() => <Widocznosc />);
    await act(async () => obserwatory[0].wywolanie([{ isIntersecting: true }]));
    expect(kontener.querySelector("div")?.getAttribute("data-widoczny")).toBe("true");
    expect(kontener.querySelector("div")?.getAttribute("data-zmierzone")).toBe("true");
  });

  it("w zwykłym renderze przeglądarki sekcja startuje jako ukryta, jak dotąd", () => {
    const { container } = render(<Widocznosc />);
    expect(container.querySelector("div")?.getAttribute("data-widoczny")).toBe("false");
  });
});

describe("plansza otwarcia i ograniczony ruch", () => {
  function Otwarcie() {
    return <p data-gra={useOtwarcie() ? "tak" : "nie"} data-bez={useOgraniczonyRuch() ? "tak" : "nie"} />;
  }

  it("hydratacja zaczyna od stanu końcowego, także gdy przeglądarka prosi o ograniczony ruch", async () => {
    window.localStorage.setItem("nexus:preferencje", JSON.stringify({ ograniczony_ruch: true }));
    const blad = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { kontener, html } = await zHydratacja(() => <Otwarcie />);
    expect(html).toContain('data-gra="nie"');
    expect(html).toContain('data-bez="nie"');
    expect(blad).not.toHaveBeenCalled();
    // Po hydratacji zaczep zwraca wartość przeglądarki.
    expect(kontener.querySelector("p")?.getAttribute("data-bez")).toBe("tak");
    blad.mockRestore();
  });

  it("w zwykłym renderze przeglądarki od razu wartość rzeczywista", () => {
    window.localStorage.setItem("nexus:preferencje", JSON.stringify({ ograniczony_ruch: true }));
    const { container } = render(<Otwarcie />);
    expect(container.querySelector("p")?.getAttribute("data-bez")).toBe("tak");
  });
});

describe("wejście do aplikacji bez śladu logowania", () => {
  it("wejście z prerenderu jest tym, co zwraca sladLogowania bez śladu logowania", () => {
    expect(WEJSCIE_LOGOWANIA).toEqual(wejscieDoAplikacji());
  });
});

describe("useZasob z danymi początkowymi", () => {
  const dane: DanePoczatkowe = { sciezka: "/portal/blog/x", zasoby: { "blog:x": { tytul: "Z prerenderu" } } };

  function Zasob() {
    const zasob = useZasob(() => fetch("/api/x").then((odpowiedz) => odpowiedz.json() as Promise<{ tytul: string }>), "blog:x");
    return <p>{zasob.ladowanie ? "wczytywanie" : (zasob.dane?.tytul ?? "brak")}</p>;
  }

  it("rysuje dane od razu, nie pobiera ich drugi raz i zużywa je po pierwszym użyciu", async () => {
    const pobranie = vi.fn(async () => new Response(JSON.stringify({ tytul: "Z serwera" })));
    vi.stubGlobal("fetch", pobranie);
    const drzewo = () => (
      <DostawcaDanych dane={dane}>
        <Zasob />
      </DostawcaDanych>
    );
    const { kontener, html } = await zHydratacja(drzewo);
    expect(html).toContain("Z prerenderu");
    expect(kontener.textContent).toBe("Z prerenderu");
    expect(pobranie).not.toHaveBeenCalled();
    expect(dane.zasoby).not.toHaveProperty("blog:x");
    // Kolejne wejście na tę samą stronę w tej wizycie pobiera świeżą treść.
    const drugie = render(drzewo());
    expect(drugie.container.textContent).toBe("wczytywanie");
    await act(async () => undefined);
    expect(pobranie).toHaveBeenCalledTimes(1);
  });

  it("bez danych początkowych pobiera treść jak dotąd", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ tytul: "Z serwera" }))));
    const { container } = render(<Zasob />);
    expect(container.textContent).toBe("wczytywanie");
    await act(async () => undefined);
    await act(async () => undefined);
    expect(container.textContent).toBe("Z serwera");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
