// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/layout-panels.test.tsx
// Responsibility:   Implements layout-panels.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rozdzielacz i układ paneli: te same skutki z myszy, klawiatury i menu; punkty łamania i karty.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useReducer } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reduktorUkladu, type UkladPaneli, type ZawartoscPanelu } from "../model";
import { Rozdzielacz } from "../splitter";
import { UkladPaneli as Uklad } from "../layout-panels";

// Podgląd pliku ma własne testy; tu liczy się tylko to, że układ rysuje panel „plik”.
vi.mock("../panel-file", () => ({
  PanelPliku: ({ zawartosc }: { zawartosc: { nazwa: string } }) => <p>{zawartosc.nazwa}</p>,
}));

const ROZMOWA: ZawartoscPanelu = { rodzaj: "rozmowa", id: "a" };
const MODUL: ZawartoscPanelu = { rodzaj: "modul", modul: "kod" };
const PLIK: ZawartoscPanelu = {
  rodzaj: "plik",
  zrodlo: { rodzaj: "plikiRozmow", kontekst: "f1" },
  sciezka: "oferta.md",
  nazwa: "oferta.md",
  mime: "text/markdown",
};
const RENDERY = {
  rozmowa: () => <input aria-label="Wiadomość" />,
  modul: (z: { modul: string }) => <p>Moduł {z.modul}</p>,
};

function Stan({ poczatkowy, szerokosc, naZwiniecie }: { poczatkowy: UkladPaneli; szerokosc: number; naZwiniecie?: (z: boolean) => void }) {
  const [uklad, dispatch] = useReducer(reduktorUkladu, poczatkowy);
  return (
    <>
      <output data-testid="stan">{JSON.stringify(uklad)}</output>
      <Uklad uklad={uklad} dispatch={dispatch} szerokoscOkna={szerokosc} rendery={RENDERY} naZwinieciePaneluRozmow={naZwiniecie} />
    </>
  );
}
const stan = () => JSON.parse(screen.getByTestId("stan").textContent ?? "{}") as UkladPaneli;
const DWA: UkladPaneli = { panele: [ROZMOWA, MODUL], proporcja: 0.5, aktywny: 0 };

afterEach(cleanup);

describe("Rozdzielacz", () => {
  const kontener = { current: { getBoundingClientRect: () => ({ left: 100, width: 1000 }) } as unknown as HTMLElement };
  function renderuj(proporcja = 0.5) {
    const naZmiane = vi.fn();
    const wynik = render(<Rozdzielacz proporcja={proporcja} min={0.3} max={0.7} kontener={kontener} naZmiane={naZmiane} />);
    const przerysuj = (nowa: number) =>
      wynik.rerender(<Rozdzielacz proporcja={nowa} min={0.3} max={0.7} kontener={kontener} naZmiane={naZmiane} />);
    return { naZmiane, sep: screen.getByRole("separator"), przerysuj };
  }

  it("ma atrybuty separatora pionowego z wartością i granicami", () => {
    const { sep } = renderuj(0.55);
    expect(sep.getAttribute("aria-orientation")).toBe("vertical");
    expect(sep.getAttribute("aria-valuenow")).toBe("55");
    expect(sep.getAttribute("aria-valuemin")).toBe("30");
    expect(sep.getAttribute("aria-valuemax")).toBe("70");
    expect(sep.tabIndex).toBe(0);
  });

  it("strzałki zmieniają o 5 punktów, Home i End dają skrajne położenia", () => {
    const { naZmiane, sep, przerysuj } = renderuj(0.5);
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(naZmiane).toHaveBeenLastCalledWith(0.55);
    przerysuj(0.55);
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    przerysuj(0.5);
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    expect(naZmiane).toHaveBeenLastCalledWith(0.45);
    fireEvent.keyDown(sep, { key: "Home" });
    expect(naZmiane).toHaveBeenLastCalledWith(0.3);
    fireEvent.keyDown(sep, { key: "End" });
    expect(naZmiane).toHaveBeenLastCalledWith(0.7);
  });

  it("szybkie powtarzanie klawisza liczy kroki od ostatniej wartości, nie od poprzedniego rysowania", () => {
    const { naZmiane, sep } = renderuj(0.5);
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(naZmiane.mock.calls.map(([v]) => Math.round(v * 100))).toEqual([55, 60, 65]);
  });

  it("nie przekracza granic klawiaturą", () => {
    const { naZmiane, sep } = renderuj(0.7);
    fireEvent.keyDown(sep, { key: "ArrowRight" });
    expect(naZmiane).toHaveBeenLastCalledWith(0.7);
  });

  it("podwójne kliknięcie daje 50/50", () => {
    const { naZmiane, sep } = renderuj(0.7);
    fireEvent.doubleClick(sep);
    expect(naZmiane).toHaveBeenLastCalledWith(0.5);
  });

  it("przeciąganie wskaźnikiem liczy położenie względem kontenera i kończy się po puszczeniu", () => {
    const { naZmiane, sep } = renderuj();
    fireEvent.pointerMove(sep, { clientX: 500 });
    expect(naZmiane).not.toHaveBeenCalled();
    fireEvent.pointerDown(sep, { clientX: 600, button: 0, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 500, pointerId: 1 });
    expect(naZmiane).toHaveBeenLastCalledWith(0.4);
    fireEvent.pointerMove(sep, { clientX: 1000, pointerId: 1 });
    expect(naZmiane).toHaveBeenLastCalledWith(0.7);
    fireEvent.pointerUp(sep, { pointerId: 1 });
    naZmiane.mockClear();
    fireEvent.pointerMove(sep, { clientX: 400, pointerId: 1 });
    expect(naZmiane).not.toHaveBeenCalled();
  });
});

