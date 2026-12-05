// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/engine-code.write.test.tsx
// Responsibility:   Implements engine-code.write.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSilnikKodu, zapamietajSilnik } from "../engine-code";

const KLUCZ = "nexus-silnik-kodu";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  zapamietajSilnik("codemirror");
  localStorage.clear();
});

describe("wybór silnika przy odrzuconym zapisie", () => {
  it("setItem rzuca, getItem działa: wybór zmienia się w bieżącej karcie", () => {
    localStorage.setItem(KLUCZ, "codemirror");
    const { result } = renderHook(() => useSilnikKodu());
    expect(result.current[0]).toBe("codemirror");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    act(() => result.current[1]("monaco"));
    expect(result.current[0]).toBe("monaco");
    act(() => result.current[1]("codemirror"));
    expect(result.current[0]).toBe("codemirror");
  });

  it("po udanym zapisie obowiązuje pamięć przeglądarki, także po zmianie z innej karty", () => {
    const { result } = renderHook(() => useSilnikKodu());
    const zapis = vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("zablokowana");
    });
    act(() => result.current[1]("monaco"));
    expect(result.current[0]).toBe("monaco");
    zapis.mockRestore();
    act(() => result.current[1]("codemirror"));
    expect(localStorage.getItem(KLUCZ)).toBe("codemirror");
    localStorage.setItem(KLUCZ, "monaco");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: KLUCZ, newValue: "monaco" }));
    });
    expect(result.current[0]).toBe("monaco");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
