// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/panel-file.test.tsx
// Responsibility:   Implements panel-file.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileInfo } from "../../../api";
import { DostawcaPaneli, zawartoscPlikuRozmowy, type OtwieraniePaneli } from "../context-panels";
import { reduktorUkladu, ukladDomyslny, type ZawartoscPanelu } from "../model";
import { PanelPliku } from "../panel-file";

const zaslepka = vi.hoisted(() => ({ propsy: null as null | Record<string, unknown> }));

vi.mock("../../../components/preview/preview-file", () => ({
  PodgladPliku: (propsy: Record<string, unknown>) => {
    zaslepka.propsy = propsy;
    return (
      <div>
        <textarea aria-label="Pole w podglądzie" />
        <button type="button" onClick={() => (propsy.naZmiany as (z: boolean) => void)(true)}>
          Zmień treść
        </button>
      </div>
    );
  },
}));

afterEach(() => {
  cleanup();
  zaslepka.propsy = null;
});

const wyniki: FileInfo[] = [
  { id: "a", name: "a.txt", mime: "text/plain", size: 1 },
  { id: "b", name: "b.md", mime: "text/markdown", size: 2 },
  { id: "c", name: "c.json", mime: "application/json", size: 3 },
];

type PlikPanelu = Extract<ZawartoscPanelu, { rodzaj: "plik" }>;

function plik(f: FileInfo, przypiety = false): PlikPanelu {
  return { ...(zawartoscPlikuRozmowy(f) as PlikPanelu), ...(przypiety ? { przypiety: true } : {}) };
}

function kontekst(nadpisz: Partial<OtwieraniePaneli> = {}): OtwieraniePaneli {
  return {
    otworzObok: vi.fn(),
    otworzTutaj: vi.fn(),
    dolaczDoRozmowy: vi.fn(),
    wynikiRozmowy: wyniki,
    ...nadpisz,
  };
}

function pokaz(z: PlikPanelu, k: OtwieraniePaneli | null) {
  return render(
    k ? (
      <DostawcaPaneli value={k}>
        <PanelPliku zawartosc={z} />
      </DostawcaPaneli>
    ) : (
      <PanelPliku zawartosc={z} />
    ),
  );
}

