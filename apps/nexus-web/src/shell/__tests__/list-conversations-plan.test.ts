// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/list-conversations-plan.test.ts
// Responsibility:   Implements list-conversations-plan.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Konto bez asystenta: lista rozmów dostaje 402 `wymagany_plan_z_asystentem`. Interfejs pokazuje wybór
// planu w Nexus Home zamiast czerwonego paska awarii.

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "../../api";
import { useChat, useListaRozmow } from "../use-chat";

const PLANY = "https://danaco-nexus.pl/account/plans";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("lista rozmów na koncie bez asystenta", () => {
  it("nie zgłasza awarii, tylko przekazuje adres wyboru planu", async () => {
    vi.spyOn(api, "conversations").mockRejectedValue(
      new ApiError(402, "Asystent Nexus jest dostępny w planach z asystentem.", "wymagany_plan_z_asystentem", PLANY),
    );
    const onBlad = vi.fn();
    const onWymaganyPlan = vi.fn();
    const { result } = renderHook(() => useListaRozmow({ onUnauthorized: vi.fn(), onBlad, onWymaganyPlan }));
    act(() => result.current.refreshList());
    await waitFor(() => expect(onWymaganyPlan).toHaveBeenCalledWith(PLANY));
    expect(onBlad).not.toHaveBeenCalled();
    expect(result.current.conversations).toEqual([]);
  });

  it("w widoku jednej rozmowy ustawia stan wyboru planu bez komunikatu błędu", async () => {
    vi.spyOn(api, "conversations").mockRejectedValue(new ApiError(402, "x", "wymagany_plan_z_asystentem", PLANY));
    const { result } = renderHook(() => useChat({ onUnauthorized: vi.fn() }));
    act(() => result.current.refreshList());
    await waitFor(() => expect(result.current.wymaganyPlan).toBe(PLANY));
    expect(result.current.error).toBe("");
  });

  it("inna odmowa 402 zostaje zwykłym błędem listy", async () => {
    vi.spyOn(api, "conversations").mockRejectedValue(new ApiError(402, "Brak kredytów.", "brak_kredytow"));
    const onBlad = vi.fn();
    const onWymaganyPlan = vi.fn();
    const { result } = renderHook(() => useListaRozmow({ onUnauthorized: vi.fn(), onBlad, onWymaganyPlan }));
    act(() => result.current.refreshList());
    await waitFor(() => expect(onBlad).toHaveBeenCalled());
    expect(onWymaganyPlan).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
