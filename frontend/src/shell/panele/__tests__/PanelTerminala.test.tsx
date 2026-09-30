// Panel „terminal” montuje powłokę z modułu terminal i przekazuje projekt.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../terminal", () => ({
  TerminalPowloki: ({ projekt }: { projekt: string }) => <div data-testid="powloka">powłoka {projekt}</div>,
}));

import { PanelTerminala } from "../PanelTerminala";

afterEach(cleanup);

describe("PanelTerminala", () => {
  it("renderuje powłokę dla projektu", () => {
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal", projekt: "sklep" }} />);
    expect(screen.getByTestId("powloka").textContent).toBe("powłoka sklep");
  });

  it("bez projektu prosi o wybór projektu i nie montuje powłoki", () => {
    render(<PanelTerminala zawartosc={{ rodzaj: "terminal" }} />);
    expect(screen.getByText("Wybierz projekt, aby otworzyć terminal.")).toBeTruthy();
    expect(screen.queryByTestId("powloka")).toBeNull();
  });
});
