// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/hooks/use-polling.ts
// Responsibility:   Implements use-polling.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Cykliczne odpytywanie API, które nie obciąża serwera z ukrytej karty.

import { useEffect, useRef } from "react";
import { ApiError } from "../api";

/** Czy błąd oznacza utratę dostępu (401/403) — tylko wtedy widok zeruje dane pobierane w tle. */
export function bladDostepu(failure: unknown): boolean {
  return failure instanceof ApiError && (failure.status === 401 || failure.status === 403);
}

/**
 * Wywołuje `fn` co `interwalMs`, ale tylko przy widocznej karcie: tick w tle jest pomijany,
 * a po powrocie do karty (`visibilitychange`) odświeżenie następuje od razu.
 * Pierwsze wywołanie jest po stronie widoku (hak nie uruchamia `fn` przy montowaniu).
 */
export function useOdpytywanie(fn: () => void, interwalMs: number, aktywne = true): void {
  const funkcja = useRef(fn);
  funkcja.current = fn;

  useEffect(() => {
    if (!aktywne) return;
    const tick = () => {
      if (document.visibilityState === "visible") funkcja.current();
    };
    const timer = window.setInterval(tick, interwalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [interwalMs, aktywne]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
