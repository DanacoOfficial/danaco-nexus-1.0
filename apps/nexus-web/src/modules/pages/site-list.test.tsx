// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/pages/site-list.test.tsx
// Responsibility:   Implements site-list.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stripSitePrefix } from "../_creative/logic";
import { SiteList } from "./site-list";

// Ścieżki w nowym układzie programów (assets/web/…) — frontend bierze je z serwera, nie składa sam.
const PRESET = "/opt/test-programs/assets/web/kit/presets/law-firm";
const SZABLON = "/opt/test-programs/assets/web/kolekcja/szablony/astro-kancelaria";

const KATALOG = {
  dostepny: true,
  presety: [{ preset: "law-firm", nazwa: "Kancelaria prawna", opis: "", sciezka: PRESET }],
  motywy: [],
  szablony: [
    { id: "astro-kancelaria", nazwa: "Kancelaria Astro", charakter: [], podstrony: 5, licencja: "MIT", sciezka: SZABLON },
  ],
};

function serwer() {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/strony/kit") return new Response(JSON.stringify(KATALOG), { status: 200 });
    if (url === "/api/strony" && init?.method === "POST") {
      const { title } = JSON.parse(String(init.body)) as { title: string };
      return new Response(JSON.stringify({ address: "kancelaria", title }), { status: 201 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SiteList", () => {
  it("podaje agentowi katalog presetu i szablonu z odpowiedzi serwera", async () => {
    vi.stubGlobal("fetch", serwer());
    const onOpen = vi.fn();
    render(<SiteList onOpen={onOpen} />);

    fireEvent.click(await screen.findByText("Kancelaria prawna"));
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByText("Kancelaria Astro"));
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(2));

    const [[, zPresetu], [, zSzablonu]] = onOpen.mock.calls as [string, string][];
    // Katalog i identyfikator idą do agenta w ukrytym nagłówku, którego klient nie widzi.
    expect(zPresetu).toContain(`[Wzorzec: law-firm | ${PRESET}]`);
    expect(zSzablonu).toContain(`[Wzorzec: astro-kancelaria | ${SZABLON}]`);
    expect(zPresetu + zSzablonu).not.toContain("/opt/test-programs/web/");
    const widoczne = stripSitePrefix(zPresetu) + stripSitePrefix(zSzablonu);
    expect(widoczne).not.toContain("/danaco/");
    expect(widoczne).not.toMatch(/site_kit_catalog|law-firm/);
  });

  it("pokazuje limit publikacji planu i zapowiedź wycofania strony ponad limit", async () => {
    const strona = {
      address: "druga",
      title: "Druga",
      description: "",
      created_at: "2026-09-01T10:00:00+00:00",
      updated_at: "2026-09-01T10:00:00+00:00",
      published_at: "2026-09-02T10:00:00+00:00",
      published_version: "v1",
      publish_request: null,
      wycofanie_po: "2026-10-13T12:00:00+00:00",
      conversation_id: null,
      versions: [],
      public_url: "/s/druga/",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/strony/_publikacja") {
          return new Response(JSON.stringify({ limit: 1, opublikowane: 2, probny: false }), { status: 200 });
        }
        if (url === "/api/strony/kit") return new Response(JSON.stringify(KATALOG), { status: 200 });
        return new Response(JSON.stringify([strona]), { status: 200 });
      }),
    );
    render(<SiteList onOpen={vi.fn()} />);

    expect(await screen.findByText("Opublikowane strony: 2 z 1 w Twoim planie.")).toBeTruthy();
    const zapowiedz = await screen.findByRole("status");
    expect(zapowiedz.textContent).toContain("Publikacja zostanie wycofana");
  });

  it("bez limitu planu nie dodaje żadnego zdania", async () => {
    vi.stubGlobal("fetch", serwer());
    render(<SiteList onOpen={vi.fn()} />);
    await screen.findByText("Kancelaria prawna");
    expect(screen.queryByText(/Opublikowane pages/)).toBeNull();
    expect(screen.queryByText(/opłaconym planie/)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
