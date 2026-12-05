// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/przelaczanie-conversations.test.tsx
// Responsibility:   Implements przelaczanie-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Szybkie przełączanie rozmów: spóźniona odpowiedź poprzedniej rozmowy nie trafia do bieżącej.

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, type ConversationDetail } from "../../api";
import { useRozmowa } from "../use-conversation";

function rozmowa(id: string): ConversationDetail {
  return { id, title: `Rozmowa ${id}`, turns: [], files: [], active_run: null };
}

function odroczone<T>() {
  let rozwiaz!: (wartosc: T) => void;
  let odrzuc!: (powod: unknown) => void;
  const obietnica = new Promise<T>((tak, nie) => {
    rozwiaz = tak;
    odrzuc = nie;
  });
  return { obietnica, rozwiaz, odrzuc };
}

afterEach(() => vi.restoreAllMocks());

describe("useRozmowa: przełączanie rozmów", () => {
  it("spóźniona odpowiedź rozmowy A nie zastępuje otwartej rozmowy B", async () => {
    const a = odroczone<ConversationDetail>();
    const b = odroczone<ConversationDetail>();
    vi.spyOn(api, "conversation").mockImplementation((id: string) => (id === "A" ? a.obietnica : b.obietnica));
    const { result } = renderHook(() => useRozmowa({ onUnauthorized: () => undefined }));

    act(() => result.current.open("A"));
    act(() => result.current.open("B"));
    await act(async () => b.rozwiaz(rozmowa("B")));
    await act(async () => a.rozwiaz(rozmowa("A")));

    expect(result.current.currentId).toBe("B");
    expect(result.current.detail?.id).toBe("B");
  });

  it("błąd spóźnionej rozmowy A nie zamyka otwartej rozmowy B", async () => {
    const a = odroczone<ConversationDetail>();
    vi.spyOn(api, "conversation").mockImplementation((id: string) =>
      id === "A" ? a.obietnica : Promise.resolve(rozmowa("B")),
    );
    const { result } = renderHook(() => useRozmowa({ onUnauthorized: () => undefined }));

    act(() => result.current.open("A"));
    await act(async () => result.current.open("B"));
    await act(async () => a.odrzuc(new ApiError(404, "Nie znaleziono rozmowy.")));

    expect(result.current.currentId).toBe("B");
    expect(result.current.detail?.id).toBe("B");
    expect(result.current.error).toBe("");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
