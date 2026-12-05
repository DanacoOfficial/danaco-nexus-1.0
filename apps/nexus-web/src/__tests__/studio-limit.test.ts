// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/studio-limit.test.ts
// Responsibility:   Implements studio-limit.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Studio: odmowa z powodu limitu zadań nie zostawia pustej „Nowej rozmowy”.

import { beforeEach, describe, expect, it, vi } from "vitest";

const utworz = vi.fn();
const wyslij = vi.fn();
const usun = vi.fn();
vi.mock("../api", () => ({
  api: {
    createConversation: (...args: unknown[]) => utworz(...args),
    sendMessage: (...args: unknown[]) => wyslij(...args),
    deleteConversation: (...args: unknown[]) => usun(...args),
  },
}));
import { wyslijWNowejRozmowie } from "../modules/_creative/new-conversation";

beforeEach(() => {
  utworz.mockReset().mockResolvedValue({ id: "r-1" });
  wyslij.mockReset();
  usun.mockReset().mockResolvedValue({ ok: true });
});

describe("nowa rozmowa w Studiu", () => {
  it("zwraca identyfikator, gdy wysyłka się uda", async () => {
    wyslij.mockResolvedValue({ run_id: "z-1" });

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).resolves.toBe("r-1");

    expect(wyslij).toHaveBeenCalledWith("r-1", "Zrób napisy", ["p1"]);
    expect(usun).not.toHaveBeenCalled();
  });

  it("po odmowie limitu usuwa świeżo założoną rozmowę i oddaje błąd", async () => {
    const odmowa = Object.assign(new Error("Plan Osobisty pozwala na 4 zadania naraz, a w toku jest już 4."), {
      status: 409,
    });
    wyslij.mockRejectedValue(odmowa);

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).rejects.toBe(odmowa);

    expect(usun).toHaveBeenCalledWith("r-1");
  });

  it("nieudane sprzątanie nie zasłania pierwotnego błędu", async () => {
    const odmowa = Object.assign(new Error("limit"), { status: 409 });
    wyslij.mockRejectedValue(odmowa);
    usun.mockRejectedValue(new Error("sieć"));

    await expect(wyslijWNowejRozmowie("x", [])).rejects.toBe(odmowa);
  });

  it.each([0, 502])("przy braku sieci i błędzie serwera (%i) rozmowa zostaje – mogła już przyjąć pliki", async (kod) => {
    const blad = Object.assign(new Error("Brak połączenia z serwerem."), { status: kod });
    wyslij.mockRejectedValue(blad);

    await expect(wyslijWNowejRozmowie("Zrób napisy", ["p1"])).rejects.toBe(blad);

    expect(usun).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
