// Nowa rozmowa z pierwszą wiadomością (Studio): jeśli serwer odmówi wysyłki, rozmowa nie zostaje pusta.

import { api } from "../../api";

/** Zakłada rozmowę i wysyła do niej wiadomość; zwraca identyfikator rozmowy.
 *
 * Odmowa serwera (limit zadań naraz, brak dostępu, błąd sieci) cofa założenie rozmowy:
 * bez tego po każdej odmowie w liście rozmów zostawała pusta „Nowa rozmowa”. Błąd leci
 * dalej bez zmian, żeby wywołujący pokazał jego komunikat.
 */
export async function wyslijWNowejRozmowie(prompt: string, plikiId: string[]): Promise<string> {
  const id = (await api.createConversation()).id;
  try {
    await api.sendMessage(id, prompt, plikiId);
  } catch (blad) {
    await api.deleteConversation(id).catch(() => undefined);
    throw blad;
  }
  return id;
}
