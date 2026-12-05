// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/panel-preview-www.test.tsx
// Responsibility:   Implements panel-preview-www.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel „podglad-www”: adres strony własnej otwiera podgląd z inspekcją, a wybrany element trafia do rozmowy.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DolaczenieDoRozmowy } from "../../../components/preview-www/types";
import { DostawcaPaneli, type OtwieraniePaneli } from "../context-panels";

const podglad = vi.hoisted(() => ({
  props: [] as { korzen?: string; sciezka?: string; zrzuty?: boolean; naDolaczDoRozmowy?: (d: DolaczenieDoRozmowy) => void }[],
}));

vi.mock("../../../components/preview-www/preview-www", () => ({
  PodgladWww: (props: { korzen?: string; sciezka?: string; zrzuty?: boolean; naDolaczDoRozmowy?: (d: DolaczenieDoRozmowy) => void }) => {
    podglad.props.push(props);
    return (
      <button type="button" onClick={() => props.naDolaczDoRozmowy?.({ opis: "Popraw ten element", selektor: "h1", html: "<h1>A</h1>" })}>
        Popraw
      </button>
    );
  },
}));

const zrodloProbne = vi.hoisted(() => ({
  subskrybuj: () => () => undefined,
  wlaczWskazywanie: () => undefined,
  wylaczWskazywanie: () => undefined,
  pobierzWezel: async () => null,
  zrzut: async () => new Blob(["png"], { type: "image/png" }),
}));

const naZywo = vi.hoisted(() => ({ props: [] as { adresPoczatkowy?: string }[] }));

vi.mock("../../../components/preview-www/browser-on-live", () => ({
  PrzegladarkaNaZywo: (props: { adresPoczatkowy?: string; renderujNarzedzia?: (zrodlo: unknown) => ReactNode }) => {
    naZywo.props.push(props);
    return <section aria-label="Przeglądarka na żywo">{props.renderujNarzedzia?.(zrodloProbne)}</section>;
  },
}));

import { PanelPodgladuWww } from "../panel-preview-www";

afterEach(() => {
  cleanup();
  podglad.props.length = 0;
  naZywo.props.length = 0;
  vi.unstubAllGlobals();
});

function kontekst(dolacz = vi.fn()): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: dolacz, wynikiRozmowy: [] };
}

describe("PanelPodgladuWww", () => {
  it("adres szkicu strony otwiera podgląd z korzeniem i ścieżką", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "/api/strony/pracownia/podglad/tok/cennik.html" }} />);
    expect(podglad.props.at(-1)).toMatchObject({ korzen: "/api/strony/pracownia/podglad/tok/", sciezka: "cennik.html" });
  });

  it("zaznaczony element trafia do rozmowy w oknie", () => {
    const dolacz = vi.fn();
    render(
      <DostawcaPaneli value={kontekst(dolacz)}>
        <PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "/api/strony/x/podglad/tok/" }} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Popraw" }));
    expect(dolacz).toHaveBeenCalledWith("Popraw ten element\nSelektor: `h1`\n```html\n<h1>A</h1>\n```");
  });

  it("zrzuty są włączone w ramce podglądu (bez zrzuty={false})", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "/api/strony/x/podglad/tok/" }} />);
    expect(podglad.props.at(-1)?.zrzuty).not.toBe(false);
  });

  it("zrzut z narzędzi dochodzi do rozmowy jako załącznik obrazu z nazwą i typem", async () => {
    const dolacz = vi.fn();
    render(
      <DostawcaPaneli value={kontekst(dolacz)}>
        <PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "/api/strony/x/podglad/tok/" }} />
      </DostawcaPaneli>,
    );
    const zrzut = new Blob(["png"], { type: "image/png" });
    podglad.props.at(-1)?.naDolaczDoRozmowy?.({ opis: "Zrzut ekranu podglądu", zrzut });
    expect(dolacz).toHaveBeenCalledTimes(1);
    const [tekst, zrodlo, zalacznik] = dolacz.mock.calls[0]!;
    expect(tekst).toBe("Zrzut ekranu podglądu");
    expect(zrodlo).toBeUndefined();
    expect(zalacznik).toMatchObject({ mime: "image/png", blob: zrzut });
    expect(zalacznik.nazwa).toMatch(/^zrzut-podgladu-\d{8}-\d{6}\.png$/);
  });

  it("przeglądarka na żywo: przycisk „Zrzut ekranu do rozmowy” jest widoczny i dołącza obraz", async () => {
    const dolacz = vi.fn();
    render(
      <DostawcaPaneli value={kontekst(dolacz)}>
        <PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "na-zywo:" }} />
      </DostawcaPaneli>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Zrzut ekranu do rozmowy" }));
    await waitFor(() => expect(dolacz).toHaveBeenCalled());
    expect(dolacz.mock.calls[0]![0]).toBe("Zrzut ekranu podglądu");
    expect(dolacz.mock.calls[0]![2]).toMatchObject({ mime: "image/png" });
  });

  it("adres projektu Kodu z sesją zamienia na adres z podpisem", async () => {
    const pobierz = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ adres: "/api/kod/podglad/tok/sklep/" }) });
    vi.stubGlobal("fetch", pobierz);
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "/api/kod/projekty/sklep/podglad/index.html" }} />);
    expect(screen.getByText("Wczytywanie podglądu…")).toBeTruthy();
    await waitFor(() => expect(podglad.props.at(-1)).toMatchObject({ korzen: "/api/kod/podglad/tok/sklep/", sciezka: "index.html" }));
    expect(pobierz.mock.calls[0]?.[0]).toBe("/api/kod/projekty/sklep/podglad-adres");
  });

  it("obcy adres nie otwiera ramki", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "https://example.com/" }} />);
    expect(screen.getByText(/nie jest stroną z projektu/)).toBeTruthy();
    expect(podglad.props).toHaveLength(0);
  });

  it("adres z przedrostkiem na-zywo: otwiera przeglądarkę na żywo, nie podgląd strony", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "na-zywo:https://przyklad.pl/" }} />);
    expect(screen.getByRole("region", { name: "Przeglądarka na żywo" })).toBeTruthy();
    expect(naZywo.props.at(-1)).toEqual({ adresPoczatkowy: "https://przyklad.pl/", renderujNarzedzia: expect.any(Function) });
    expect(podglad.props).toHaveLength(0);
  });

  it("sam przedrostek oznacza bieżącą sesję przeglądarki konta", () => {
    render(<PanelPodgladuWww zawartosc={{ rodzaj: "preview-www", adres: "na-zywo:" }} />);
    expect(naZywo.props.at(-1)?.adresPoczatkowy).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
