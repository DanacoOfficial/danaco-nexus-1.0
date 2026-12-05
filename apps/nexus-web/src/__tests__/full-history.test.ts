// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/full-history.test.ts
// Responsibility:   Implements full-history.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, type ConversationDetail, type Turn, type UserTurn } from "../api";
import { wczytajPelnaHistorie } from "../full-history";

function tura(id: number): UserTurn {
  return { type: "user", id, text: `wiadomość ${id}`, files: [], created_at: "2026-10-11T10:00:00Z" };
}

function strona(turns: Turn[], najstarszy: number, maWiecej: boolean): ConversationDetail {
  return { id: "r1", title: "Rozmowa", turns, files: [], active_run: null, historia: { ma_wiecej: maWiecej, najstarszy } };
}

describe("wczytajPelnaHistorie", () => {
  afterEach(() => vi.restoreAllMocks());

  it("dokłada starsze strony przed najnowszą, aż do początku rozmowy", async () => {
    const wczytaj = vi
      .spyOn(api, "conversation")
      .mockResolvedValueOnce(strona([tura(5), tura(6)], 5, true))
      .mockResolvedValueOnce(strona([tura(3), tura(4)], 3, true))
      .mockResolvedValueOnce(strona([tura(1), tura(2)], 1, false));

    const wynik = await wczytajPelnaHistorie("r1");

    expect(wynik.turns.map((t) => (t.type === "user" ? t.id : null))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(wynik.historia).toEqual({ ma_wiecej: false, najstarszy: 1 });
    expect(wczytaj.mock.calls.map(([, opcje]) => opcje)).toEqual([undefined, { przed: 5 }, { przed: 3 }]);
  });

  it("odpowiedź bez stronicowania (starszy serwer) wraca bez dalszych próśb", async () => {
    const wczytaj = vi.spyOn(api, "conversation").mockResolvedValueOnce({
      id: "r1",
      title: "Rozmowa",
      turns: [tura(1)],
      files: [],
      active_run: null,
    });

    const wynik = await wczytajPelnaHistorie("r1");

    expect(wynik.turns).toHaveLength(1);
    expect(wczytaj).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
