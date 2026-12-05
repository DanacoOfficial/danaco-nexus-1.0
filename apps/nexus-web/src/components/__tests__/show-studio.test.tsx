// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/__tests__/show-studio.test.tsx
// Responsibility:   Implements show-studio.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssistantTurn } from "../../api";
import { DostawcaPaneli, type OtwieraniePaneli } from "../../shell/panels/context-panels";
import { AssistantMessage } from "../turns";

function tura(nazwa: string, input?: Record<string, unknown>): AssistantTurn {
  return {
    type: "assistant",
    run_id: "11111111-1111-4111-8111-111111111111",
    items: [{ kind: "tool", tool_use_id: "t1", name: nazwa, status: "done", summary: "Gotowe", files: [], input }],
    status: "done",
    error: "",
    created_at: "2026-10-10T06:00:00Z",
  };
}

function panele(): OtwieraniePaneli {
  return { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
}

function pokaz(t: AssistantTurn, k: OtwieraniePaneli) {
  return render(
    <DostawcaPaneli value={k}>
      <AssistantMessage turn={t} onPreview={() => undefined} />
    </DostawcaPaneli>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Pokaż ekran studia", () => {
  it("krok srodowisko ze strefą studia otwiera panel Studio obok rozmowy", async () => {
    const k = panele();
    pokaz(tura("srodowisko", { operacja: "start", strefa: "design-studio", profil: "grafika" }), k);
    fireEvent.click(await screen.findByRole("button", { name: "Pokaż ekran studia" }));
    expect(k.otworzObok).toHaveBeenCalledWith({ rodzaj: "podglad-studia" });
  });

  it("inne strefy środowisk i inne narzędzia nie mają przycisku", async () => {
    pokaz(tura("srodowisko", { operacja: "start", strefa: "linux" }), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż ekran studia" })).toBeNull();
    cleanup();
    pokaz(tura("web_fetch_page"), panele());
    await screen.findByText("Gotowe");
    expect(screen.queryByRole("button", { name: "Pokaż ekran studia" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
