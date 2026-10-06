// Drobne ustalenia wizualne modułów (karta 11.10): przełącznik narzędzi w siatce 2 × 2,
// opisowe kafle bez obrysu przycisku, krótsza podpowiedź w edytorze Stron.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Segmented } from "../modules/_tworczy/ui";

afterEach(cleanup);

const bezObrysu = (element: Element) => !/\bborder\b/.test(element.className);

describe("przełącznik narzędzi Obrazów", () => {
  it("cztery narzędzia stoją w siatce dwóch kolumn", () => {
    render(
      <Segmented
        label="Narzędzie"
        value="a"
        onChange={() => undefined}
        siatka
        options={["a", "b", "c", "d"].map((wartosc) => ({ value: wartosc, label: `Narzędzie ${wartosc}` }))}
      />,
    );
    const grupa = screen.getByRole("radiogroup", { name: "Narzędzie" });
    expect(grupa.className).toContain("grid-cols-2");
    expect(grupa.className).not.toContain("inline-flex");
    expect(screen.getAllByRole("radio")).toHaveLength(4);
  });

  it("bez siatki zostaje jeden łamany rząd", () => {
    render(<Segmented label="Widok" value="a" onChange={() => undefined} options={[{ value: "a", label: "A" }]} />);
    expect(screen.getByRole("radiogroup").className).toContain("inline-flex");
  });
});

describe("opisowe kafle", () => {
  it("wykaz działań Studia nie ma obrysu przycisku", async () => {
    const { module: studio } = await import("../modules/studio");
    render(<studio.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    const kafel = screen.getByText("Transkrypcja").closest("li") as HTMLElement;
    expect(bezObrysu(kafel)).toBe(true);
  });

  it("wykaz możliwości Poczty (moduł niepodłączony) nie ma obrysu przycisku", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ configured: false, accounts: [], error: "" }), { status: 200 })),
    );
    const { module: poczta } = await import("../modules/poczta");
    render(<poczta.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    const kafel = (await screen.findByText(/Szuka w skrzynce konkretnej sprawy/)).closest("li") as HTMLElement;
    expect(bezObrysu(kafel)).toBe(true);
    vi.unstubAllGlobals();
  });
});
