// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/panel-terminal.test.tsx
// Responsibility:   Implements panel-terminal.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel „terminal” montuje powłokę z modułu terminal i przekazuje projekt.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DostawcaPaneli, type OtwieraniePaneli } from "../context-panels";

vi.mock("../../../terminal", () => ({
  TerminalPowloki: ({ projekt }: { projekt: string }) => <div data-testid="powloka">powłoka {projekt}</div>,
}));

const projekty = vi.fn();
vi.mock("../../../modules/code/api", () => ({ kodApi: { projects: () => projekty() } }));

import { PanelTerminala } from "../panel-terminal";

function kontrakt(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

afterEach(cleanup);

describe("PanelTerminala", () => {
  it("renderuje powłokę dla projektu", () => {
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal", projekt: "sklep" }} />);
    expect(screen.getByTestId("powloka").textContent).toBe("powłoka sklep");
  });

  it("panel ma własny nagłówek pierwszego poziomu, także bez panelu rozmowy", async () => {
    const { unmount } = render(<PanelTerminala zawartosc={{ rodzaj: "terminal", projekt: "sklep" }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Terminal: sklep" })).toBeTruthy();
    unmount();
    projekty.mockResolvedValue([]);
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal" }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Terminal" })).toBeTruthy();
    await screen.findByText("Brak projektów.");
  });

  it("bez projektu prosi o wybór projektu i nie montuje powłoki", async () => {
    projekty.mockResolvedValue([]);
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal" }} />);
    expect(screen.getByText("Wybierz projekt, aby otworzyć terminal.")).toBeTruthy();
    expect(await screen.findByText("Brak projektów.")).toBeTruthy();
    expect(screen.queryByTestId("powloka")).toBeNull();
  });

  it("wybór projektu otwiera terminal tego projektu w tym samym panelu", async () => {
    projekty.mockResolvedValue([{ name: "sklep", git: false, branch: "", modified: "" }]);
    const okno = kontrakt();
    render(
      <DostawcaPaneli value={okno}>
        <PanelTerminala zawartosc={{ rodzaj: "terminal" }} />
      </DostawcaPaneli>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "sklep" }));
    expect(okno.otworzTutaj).toHaveBeenCalledWith({ rodzaj: "terminal", projekt: "sklep" });
  });

  it("błąd wczytania projektów jest komunikowany", async () => {
    projekty.mockRejectedValue(new Error("x"));
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal" }} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Nie udało się wczytać projektów.");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
