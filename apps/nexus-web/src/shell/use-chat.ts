// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/use-chat.ts
// Responsibility:   Implements use-chat.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista rozmów i nawigacja po nich. Stan jednej rozmowy (szczegóły, zadanie, strumień) trzyma
// `useRozmowa`; `useChat` łączy oba dla widoków z jedną rozmową naraz (kompaktowy panel
// ?widok=panel, moduły twórcze), a okno robocze bierze `useListaRozmow` i daje każdemu
// panelowi własne `useRozmowa`.

import { useCallback, useMemo, useRef, useState } from "react";
import { api, ApiError, STRONA_LISTY_ROZMOW, type ConversationDetail, type ConversationSummary } from "../api";
import { komunikatDlaKlienta } from "../errors";
import { ADRES_PLANOW, KOD_WYMAGANY_PLAN } from "../account-home";
import { useRozmowa } from "./use-conversation";

interface OpcjeListy {
  /** Wywoływane przy 401 – sesja wygasła albo klucz urządzenia jest nieważny. */
  onUnauthorized: () => void;
  /** Niepowodzenie operacji na liście (odświeżenie, zmiana nazwy, usunięcie) w postaci komunikatu dla klienta. */
  onBlad?: (komunikat: string) => void;
  /** Plan bez asystenta (402 `wymagany_plan_z_asystentem`): adres wyboru planu w Nexus Home. */
  onWymaganyPlan?: (plany: string) => void;
}

/** Lista rozmów konta z odświeżaniem, zmianą nazwy i usuwaniem. */
export function useListaRozmow({ onUnauthorized, onBlad, onWymaganyPlan }: OpcjeListy) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const callbacks = useRef({ onUnauthorized, onBlad, onWymaganyPlan });
  callbacks.current = { onUnauthorized, onBlad, onWymaganyPlan };

  const handleError = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 401) {
      callbacks.current.onUnauthorized();
      return;
    }
    // Konto bez asystenta nie ma rozmów do pokazania; to stan planu, nie awaria listy.
    if (failure instanceof ApiError && failure.status === 402 && failure.kod === KOD_WYMAGANY_PLAN) {
      setConversations([]);
      callbacks.current.onWymaganyPlan?.(failure.plany || ADRES_PLANOW);
      return;
    }
    callbacks.current.onBlad?.(komunikatDlaKlienta(failure));
  }, []);

  // Pełna strona znaczy, że mogą być dalsze rozmowy; odświeżenie prosi o tyle, ile już wczytano.
  const [maWiecej, setMaWiecej] = useState(false);
  const wczytano = useRef(STRONA_LISTY_ROZMOW);

  const zastosuj = useCallback((lista: ConversationSummary[], prosono: number) => {
    setConversations(lista);
    setMaWiecej(lista.length >= prosono);
  }, []);

  const refreshList = useCallback(() => {
    const prosono = wczytano.current;
    api
      .conversations(prosono)
      .then((lista) => zastosuj(lista, prosono))
      .catch(handleError);
  }, [handleError, zastosuj]);

  const wczytajWiecej = useCallback(() => {
    const ostatnia = conversationsRef.current.at(-1);
    if (!ostatnia) return;
    api
      .conversations(STRONA_LISTY_ROZMOW, { przedCzas: ostatnia.updated_at, przedId: ostatnia.id })
      .then((kolejne) => {
        wczytano.current += STRONA_LISTY_ROZMOW;
        zastosuj([...conversationsRef.current, ...kolejne], wczytano.current);
        setMaWiecej(kolejne.length >= STRONA_LISTY_ROZMOW);
      })
      .catch(handleError);
  }, [handleError, zastosuj]);

  const rename = useCallback(
    (id: string, title: string) =>
      api
        .renameConversation(id, title)
        .then(() => refreshList())
        .catch(handleError),
    [refreshList, handleError],
  );

  /** Usuwa rozmowę; prawda, gdy serwer ją usunął. */
  const remove = useCallback(
    (id: string) =>
      api
        .deleteConversation(id)
        .then(() => {
          refreshList();
          return true;
        })
        .catch((failure: unknown) => {
          handleError(failure);
          return false;
        }),
    [refreshList, handleError],
  );

  return { conversations, maWiecej, wczytajWiecej, refreshList, rename, remove, handleError };
}

interface Options {
  /** Wywoływane przy 401 – sesja wygasła albo klucz urządzenia jest nieważny. */
  onUnauthorized: () => void;
  /** Zmiana otwartej rozmowy (na przykład aktualizacja adresu strony). */
  onOpened?: (id: string | null) => void;
}

export function useChat({ onUnauthorized, onOpened }: Options) {
  const odswiez = useRef<() => void>(() => undefined);
  const rozmowa = useRozmowa({ onUnauthorized, onOpened, onListaZmieniona: () => odswiez.current() });
  const lista = useListaRozmow({
    onUnauthorized,
    onBlad: rozmowa.setError,
    onWymaganyPlan: rozmowa.setWymaganyPlan,
  });
  odswiez.current = lista.refreshList;

  // Tytuł nadawany przez serwer po pierwszej wiadomości i zmiana nazwy trafiają też do nagłówka.
  const detail = useMemo<ConversationDetail | null>(() => {
    const biezaca = rozmowa.detail;
    const title = biezaca && lista.conversations.find((item) => item.id === biezaca.id)?.title;
    return biezaca && title && title !== biezaca.title ? { ...biezaca, title } : biezaca;
  }, [rozmowa.detail, lista.conversations]);

  const remove = (id: string) =>
    lista.remove(id).then((usunieta) => {
      if (usunieta && id === rozmowa.currentId) rozmowa.open(null);
    });

  return {
    conversations: lista.conversations,
    currentId: rozmowa.currentId,
    detail,
    activeRun: rozmowa.activeRun,
    error: rozmowa.error,
    setError: rozmowa.setError,
    brakKredytow: rozmowa.brakKredytow,
    setBrakKredytow: rozmowa.setBrakKredytow,
    wymaganyPlan: rozmowa.wymaganyPlan,
    setWymaganyPlan: rozmowa.setWymaganyPlan,
    handleError: rozmowa.handleError,
    refreshList: lista.refreshList,
    open: rozmowa.open,
    send: rozmowa.send,
    stop: rozmowa.stop,
    rename: lista.rename,
    remove,
  };
}

export type ChatState = ReturnType<typeof useChat>;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
