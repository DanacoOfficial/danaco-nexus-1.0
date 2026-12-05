// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/full-history.ts
// Responsibility:   Implements full-history.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduły bez przycisku „starsze wiadomości” (twórcze, sesje Kodu) czytają całą historię.

import { api, type ConversationDetail } from "./api";

export async function wczytajPelnaHistorie(id: string): Promise<ConversationDetail> {
  const pierwsza = await api.conversation(id);
  const tury = [...pierwsza.turns];
  let biezaca = pierwsza;
  while (biezaca.historia?.ma_wiecej && biezaca.historia.najstarszy !== null) {
    biezaca = await api.conversation(id, { przed: biezaca.historia.najstarszy });
    tury.unshift(...biezaca.turns);
  }
  const najstarszy = biezaca.historia?.najstarszy ?? null;
  return { ...pierwsza, turns: tury, historia: { ma_wiecej: false, najstarszy } };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
