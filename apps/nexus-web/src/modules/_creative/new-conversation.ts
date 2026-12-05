// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_creative/new-conversation.ts
// Responsibility:   Implements new-conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Nowa rozmowa z pierwszą wiadomością (Studio): jeśli serwer odmówi wysyłki, rozmowa nie zostaje pusta.

import { api } from "../../api";

/** Czy serwer na pewno odrzucił wiadomość (kod 4xx: limit zadań, brak kredytów, brak dostępu).
 *
 * Tylko wtedy rozmowę można bezpiecznie usunąć. Przy braku sieci (kod 0) i błędzie 5xx serwer
 * mógł wiadomość przyjąć i przypiąć do rozmowy wysłane pliki – usunięcie rozmowy skasowałoby je.
 */
function odmowaSerwera(blad: unknown): boolean {
  const kod = (blad as { status?: unknown } | null)?.status;
  return typeof kod === "number" && kod >= 400 && kod < 500;
}

/** Zakłada rozmowę i wysyła do niej wiadomość; zwraca identyfikator rozmowy.
 *
 * Odmowa serwera (limit zadań naraz, brak kredytów, brak dostępu) cofa założenie rozmowy:
 * bez tego po każdej odmowie w liście rozmów zostawała pusta „Nowa rozmowa”. Błąd leci
 * dalej bez zmian, żeby wywołujący pokazał jego komunikat.
 */
export async function wyslijWNowejRozmowie(prompt: string, plikiId: string[]): Promise<string> {
  const id = (await api.createConversation()).id;
  try {
    await api.sendMessage(id, prompt, plikiId);
  } catch (blad) {
    if (odmowaSerwera(blad)) await api.deleteConversation(id).catch(() => undefined);
    throw blad;
  }
  return id;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