describe("UkladPaneli – dwa panele (≥ 1280 px)", () => {
  it("rysuje oba panele z kontenerem inline-size i separatorem", () => {
    render(<Stan poczatkowy={DWA} szerokosc={1440} />);
    const lewy = screen.getByRole("region", { name: /Panel lewy/ });
    expect(lewy.style.containerType).toBe("inline-size");
    expect(screen.getByRole("region", { name: /Panel prawy/ }).style.containerType).toBe("inline-size");
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("aktywny panel ma obrys z żetonu fokusu, a kliknięcie w drugi przenosi fokus", () => {
    render(<Stan poczatkowy={DWA} szerokosc={1440} />);
    const prawy = screen.getByRole("region", { name: /Panel prawy/ });
    expect(screen.getByRole("region", { name: /Panel lewy/ }).className).toContain("outline-focus-ring");
    expect(prawy.className).not.toContain("outline-focus-ring");
    fireEvent.pointerDown(prawy);
    expect(stan().aktywny).toBe(1);
    expect(prawy.className).toContain("outline-focus-ring");
  });

  it("przyciski menu dają to samo, co przeciąganie i klawisze", () => {
    render(<Stan poczatkowy={DWA} szerokosc={1440} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(screen.getByRole("button", { name: "70/30" }));
    expect(stan().proporcja).toBe(0.7);
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("70");

    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(screen.getByRole("button", { name: "50/50" }));
    expect(stan().proporcja).toBe(0.5);

    fireEvent.click(screen.getByRole("button", { name: "Menu panelu prawego" }));
    fireEvent.click(screen.getByRole("button", { name: "70/30" }));
    expect(stan().proporcja).toBeCloseTo(0.3);

    // Klawisze: ten sam skutek co przycisk „50/50”.
    fireEvent.doubleClick(screen.getByRole("separator"));
    expect(stan().proporcja).toBe(0.5);
  });

  it("„Zamień panele” zamienia zawartość, a „Zamknij panel” zostawia jeden", () => {
    render(<Stan poczatkowy={{ ...DWA, proporcja: 0.7 }} szerokosc={1440} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(screen.getByRole("button", { name: "Zamień panele" }));
    expect(stan().panele).toEqual([MODUL, ROZMOWA]);
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu lewego" }));
    fireEvent.click(screen.getByRole("button", { name: "Zamknij panel" }));
    expect(stan().panele).toEqual([ROZMOWA]);
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("Escape zamyka menu panelu", () => {
    render(<Stan poczatkowy={DWA} szerokosc={1440} />);
    const menu = screen.getByRole("button", { name: "Menu panelu lewego" });
    fireEvent.click(menu);
    expect(screen.getByRole("group", { name: "Układ paneli" })).toBeTruthy();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Układ paneli" })).toBeNull();
  });

  it("przycisk „70/30” i zapisana proporcja respektują minimalną szerokość panelu", () => {
    // 1100 px: minimum 360 px, granice ok. 0,33–0,67.
    render(<Stan poczatkowy={{ ...DWA, proporcja: 0.85 }} szerokosc={1100} />);
    const separator = screen.getByRole("separator");
    expect(separator.getAttribute("aria-valuenow")).toBe("67");
    expect(screen.getByRole("region", { name: /Panel lewy/ }).style.flex).toMatch(/^0 0 67\.27/);
    fireEvent.click(screen.getByRole("button", { name: "Menu panelu prawego" }));
    fireEvent.click(screen.getByRole("button", { name: "70/30" }));
    expect(stan().proporcja).toBeCloseTo(360 / 1100);
  });

  it("strzałki na rozdzielaczu zmieniają proporcję w stanie", () => {
    render(<Stan poczatkowy={DWA} szerokosc={1440} />);
    fireEvent.keyDown(screen.getByRole("separator"), { key: "ArrowRight" });
    expect(stan().proporcja).toBeCloseTo(0.55);
  });

  it("renderuje panel pliku z nazwą, a podgląd strony z adresem", () => {
    render(<Stan poczatkowy={{ ...DWA, panele: [PLIK, { rodzaj: "preview-www", adres: "https://a.pl" }] }} szerokosc={1440} />);
    expect(within(screen.getByRole("region", { name: /Panel lewy/ })).getByText("oferta.md", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("https://a.pl")).toBeTruthy();
  });

  it("jeden panel nie ma rozdzielacza ani menu", () => {
    render(<Stan poczatkowy={{ panele: [ROZMOWA], proporcja: 0.5, aktywny: 0 }} szerokosc={1440} />);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.queryByRole("button", { name: /Menu panelu/ })).toBeNull();
  });
});

describe("UkladPaneli – punkty łamania", () => {
  it("1024–1279 px: dwa panele i sygnał zwinięcia panelu rozmów", () => {
    const naZwiniecie = vi.fn();
    render(<Stan poczatkowy={DWA} szerokosc={1100} naZwiniecie={naZwiniecie} />);
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(naZwiniecie).toHaveBeenLastCalledWith(true);
  });

  it("≥ 1280 px: brak sygnału zwinięcia", () => {
    const naZwiniecie = vi.fn();
    render(<Stan poczatkowy={DWA} szerokosc={1440} naZwiniecie={naZwiniecie} />);
    expect(naZwiniecie).toHaveBeenLastCalledWith(false);
  });

  it("< 1024 px: karty z nazwami zawartości, oba panele zamontowane", () => {
    render(<Stan poczatkowy={{ ...DWA, panele: [ROZMOWA, PLIK] }} szerokosc={390} />);
    const karty = screen.getAllByRole("tab");
    expect(karty.map((k) => k.textContent)).toEqual(["Rozmowa", "oferta.md"]);
    expect(karty[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("separator")).toBeNull();
    // Nieaktywny panel jest ukryty, ale zamontowany – pole wiadomości zachowuje treść.
    fireEvent.change(screen.getByLabelText("Wiadomość"), { target: { value: "wersja robocza" } });
    fireEvent.click(karty[1]);
    expect(stan().aktywny).toBe(1);
    fireEvent.click(karty[0]);
    expect((screen.getByLabelText("Wiadomość") as HTMLInputElement).value).toBe("wersja robocza");
  });

  it("przesunięcie palcem przełącza kartę", () => {
    render(<Stan poczatkowy={DWA} szerokosc={390} />);
    const tablist = screen.getByRole("tablist").parentElement!;
    fireEvent.touchStart(tablist, { touches: [{ clientX: 300, clientY: 200 }] });
    fireEvent.touchEnd(tablist, { changedTouches: [{ clientX: 100, clientY: 210 }] });
    expect(stan().aktywny).toBe(1);
    fireEvent.touchStart(tablist, { touches: [{ clientX: 100, clientY: 200 }] });
    fireEvent.touchEnd(tablist, { changedTouches: [{ clientX: 300, clientY: 205 }] });
    expect(stan().aktywny).toBe(0);
  });

  it("krótkie albo pionowe przesunięcie nie przełącza", () => {
    render(<Stan poczatkowy={DWA} szerokosc={390} />);
    const tablist = screen.getByRole("tablist").parentElement!;
    fireEvent.touchStart(tablist, { touches: [{ clientX: 300, clientY: 200 }] });
    fireEvent.touchEnd(tablist, { changedTouches: [{ clientX: 270, clientY: 200 }] });
    fireEvent.touchStart(tablist, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchEnd(tablist, { changedTouches: [{ clientX: 200, clientY: 400 }] });
    expect(stan().aktywny).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
