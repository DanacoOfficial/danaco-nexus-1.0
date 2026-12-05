// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/not-found.test.tsx
// Responsibility:   Implements not-found.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Komponent „Nie znaleziono strony”: nagłówek, trzy odnośniki, noindex i użycie poza portalem.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NieZnalezionoStrony } from "./not-found";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

describe("NieZnalezionoStrony", () => {
  it("ma nagłówek pierwszego stopnia bez kropki i trzy odnośniki", () => {
    render(<NieZnalezionoStrony />);
    const naglowek = screen.getByRole("heading", { level: 1 });
    expect(naglowek.textContent).toBe("Tu nic nie ma – ale Nexus czeka obok");
    expect(screen.getByRole("link", { name: "Strona produktu" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Portal" }).getAttribute("href")).toBe("/portal");
    expect(screen.getByRole("link", { name: "Kontakt" }).getAttribute("href")).toBe("https://danaco-nexus.pl/contact");
  });

  it("wyłącza indeksowanie", async () => {
    render(<NieZnalezionoStrony adres="/portal/nie-ma" />);
    await waitFor(() =>
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toMatch(/noindex/),
    );
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it("w oknie aplikacji kieruje stronę produktu na /start", async () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14) NexusAndroid/1.4" });
    render(<NieZnalezionoStrony />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Strona produktu" }).getAttribute("href")).toBe("/start"));
  });

  it("pokazuje adres, którego nie ma, i dodatek z children", () => {
    render(
      <NieZnalezionoStrony adres="/portal/nie-ma">
        <p>Spis</p>
      </NieZnalezionoStrony>,
    );
    expect(screen.getByText("/portal/nie-ma")).toBeTruthy();
    expect(screen.getByText("Spis")).toBeTruthy();
  });

  it("poza portalem przechodzi przez podane nawiguj albo przeładowuje", () => {
    const nawiguj = vi.fn();
    render(<NieZnalezionoStrony nawiguj={nawiguj} />);
    fireEvent.click(screen.getByRole("link", { name: "Kontakt" }));
    expect(nawiguj).toHaveBeenCalledWith("https://danaco-nexus.pl/contact");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
