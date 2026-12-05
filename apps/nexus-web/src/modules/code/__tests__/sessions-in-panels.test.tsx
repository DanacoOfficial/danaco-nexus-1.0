// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/sessions-in-panels.test.tsx
// Responsibility:   Implements sessions-in-panels.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 7.5: w oknie roboczym sesje Kodu otwierają się w panelach, a układ projektu wraca po przeładowaniu.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sesje = [
  { id: "sesja-1", title: "Pierwsza sesja", updated_at: "2026-09-29T10:00:00Z" },
  { id: "sesja-2", title: "Druga sesja", updated_at: "2026-09-28T10:00:00Z" },
];

const kodApi = vi.hoisted(() => ({
  projects: vi.fn(),
  tree: vi.fn(),
  file: vi.fn(),
  conversations: vi.fn(),
  createConversation: vi.fn(),
  utworzSesje: vi.fn(),
  status: vi.fn(),
  log: vi.fn(),
}));
const wczytaj = vi.hoisted(() => vi.fn());
const podglad = vi.hoisted(() => vi.fn());

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));
vi.mock("../../../api", async (oryginal) => ({
  ...(await oryginal<typeof import("../../../api")>()),
  api: { conversation: wczytaj, sendMessage: vi.fn(), cancelRun: vi.fn() },
  subscribeRun: vi.fn(() => () => undefined),
}));
vi.mock("../terminal", () => ({ Terminal: () => null }));
vi.mock("../../../components/preview/preview-file", () => ({
  PodgladPliku: (wlasciwosci: Record<string, unknown>) => {
    podglad(wlasciwosci);
    return <p>Podgląd {String(wlasciwosci.nazwa)}</p>;
  },
}));

import { DostawcaPaneli, type OtwieraniePaneli } from "../../../shell/panels/context-panels";
import { KodPage } from "../index";
import { PanelSesjiKodu } from "../panel-session-code";
import { wczytajUklad, zapiszUklad } from "../layout-project";

const strona = (opakowanie?: (dzieci: ReactNode) => ReactNode) => {
  const widok = <KodPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />;
  return render(<>{opakowanie ? opakowanie(widok) : widok}</>);
};

