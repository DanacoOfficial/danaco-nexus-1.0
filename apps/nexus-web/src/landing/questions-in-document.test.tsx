// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/questions-in-document.test.tsx
// Responsibility:   Implements questions-in-document.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 4.9: wszystkie pytania są w dokumencie od początku, a dane FAQPage opisują tylko
// pytania obecne w treści strony.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DanePytan } from "./landing";
import { SekcjaPytania } from "./sections";

afterEach(cleanup);

function pozycjeFaq(kontener: HTMLElement): string[] {
  const skrypt = kontener.querySelector('script[type="application/ld+json"]');
  const dane = JSON.parse(skrypt?.textContent ?? "{}");
  expect(dane["@type"]).toBe("FAQPage");
  return dane.mainEntity.map((pozycja: { name: string }) => pozycja.name);
}

describe("pytania strony produktu w dokumencie", () => {
  it("liczba elementów details równa się liczbie pozycji FAQPage", () => {
    const { container } = render(
      <>
        <DanePytan />
        <SekcjaPytania />
      </>,
    );
    const pozycje = pozycjeFaq(container);
    const details = container.querySelectorAll("details.pytanie");
    expect(pozycje.length).toBeGreaterThanOrEqual(21);
    expect(details.length).toBe(pozycje.length);
  });

  it("do kliknięcia widać sześć pytań, reszta jest w dokumencie z klasą hidden", () => {
    const { container } = render(<SekcjaPytania />);
    const details = [...container.querySelectorAll("details.pytanie")];
    expect(details.filter((d) => d.classList.contains("hidden"))).toHaveLength(details.length - 6);
    fireEvent.click(screen.getAllByRole("button", { name: /Pokaż wszystkie pytania/ })[0]);
    expect(container.querySelectorAll("details.pytanie.hidden")).toHaveLength(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
