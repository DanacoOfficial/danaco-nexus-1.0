// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/use-conversation.ts
// Responsibility:   Implements use-conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Stan jednej rozmowy: szczegóły, trwające zadanie, śledzenie jego strumienia, wysyłanie i zatrzymywanie.
//
// Każdy widok rozmowy (panel okna roboczego, kompaktowy panel) tworzy własny egzemplarz, więc dwie
// rozmowy obok siebie mają osobne strumienie, błędy i wyniki. Lista rozmów i nawigacja należą do
// `useChat`.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  ApiError,
  FINAL_EVENTS,
  subscribeRun,
  UTRACONO_PODGLAD,
  type AssistantTurn,
  type ConversationDetail,
  type FileInfo,
  type Turn,
} from "../api";
import { komunikatDlaKlienta } from "../errors";
import { kluczWersji, zapomnijWersje } from "../components/versions-work";
import { ADRES_PLANOW, KOD_WYMAGANY_PLAN } from "../account-home";
import { applyRunEvent, emptyAssistantTurn } from "../run-state";

export interface OpcjeRozmowy {
  /** Wywoływane przy 401 – sesja wygasła albo klucz urządzenia jest nieważny. */
  onUnauthorized: () => void;
  /** Zmiana otwartej rozmowy (na przykład utworzenie nowej przy pierwszej wiadomości). */
  onOpened?: (id: string | null) => void;
  /** Rozmowa zmieniła coś widocznego na liście (nowa wiadomość, koniec zadania) – lista ma się odświeżyć. */
  onListaZmieniona?: () => void;
}

