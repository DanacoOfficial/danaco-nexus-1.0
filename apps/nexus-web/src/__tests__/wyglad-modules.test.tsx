// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/wyglad-modules.test.tsx
// Responsibility:   Implements wyglad-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Drobne ustalenia wizualne modułów: przełącznik narzędzi w siatce 2 × 2,
// opisowe kafle bez obrysu przycisku, krótsza podpowiedź w edytorze Stron.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Segmented } from "../modules/_creative/ui";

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
    const { module: poczta } = await import("../modules/mail");
    render(<poczta.Page openConversation={vi.fn()} openModule={vi.fn()} openChat={vi.fn()} />);

    const kafel = (await screen.findByText(/Szuka w skrzynce konkretnej sprawy/)).closest("li") as HTMLElement;
    expect(bezObrysu(kafel)).toBe(true);
    vi.unstubAllGlobals();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