const panele = (): OtwieraniePaneli => ({
  otworzObok: vi.fn(),
  otworzTutaj: vi.fn(),
  dolaczDoRozmowy: vi.fn(),
  wynikiRozmowy: [],
});

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.clear();
  kodApi.projects.mockResolvedValue([{ name: "sklep-demo", git: true, branch: "main", modified: "" }]);
  kodApi.tree.mockResolvedValue({
    path: "",
    entries: [
      { name: "README.md", path: "README.md", type: "file", size: 5 },
      { name: "app.py", path: "app.py", type: "file", size: 5 },
    ],
  });
  kodApi.conversations.mockResolvedValue(sesje);
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.log.mockResolvedValue([]);
  wczytaj.mockResolvedValue({ turns: [], active_run: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("sesje Kodu w panelach okna roboczego", () => {
  it("w oknie roboczym nie ma stałego panelu sesji, a „Nowa sesja” otwiera panel obok", async () => {
    const ctx = panele();
    strona((widok) => <DostawcaPaneli value={ctx}>{widok}</DostawcaPaneli>);
    await screen.findByText("Podgląd README.md");
    expect(screen.queryByRole("complementary", { name: "Sesja kodu" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Sesja" }));
    fireEvent.click(await screen.findByRole("button", { name: "Nowa sesja" }));
    expect(ctx.otworzObok).toHaveBeenCalledWith({ rodzaj: "rozmowa", tryb: "code", projekt: "sklep-demo", id: null });
  });

  it("wybrana sesja z listy otwiera się w panelu z jej identyfikatorem", async () => {
    const ctx = panele();
    strona((widok) => <DostawcaPaneli value={ctx}>{widok}</DostawcaPaneli>);
    await screen.findByText("Podgląd README.md");
    fireEvent.click(screen.getByRole("tab", { name: "Sesja" }));
    fireEvent.click(await screen.findByRole("button", { name: "Otwórz sesję Druga sesja" }));
    expect(ctx.otworzObok).toHaveBeenCalledWith({ rodzaj: "rozmowa", tryb: "code", projekt: "sklep-demo", id: "sesja-2" });
  });

  it("sesja założona w panelu obok od razu pojawia się na liście projektu", async () => {
    const nowa = { id: "sesja-3", title: "Przegląd projektu", updated_at: "2026-10-06T18:00:00Z" };
    let lista: (typeof nowa)[] = [];
    kodApi.conversations.mockImplementation(async () => lista);
    kodApi.createConversation.mockImplementation(async () => {
      lista = [nowa];
      return nowa;
    });
    const ctx = panele();
    render(
      <DostawcaPaneli value={ctx}>
        <KodPage openConversation={() => undefined} openModule={() => undefined} openChat={() => undefined} />
        <PanelSesjiKodu zawartosc={{ rodzaj: "rozmowa", id: null, tryb: "code", projekt: "sklep-demo" }} openConversation={() => undefined} />
      </DostawcaPaneli>,
    );
    await screen.findByText("Podgląd README.md");
    fireEvent.click(screen.getByRole("tab", { name: "Sesja" }));
    expect(await screen.findByText("Projekt nie ma jeszcze sesji.")).toBeTruthy();

    fireEvent.click(await screen.findByRole("button", { name: "Nowa" }));
    await waitFor(() => expect(kodApi.createConversation).toHaveBeenCalledWith("sklep-demo"));
    expect(await screen.findByRole("button", { name: "Otwórz sesję Przegląd projektu" })).toBeTruthy();
    expect(screen.queryByText("Projekt nie ma jeszcze sesji.")).toBeNull();
  });

  it("poza oknem roboczym zostaje dzisiejszy układ z panelem sesji obok", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    expect(screen.getByRole("complementary", { name: "Sesja kodu" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Sesja" })).toBeNull();
  });

  it("panel sesji otwiera sesję wskazaną w zawartości panelu", async () => {
    render(
      <PanelSesjiKodu
        zawartosc={{ rodzaj: "rozmowa", id: "sesja-2", tryb: "code", projekt: "sklep-demo" }}
        openConversation={() => undefined}
      />,
    );
    await waitFor(() => expect(wczytaj).toHaveBeenCalledWith("sesja-2"));
    expect(wczytaj).not.toHaveBeenCalledWith("sesja-1");
    await waitFor(() => expect(wczytajUklad("sklep-demo").sesjaPanelu).toBe("sesja-2"));
  });

  it("panel sesji bez identyfikatora zaczyna od nowej sesji projektu", async () => {
    render(
      <PanelSesjiKodu zawartosc={{ rodzaj: "rozmowa", id: null, tryb: "code", projekt: "sklep-demo" }} openConversation={() => undefined} />,
    );
    await waitFor(() => expect(kodApi.conversations).toHaveBeenCalled());
    expect(await screen.findByText("Nowa sesja")).toBeTruthy();
    expect(wczytaj).not.toHaveBeenCalled();
  });

  it("panel sesji bez projektu prosi o wybór projektu", () => {
    render(<PanelSesjiKodu zawartosc={{ rodzaj: "rozmowa", id: null, tryb: "code" }} openConversation={() => undefined} />);
    expect(screen.getByText("Wybierz projekt w module Kod.")).toBeTruthy();
  });
});

describe("układ projektu po przeładowaniu", () => {
  it("wraca zapamiętany plik i zakładka", async () => {
    zapiszUklad("sklep-demo", { plik: "app.py", zakladka: "historia" });
    strona();
    expect(await screen.findByRole("tab", { name: "Historia", selected: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Pliki" }));
    await screen.findByText("Podgląd app.py");
  });

  it("wybór pliku i podział okna są zapisywane per projekt", async () => {
    strona();
    await screen.findByText("Podgląd README.md");
    fireEvent.click(await screen.findByRole("treeitem", { name: "app.py" }));
    await screen.findByText("Podgląd app.py");
    fireEvent.click(screen.getByRole("button", { name: "Podziel okno" }));
    expect(wczytajUklad("sklep-demo")).toMatchObject({ plik: "app.py", podzial: true });
    expect(wczytajUklad("inny-projekt")).toEqual({});
  });

  it("zapamiętany plik, którego już nie ma, ustępuje opisowi projektu", async () => {
    zapiszUklad("sklep-demo", { plik: "usuniety.py" });
    strona();
    await screen.findByText("Podgląd README.md");
  });

  it("świadomie zamknięty plik nie wraca", async () => {
    zapiszUklad("sklep-demo", { plik: null });
    strona();
    await screen.findByText("Podgląd pliku");
    expect(screen.queryByText(/^Podgląd README/)).toBeNull();
  });

  it("uszkodzona pamięć przeglądarki nie psuje ekranu", () => {
    window.localStorage.setItem("nexus.kod.uklad.sklep-demo", "{nie-json");
    expect(wczytajUklad("sklep-demo")).toEqual({});
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
