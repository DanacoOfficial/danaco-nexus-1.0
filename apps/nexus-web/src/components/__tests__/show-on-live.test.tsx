// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/show-on-live.test.tsx
// Responsibility:   Implements show-on-live.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssistantTurn } from "../../api";
import { DostawcaPaneli, adresNaZywo, type OtwieraniePaneli } from "../../shell/panels/context-panels";
import { AssistantMessage } from "../turns";

function tura(nazwa: string, input?: Record<string, unknown>): AssistantTurn {
  return {
    type: "assistant",
    run_id: "11111111-1111-4111-8111-111111111111",
    items: [{ kind: "tool", tool_use_id: "t1", name: nazwa, status: "done", summary: "Gotowe", files: [], input }],
    status: "done",
    error: "",
    created_at: "2026-09-21T06:00:00Z",
  };
}

function panele(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

function pokaz(t: AssistantTurn, k: OtwieraniePaneli | null) {
  const wnetrze = <AssistantMessage turn={t} onPreview={() => undefined} />;
  return render(k ? <DostawcaPaneli value={k}>{wnetrze}</DostawcaPaneli> : wnetrze);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pokaż na żywo", () => {
  it("krok przeglądarki otwiera podgląd na żywo obok rozmowy z adresem strony", async () => {
    const k = panele();
    pokaz(tura("browser_open", { adres: "https://przyklad.pl/oferta" }), k);
    fireEvent.click(await screen.findByRole("button", { name: "Pokaż na żywo" }));
    expect(k.otworzObok).toHaveBeenCalledWith({ rodzaj: "preview-www", adres: adresNaZywo("https://przyklad.pl/oferta") });
  });

  it("kolejne kroki bez adresu otwierają bieżącą sesję przeglądarki", async () => {
    const k = panele();
    pokaz(tura("browser_click", { co: "Cennik" }), k);
    fireEvent.click(await screen.findByRole("button", { name: "Pokaż na żywo" }));
    expect(k.otworzObok).toHaveBeenCalledWith({ rodzaj: "preview-www", adres: "na-zywo:" });
  });

  it("inne narzędzia nie mają przycisku", async () => {
    pokaz(tura("web_fetch_page"), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
  });

  it("poza oknem roboczym przycisku nie ma", async () => {
    pokaz(tura("browser_open", { adres: "https://a.pl" }), null);
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż na żywo" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
