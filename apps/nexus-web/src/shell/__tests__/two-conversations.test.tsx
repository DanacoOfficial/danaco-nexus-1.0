// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/two-conversations.test.tsx
// Responsibility:   Implements two-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dwie rozmowy obok siebie: każda z własnym strumieniem, polem wiadomości i zadaniem;
// zdarzenia jednej nie zmieniają drugiej, a Esc zatrzymuje tylko rozmowę z fokusem.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useReducer, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as apiModul from "../../api";
import type { ConversationDetail, RunEvent } from "../../api";
import { reduktorUkladu, type UkladPaneli as StanUkladu } from "../panels/model";
import { UkladPaneli } from "../panels/layout-panels";
import { WidokRozmowy, type OtoczenieRozmowy, type UchwytRozmowy } from "../view-conversations";

vi.mock("../../api", async (oryginal) => {
  const rzeczywisty = await oryginal<typeof import("../../api")>();
  return { ...rzeczywisty, subscribeRun: vi.fn() };
});

interface Strumien {
  onEvent: (zdarzenie: RunEvent) => void;
  zatrzymany: boolean;
}
const strumienie = new Map<string, Strumien>();

const zdarzenie = (typ: string, dane: Record<string, unknown> = {}): RunEvent => ({ id: 1, type: typ, data: dane }) as RunEvent;

function rozmowa(id: string, tytul: string, extra: Partial<ConversationDetail> = {}): ConversationDetail {
  return { id, title: tytul, turns: [], files: [], active_run: null, ...extra };
}

function Uklad({ poczatkowy }: { poczatkowy: StanUkladu }) {
  const [uklad, dispatch] = useReducer(reduktorUkladu, poczatkowy);
  const uchwyty = useRef<Array<UchwytRozmowy | null>>([null, null]);
  const okno: OtoczenieRozmowy = {
    conversations: [],
    entries: [],
    voiceConfig: null,
    panelZwiniety: false,
    przyciskZadan: null,
    glos: null,
    uchwyty,
    panelBezPolaczenia: null,
    panelPaskowCzatu: null,
    panelOdsylacza: null,
    onNieautoryzowany: () => undefined,
    onListaZmieniona: () => undefined,
    onIdRozmowy: () => undefined,
    onNowaRozmowa: () => undefined,
    onOtworzHistorie: () => undefined,
    onPokazPanelRozmow: () => undefined,
    onGlos: () => undefined,
    onGlosZamkniety: () => undefined,
    onPodglad: () => undefined,
    onZadanieWyslane: () => undefined,
    onOtworzModul: () => undefined,
    onPliki: () => undefined,
    onUchwyt: () => undefined,
  };
  return (
    <>
      <output data-testid="stan">{JSON.stringify(uklad)}</output>
      <UkladPaneli
        uklad={uklad}
        dispatch={dispatch}
        szerokoscOkna={1440}
        rendery={{ rozmowa: (z) => <WidokRozmowy id={z.id} okno={okno} /> }}
      />
    </>
  );
}

const DWIE: StanUkladu = {
  panele: [
    { rodzaj: "rozmowa", id: "A" },
    { rodzaj: "rozmowa", id: "B" },
  ],
  proporcja: 0.5,
  aktywny: 0,
};

const lewy = () => screen.getByRole("region", { name: /Panel lewy/ });
const prawy = () => screen.getByRole("region", { name: /Panel prawy/ });
const pole = (panel: HTMLElement) => within(panel).getByLabelText("Wiadomość do Nexusa") as HTMLTextAreaElement;

function wpisz(panel: HTMLElement, tekst: string) {
  fireEvent.change(pole(panel), { target: { value: tekst } });
}