describe("PanelPliku", () => {
  it("osadza PodgladPliku z danymi zawartości i dołączaniem do rozmowy", () => {
    const k = kontekst();
    pokaz(plik(wyniki[1]), k);
    expect(zaslepka.propsy).toMatchObject({
      zrodlo: { rodzaj: "plikiRozmow", kontekst: "b" },
      sciezka: "b.md",
      nazwa: "b.md",
      mime: "text/markdown",
      naDolaczDoRozmowy: k.dolaczDoRozmowy,
    });
  });

  it("bez dostawcy pokazuje sam podgląd, bez paska", () => {
    pokaz(plik(wyniki[1]), null);
    expect(screen.queryByRole("button", { name: "Następny wynik" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Przypnij" })).toBeNull();
    expect(zaslepka.propsy?.naDolaczDoRozmowy).toBeUndefined();
  });

  it("strzałki paska przełączają wyniki w tym samym panelu", () => {
    const k = kontekst();
    pokaz(plik(wyniki[1]), k);
    expect(screen.getByText("2 z 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Następny wynik" }));
    expect(k.otworzTutaj).toHaveBeenLastCalledWith(zawartoscPlikuRozmowy(wyniki[2]));
    fireEvent.click(screen.getByRole("button", { name: "Poprzedni wynik" }));
    expect(k.otworzTutaj).toHaveBeenLastCalledWith(zawartoscPlikuRozmowy(wyniki[0]));
  });

  it("na pierwszym i ostatnim wyniku brakująca strona jest wyłączona", () => {
    const k = kontekst();
    const { unmount } = pokaz(plik(wyniki[0]), k);
    fireEvent.click(screen.getByRole("button", { name: "Poprzedni wynik" }));
    expect(k.otworzTutaj).not.toHaveBeenCalled();
    unmount();
    pokaz(plik(wyniki[2]), k);
    fireEvent.click(screen.getByRole("button", { name: "Następny wynik" }));
    expect(k.otworzTutaj).not.toHaveBeenCalled();
  });

  it("klawisze ←/→ przełączają wyniki, poza polami edycji", () => {
    const k = kontekst();
    pokaz(plik(wyniki[1]), k);
    fireEvent.keyDown(screen.getByRole("button", { name: "Następny wynik" }), { key: "ArrowRight" });
    expect(k.otworzTutaj).toHaveBeenLastCalledWith(zawartoscPlikuRozmowy(wyniki[2]));
    fireEvent.keyDown(screen.getByRole("button", { name: "Następny wynik" }), { key: "ArrowLeft" });
    expect(k.otworzTutaj).toHaveBeenLastCalledWith(zawartoscPlikuRozmowy(wyniki[0]));
    const wywolania = (k.otworzTutaj as ReturnType<typeof vi.fn>).mock.calls.length;
    fireEvent.keyDown(screen.getByLabelText("Pole w podglądzie"), { key: "ArrowRight" });
    fireEvent.keyDown(screen.getByRole("button", { name: "Następny wynik" }), { key: "ArrowRight", ctrlKey: true });
    expect((k.otworzTutaj as ReturnType<typeof vi.fn>).mock.calls.length).toBe(wywolania);
  });

  it("niezapisane zmiany blokują przełączanie wyniku", () => {
    const k = kontekst();
    pokaz(plik(wyniki[1]), k);
    fireEvent.click(screen.getByRole("button", { name: "Zmień treść" }));
    fireEvent.click(screen.getByRole("button", { name: "Następny wynik" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Następny wynik" }), { key: "ArrowRight" });
    expect(k.otworzTutaj).not.toHaveBeenCalled();
  });

  it("plik z innego źródła niż rozmowa nie ma strzałek, ma przypięcie", () => {
    const z: PlikPanelu = { rodzaj: "plik", zrodlo: { rodzaj: "chmura", kontekst: "/a.txt" }, sciezka: "/a.txt", nazwa: "a.txt", mime: "text/plain" };
    pokaz(z, kontekst());
    expect(screen.queryByRole("button", { name: "Następny wynik" })).toBeNull();
    expect(screen.getByRole("button", { name: "Przypnij" })).toBeTruthy();
  });

  it("Przypnij i Odepnij podmieniają zawartość z przełączoną flagą", () => {
    const k = kontekst();
    const { unmount } = pokaz(plik(wyniki[1]), k);
    fireEvent.click(screen.getByRole("button", { name: "Przypnij" }));
    expect(k.otworzTutaj).toHaveBeenLastCalledWith({ ...plik(wyniki[1]), przypiety: true });
    unmount();
    pokaz(plik(wyniki[1], true), k);
    const odepnij = screen.getByRole("button", { name: "Odepnij" });
    expect(odepnij.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(odepnij);
    expect(k.otworzTutaj).toHaveBeenLastCalledWith({ ...plik(wyniki[1]), przypiety: false });
  });

  it("przypięcie zostaje przy przełączaniu wyników", () => {
    const k = kontekst();
    pokaz(plik(wyniki[1], true), k);
    fireEvent.click(screen.getByRole("button", { name: "Następny wynik" }));
    expect(k.otworzTutaj).toHaveBeenLastCalledWith({ ...plik(wyniki[2]), przypiety: true });
  });
});

describe("przypięty panel w reduktorze układu", () => {
  const rozmowa: ZawartoscPanelu = { rodzaj: "rozmowa", id: "r1" };

  it("otworzObok nie zastępuje przypiętego pliku", () => {
    let uklad = reduktorUkladu(ukladDomyslny(rozmowa), { typ: "otworz-obok", zawartosc: plik(wyniki[0], true) });
    uklad = reduktorUkladu(uklad, { typ: "przenies-fokus", cel: 0 });
    const po = reduktorUkladu(uklad, { typ: "otworz-obok", zawartosc: plik(wyniki[1]) });
    expect(po.panele[1]).toEqual(plik(wyniki[0], true));
  });

  it("podmiana przypiętego wymaga wymuszenia (otworzTutaj przełącza wyniki i odpina przez wymus)", () => {
    const uklad = reduktorUkladu(ukladDomyslny(rozmowa), { typ: "otworz-obok", zawartosc: plik(wyniki[0], true) });
    const bez = reduktorUkladu(uklad, { typ: "podmien-zawartosc", indeks: 1, zawartosc: plik(wyniki[1], true) });
    expect(bez.panele[1]).toEqual(plik(wyniki[0], true));
    const z = reduktorUkladu(uklad, { typ: "podmien-zawartosc", indeks: 1, zawartosc: plik(wyniki[1], true), wymus: true });
    expect(z.panele[1]).toEqual(plik(wyniki[1], true));
    const odpiety = reduktorUkladu(uklad, { typ: "przypnij", indeks: 1, przypiety: false });
    expect((odpiety.panele[1] as PlikPanelu).przypiety).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
