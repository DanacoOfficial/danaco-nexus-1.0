// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/_creative/use-conversation.ts
// Responsibility:   Implements use-conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rozmowa osadzona w module (Strony, Studio): historia, wysyłanie, strumień zdarzeń zadania.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adresLogowaniaZPowrotem,
  api,
  FINAL_EVENTS,
  subscribeRun,
  UTRACONO_PODGLAD,
  type AssistantTurn,
  type ConversationDetail,
  type FileInfo,
  type RunEvent,
  type Turn,
} from "../../api";
import { wczytajPelnaHistorie } from "../../full-history";
import { applyRunEvent, emptyAssistantTurn } from "../../run-state";
import { errorText } from "./http";

export interface ConversationState {
  detail: ConversationDetail | null;
  running: boolean;
  error: string;
  clearError: () => void;
  send: (text: string, files?: FileInfo[]) => Promise<boolean>;
  stop: () => void;
  reload: () => void;
}

export function useConversation(
  conversationId: string | null,
  onEvent?: (event: RunEvent) => void,
): ConversationState {
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [activeRun, setActiveRun] = useState<string | null>(null);
  const [error, setError] = useState("");
  const unsubscribe = useRef<(() => void) | null>(null);
  const eventHandler = useRef(onEvent);
  eventHandler.current = onEvent;

  /** `sledz = false` — sam stan z serwera, bez przygotowania tury pod odtworzenie zdarzeń. */
  const load = useCallback((id: string, sledz = true) => {
    return wczytajPelnaHistorie(id).then((data) => {
      if (data.active_run && sledz) {
        const runId = data.active_run.id;
        if (!data.turns.some((turn) => turn.type === "assistant" && turn.run_id === runId)) {
          data.turns.push(emptyAssistantTurn(runId));
        }
        data.turns = data.turns.map((turn) =>
          turn.type === "assistant" && turn.run_id === runId ? { ...turn, items: [], status: "running" } : turn,
        );
      }
      setDetail(data);
      return data;
    });
  }, []);

  const follow = useCallback(
    (runId: string, id: string) => {
      unsubscribe.current?.();
      setActiveRun(runId);
      unsubscribe.current = subscribeRun(
        runId,
        (event) => {
          setDetail((current) => {
            if (!current || current.id !== id) return current;
            const turns = current.turns.map((turn) =>
              turn.type === "assistant" && turn.run_id === runId ? applyRunEvent(turn, event) : turn,
            );
            return { ...current, turns };
          });
          eventHandler.current?.(event);
          if (FINAL_EVENTS.has(event.type)) {
            setActiveRun(null);
            unsubscribe.current = null;
            load(id).catch((failure) => setError(errorText(failure)));
          }
        },
        {
          onFatal: (status) => {
            unsubscribe.current = null;
            setActiveRun(null);
            if (status === 401) {
              window.location.assign(adresLogowaniaZPowrotem());
              return;
            }
            setError(UTRACONO_PODGLAD);
            load(id, false).catch((failure) => setError(errorText(failure)));
          },
        },
      );
    },
    [load],
  );

  useEffect(() => {
    setDetail(null);
    setActiveRun(null);
    if (!conversationId) return;
    let cancelled = false;
    load(conversationId)
      .then((data) => {
        if (!cancelled && data.active_run) follow(data.active_run.id, conversationId);
      })
      .catch((failure) => !cancelled && setError(errorText(failure)));
    return () => {
      cancelled = true;
      unsubscribe.current?.();
      unsubscribe.current = null;
    };
  }, [conversationId, load, follow]);

  const send = useCallback(
    async (text: string, files: FileInfo[] = []) => {
      if (!conversationId) return false;
      try {
        const { run_id } = await api.sendMessage(conversationId, text, files.map((file) => file.id));
        const userTurn: Turn = {
          type: "user",
          id: `local-${run_id}`,
          text,
          files,
          run_id,
          created_at: new Date().toISOString(),
        };
        const assistantTurn: AssistantTurn = emptyAssistantTurn(run_id);
        setDetail((current) =>
          current && current.id === conversationId
            ? { ...current, turns: [...current.turns, userTurn, assistantTurn] }
            : current,
        );
        follow(run_id, conversationId);
        return true;
      } catch (failure) {
        setError(errorText(failure));
        return false;
      }
    },
    [conversationId, follow],
  );

  const stop = useCallback(() => {
    if (activeRun) api.cancelRun(activeRun).catch((failure) => setError(errorText(failure)));
  }, [activeRun]);

  const reload = useCallback(() => {
    if (conversationId) load(conversationId).catch((failure) => setError(errorText(failure)));
  }, [conversationId, load]);

  return { detail, running: activeRun !== null, error, clearError: () => setError(""), send, stop, reload };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