export function useRozmowa({ onUnauthorized, onOpened, onListaZmieniona }: OpcjeRozmowy) {
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [activeRun, setActiveRun] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Odmowa z braku kredytów ma własny widok; sam czerwony pasek wyglądałby na awarię.
  const [brakKredytow, setBrakKredytow] = useState(false);
  // Plan bez asystenta (402 `wymagany_plan_z_asystentem`): adres wyboru planu w Nexus Home.
  const [wymaganyPlan, setWymaganyPlan] = useState("");
  // Przełączanie trybu incognito trwa (zakładanie albo kasowanie rozmowy na serwerze).
  const [przelaczaIncognito, setPrzelaczaIncognito] = useState(false);
  // Numer najstarszej wczytanej wiadomości: odświeżenie rozmowy prosi o wszystko od niej, więc
  // starsze strony, które użytkownik już rozwinął, nie znikają po zakończeniu zadania.
  const wczytanoOd = useRef<number | null>(null);
  const wczytujeHistorieRef = useRef(false);
  const [wczytujeHistorie, setWczytujeHistorie] = useState(false);
  const detailRef = useRef<ConversationDetail | null>(null);
  detailRef.current = detail;
  const activeRunRef = useRef<string | null>(null);
  activeRunRef.current = activeRun;
  const currentIdRef = useRef<string | null>(null);
  currentIdRef.current = currentId;
  const unsubscribe = useRef<(() => void) | null>(null);
  const zamontowany = useRef(true);
  const callbacks = useRef({ onUnauthorized, onOpened, onListaZmieniona });
  callbacks.current = { onUnauthorized, onOpened, onListaZmieniona };

  const handleError = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 401) {
      callbacks.current.onUnauthorized();
      return;
    }
    if (failure instanceof ApiError && failure.status === 402) {
      if (failure.kod === KOD_WYMAGANY_PLAN) setWymaganyPlan(failure.plany || ADRES_PLANOW);
      else setBrakKredytow(true);
    }
    setError(komunikatDlaKlienta(failure));
  }, []);

  const refreshList = useCallback(() => callbacks.current.onListaZmieniona?.(), []);

  const follow = useCallback(
    (runId: string, conversationId: string) => {
      unsubscribe.current?.();
      setActiveRun(runId);
      unsubscribe.current = subscribeRun(
        runId,
        (event) => {
          setDetail((current) => {
            if (!current || current.id !== conversationId) return current;
            const turns = current.turns.map((turn) =>
              turn.type === "assistant" && turn.run_id === runId ? applyRunEvent(turn, event) : turn,
            );
            return { ...current, turns };
          });
          if (FINAL_EVENTS.has(event.type)) {
            setActiveRun(null);
            unsubscribe.current = null;
            // Dopisek, którego agent nie zdążył odebrać, otwiera na serwerze następne zadanie
            // tej rozmowy – widok od razu przechodzi do śledzenia go.
            reload.current(conversationId);
            refreshList();
          }
        },
        {
          onFatal: (status) => {
            unsubscribe.current = null;
            setActiveRun(null);
            if (status === 401) {
              callbacks.current.onUnauthorized();
              return;
            }
            // Stan rozmowy z serwera bez ponownego śledzenia – przy 404 śledzenie od razu padłoby
            // znowu. Ponowne otwarcie rozmowy wznawia je, jeśli zadanie jeszcze trwa.
            setError(UTRACONO_PODGLAD);
            reload.current(conversationId, undefined, false);
          },
        },
      );
    },
    [refreshList],
  );

  /**
   * Wczytuje rozmowę z serwera i śledzi jej trwające zadanie (zdarzenia odtwarzane od początku).
   * `sledz = false` – sam stan z serwera, bez śledzenia (po utracie podglądu).
   */
  const load = useCallback(
    (id: string, onFailure?: (failure: unknown) => void, sledz = true) => {
      api
        .conversation(id, wczytanoOd.current === null ? {} : { od: wczytanoOd.current })
        .then((data) => {
          if (data.active_run && sledz) {
            const hasTurn = data.turns.some((turn) => turn.type === "assistant" && turn.run_id === data.active_run?.id);
            if (!hasTurn) data.turns.push(emptyAssistantTurn(data.active_run.id));
            data.turns = data.turns.map((turn) =>
              turn.type === "assistant" && turn.run_id === data.active_run?.id ? { ...turn, items: [], status: "running" } : turn,
            );
          }
          // Odpowiedź może przyjść po przełączeniu na inną rozmowę albo po zamknięciu panelu.
          if (!zamontowany.current || currentIdRef.current !== id) return;
          wczytanoOd.current = data.historia?.najstarszy ?? null;
          setDetail(data);
          if (data.active_run && sledz) follow(data.active_run.id, id);
        })
        .catch((failure: unknown) => {
          if (!zamontowany.current || currentIdRef.current !== id) return;
          (onFailure ?? handleError)(failure);
        });
    },
    [follow, handleError],
  );
  const reload = useRef(load);
  reload.current = load;

  const open = useCallback(
    (id: string | null) => {
      unsubscribe.current?.();
      unsubscribe.current = null;
      setActiveRun(null);
      wczytanoOd.current = null;
      setCurrentId(id);
      currentIdRef.current = id;
      callbacks.current.onOpened?.(id);
      if (!id) {
        setDetail(null);
        return;
      }
      load(id, (failure) => {
        handleError(failure);
        setCurrentId(null);
        currentIdRef.current = null;
        callbacks.current.onOpened?.(null);
      });
    },
    [load, handleError],
  );

  useEffect(() => {
    zamontowany.current = true;
    return () => {
      zamontowany.current = false;
      unsubscribe.current?.();
    };
  }, []);

  // Wypowiedź w trakcie trwającego zadania (na przykład rozpoczętego na czacie) czeka na jego koniec –
  // rozmowa jest jedna, a zadania w niej wykonują się po kolei.
  const waitForIdle = async () => {
    const deadline = Date.now() + 15 * 60 * 1000;
    while (activeRunRef.current && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  };

  /** Wysyła wiadomość (tworzy rozmowę, gdy żadna nie jest otwarta); zwraca identyfikator zadania. */
  const send = async (text: string, files: FileInfo[], voice = false): Promise<string | null> => {
    setBrakKredytow(false);
    setWymaganyPlan("");
    try {
      let conversationId = currentId;
      if (!conversationId) {
        const created = await api.createConversation();
        conversationId = created.id;
        wczytanoOd.current = null;
        setCurrentId(created.id);
        currentIdRef.current = created.id;
        callbacks.current.onOpened?.(created.id);
        setDetail({ id: created.id, title: created.title, turns: [], files: [], active_run: null });
      }
      if (voice) await waitForIdle();
      const wyslana = await api.sendMessage(conversationId, text, files.map((file) => file.id), voice);
      const { run_id } = wyslana;
      if (wyslana.dopisek !== undefined) {
        // Dopisek do trwającej pracy: pojawi się w turze agenta ze strumienia zdarzeń
        // (zdarzenie „dopisek”), więc tu nie powstaje ani tura, ani nowe śledzenie.
        refreshList();
        return run_id;
      }
      if (wyslana.dolaczona) {
        // Wiadomość dołączyła do zadania w kolejce albo otwiera następne po zatrzymywanym:
        // kształt tur zna serwer, więc rozmowa wczytuje się od nowa.
        load(conversationId);
        refreshList();
        return run_id;
      }
      const userTurn: Turn = {
        type: "user",
        id: `local-${run_id}`,
        text,
        files,
        run_id,
        voice,
        created_at: new Date().toISOString(),
      };
      const assistantTurn: AssistantTurn = emptyAssistantTurn(run_id);
      const id = conversationId;
      setDetail((current) =>
        current && current.id === id ? { ...current, turns: [...current.turns, userTurn, assistantTurn] } : current,
      );
      follow(run_id, id);
      refreshList();
      return run_id;
    } catch (failure) {
      handleError(failure);
      return null;
    }
  };

  const stop = () => {
    if (activeRun) api.cancelRun(activeRun).catch(handleError);
  };

  /** Dokłada poprzednią stronę historii przed wczytane tury; ignoruje wywołanie, gdy poprzednie jeszcze trwa. */
  const wczytajWczesniejsze = useCallback(async () => {
    const id = currentIdRef.current;
    const kursor = detailRef.current?.historia?.najstarszy;
    if (!id || kursor === null || kursor === undefined || wczytujeHistorieRef.current) return;
    wczytujeHistorieRef.current = true;
    setWczytujeHistorie(true);
    try {
      const strona = await api.conversation(id, { przed: kursor });
      if (!zamontowany.current || currentIdRef.current !== id) return;
      wczytanoOd.current = strona.historia?.najstarszy ?? wczytanoOd.current;
      setDetail((biezaca) =>
        biezaca && biezaca.id === id
          ? { ...biezaca, turns: [...strona.turns, ...biezaca.turns], historia: strona.historia }
          : biezaca,
      );
    } catch (failure) {
      handleError(failure);
    } finally {
      wczytujeHistorieRef.current = false;
      if (zamontowany.current) setWczytujeHistorie(false);
    }
  }, [handleError]);

  /**
   * Nowa rozmowa w trybie incognito. Powstaje od razu, zanim padnie pierwsze słowo: pliki
   * dodane do pola wiadomości trafiają wtedy prosto do niej i znikają razem z nią.
   */
  const zacznijIncognito = async (): Promise<boolean> => {
    setPrzelaczaIncognito(true);
    try {
      const created = await api.createConversation({ incognito: true });
      wczytanoOd.current = null;
      setCurrentId(created.id);
      currentIdRef.current = created.id;
      callbacks.current.onOpened?.(created.id);
      setDetail({
        id: created.id,
        title: created.title,
        turns: [],
        files: [],
        active_run: null,
        incognito: true,
        incognito_bezczynnosc_min: created.incognito_bezczynnosc_min,
      });
      return true;
    } catch (failure) {
      handleError(failure);
      return false;
    } finally {
      setPrzelaczaIncognito(false);
    }
  };

  /** Kończy rozmowę incognito: serwer kasuje ją z plikami, a panel wraca do nowej rozmowy. */
  const zakonczIncognito = async (): Promise<boolean> => {
    const id = currentIdRef.current;
    if (!id || !detail?.incognito) return false;
    setPrzelaczaIncognito(true);
    try {
      await api.deleteConversation(id);
      // Niewysłany tekst z pola wiadomości też należał do tej rozmowy.
      zapomnijWersje(kluczWersji(id, 0));
      open(null);
      return true;
    } catch (failure) {
      handleError(failure);
      return false;
    } finally {
      setPrzelaczaIncognito(false);
    }
  };

  return {
    currentId,
    detail,
    activeRun,
    error,
    setError,
    brakKredytow,
    setBrakKredytow,
    wymaganyPlan,
    setWymaganyPlan,
    handleError,
    open,
    send,
    stop,
    wczytajWczesniejsze,
    wczytujeHistorie,
    incognito: detail?.incognito === true,
    przelaczaIncognito,
    zacznijIncognito,
    zakonczIncognito,
  };
}

export type RozmowaState = ReturnType<typeof useRozmowa>;

/**
 * Pliki widoczne w rozmowie jako karty, w kolejności pojawienia się: załączniki wypowiedzi
 * użytkownika, pliki z kroków agenta i z dopisków; ten sam plik występuje raz (pierwsze miejsce).
 */
export function plikiRozmowy(turns: readonly Turn[]): FileInfo[] {
  const widziane = new Set<string>();
  const wynik: FileInfo[] = [];
  const dodaj = (pliki: readonly FileInfo[]) => {
    for (const plik of pliki) {
      if (widziane.has(plik.id)) continue;
      widziane.add(plik.id);
      wynik.push(plik);
    }
  };
  for (const turn of turns) {
    if (turn.type === "user") {
      dodaj(turn.files);
      continue;
    }
    for (const item of turn.items) {
      if (item.kind === "tool" || item.kind === "dopisek") dodaj(item.files);
    }
  }
  return wynik;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