beforeEach(() => {
  localStorage.setItem("nexus:co-tu-jest", "1");
  strumienie.clear();
  vi.mocked(apiModul.subscribeRun).mockImplementation((runId, onEvent) => {
    const strumien: Strumien = { onEvent, zatrzymany: false };
    strumienie.set(runId, strumien);
    return () => {
      strumien.zatrzymany = true;
    };
  });
  vi.spyOn(apiModul.api, "conversation").mockImplementation(async (id: string) => rozmowa(id, `Rozmowa ${id}`));
  vi.spyOn(apiModul.api, "sendMessage").mockImplementation(async (id: string) => ({ run_id: `run-${id}` }));
  vi.spyOn(apiModul.api, "cancelRun").mockResolvedValue({ status: "cancelling" });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function wyslij(panel: HTMLElement, tekst: string) {
  wpisz(panel, tekst);
  await act(async () => {
    fireEvent.click(within(panel).getByRole("button", { name: "Wyślij" }));
  });
}

describe("dwie rozmowy obok siebie", () => {
  it("każdy panel wczytuje własną rozmowę", async () => {
    vi.mocked(apiModul.api.conversation).mockImplementation(async (id: string) =>
      rozmowa(id, `Rozmowa ${id}`, {
        turns: [{ type: "user", id: 1, text: `pytanie ${id}`, files: [], created_at: "2026-09-30T08:00:00Z" }],
      }),
    );
    render(<Uklad poczatkowy={DWIE} />);
    await waitFor(() => expect(within(lewy()).getByText("pytanie A")).toBeTruthy());
    await waitFor(() => expect(within(prawy()).getByText("pytanie B")).toBeTruthy());
    expect(within(lewy()).queryByText("pytanie B")).toBeNull();
    expect(within(prawy()).queryByText("pytanie A")).toBeNull();
  });

  it("wysłanie w obu panelach: każda wiadomość trafia do swojej rozmowy i ma własny strumień", async () => {
    render(<Uklad poczatkowy={DWIE} />);
    await wyslij(lewy(), "tekst do A");
    await wyslij(prawy(), "tekst do B");
    expect(apiModul.api.sendMessage).toHaveBeenCalledWith("A", "tekst do A", [], false);
    expect(apiModul.api.sendMessage).toHaveBeenCalledWith("B", "tekst do B", [], false);
    await waitFor(() => expect([...strumienie.keys()].sort()).toEqual(["run-A", "run-B"]));
    // Pola są niezależne: wysłany tekst nie wraca do drugiego panelu.
    expect(pole(lewy()).value).toBe("");
    expect(pole(prawy()).value).toBe("");
  });

  it("zdarzenia strumienia jednej rozmowy nie zmieniają drugiej", async () => {
    render(<Uklad poczatkowy={DWIE} />);
    await wyslij(lewy(), "tekst do A");
    await wyslij(prawy(), "tekst do B");
    await waitFor(() => expect(strumienie.size).toBe(2));

    act(() => strumienie.get("run-A")!.onEvent(zdarzenie("text.delta", { text: "odpowiedź dla A" })));
    expect(within(lewy()).getByText("odpowiedź dla A")).toBeTruthy();
    expect(within(prawy()).queryByText("odpowiedź dla A")).toBeNull();

    // Koniec zadania A nie kończy zadania B: prawy panel dalej pokazuje „Zatrzymaj”.
    act(() => strumienie.get("run-A")!.onEvent(zdarzenie("run.completed")));
    await waitFor(() => expect(within(lewy()).queryByRole("button", { name: "Zatrzymaj" })).toBeNull());
    expect(within(prawy()).getByRole("button", { name: "Zatrzymaj" })).toBeTruthy();
    expect(strumienie.get("run-B")!.zatrzymany).toBe(false);

    act(() => strumienie.get("run-B")!.onEvent(zdarzenie("text.delta", { text: "odpowiedź dla B" })));
    expect(within(prawy()).getByText("odpowiedź dla B")).toBeTruthy();
    expect(within(lewy()).queryByText("odpowiedź dla B")).toBeNull();
  });

  it("błąd jednej rozmowy (np. limit zadań planu) pojawia się tylko w jej panelu", async () => {
    vi.mocked(apiModul.api.sendMessage).mockImplementation(async (id: string) => {
      if (id === "B") throw new apiModul.ApiError(409, "Plan Pro pozwala na 8 zadań naraz, a w toku jest już 8.");
      return { run_id: `run-${id}` };
    });
    render(<Uklad poczatkowy={DWIE} />);
    await wyslij(prawy(), "zadanie ponad limit");
    expect((await within(prawy()).findByRole("alert")).textContent).toContain("8 zadań naraz");
    expect(within(lewy()).queryByRole("alert")).toBeNull();
  });

  it("Esc zatrzymuje wyłącznie rozmowę z fokusem", async () => {
    render(<Uklad poczatkowy={DWIE} />);
    await wyslij(lewy(), "tekst do A");
    await wyslij(prawy(), "tekst do B");
    await waitFor(() => expect(strumienie.size).toBe(2));

    fireEvent.keyDown(pole(prawy()), { key: "Escape" });
    expect(apiModul.api.cancelRun).toHaveBeenCalledTimes(1);
    expect(apiModul.api.cancelRun).toHaveBeenCalledWith("run-B");

    fireEvent.keyDown(pole(lewy()), { key: "Escape" });
    expect(apiModul.api.cancelRun).toHaveBeenCalledTimes(2);
    expect(apiModul.api.cancelRun).toHaveBeenLastCalledWith("run-A");
  });

  it("Esc bez fokusu dotyczy rozmowy panelu aktywnego, nie obu", async () => {
    render(<Uklad poczatkowy={{ ...DWIE, aktywny: 1 }} />);
    await wyslij(lewy(), "tekst do A");
    await wyslij(prawy(), "tekst do B");
    await waitFor(() => expect(strumienie.size).toBe(2));
    (document.activeElement as HTMLElement | null)?.blur();

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(apiModul.api.cancelRun).toHaveBeenCalledTimes(1);
    expect(apiModul.api.cancelRun).toHaveBeenCalledWith("run-B");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
