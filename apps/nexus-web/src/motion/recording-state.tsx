// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/recording-state.tsx
// Responsibility:   Implements recording-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odtwarzacz nagrań z pakietu motion/states.
//
// Pakiet ma 26 ujęć opisujących stany aplikacji (upuszczanie pliku, pusta rozmowa, brak
// wyników, przesyłanie, synchronizacja). Do tej pory używała ich wyłącznie strona produktu
// i katalog „Możliwości” — w samym oknie te stany były wierszem tekstu na pustym tle.

import { useEffect, useRef } from "react";
import { STANY } from "../media/catalog";
import { useOgraniczonyRuch } from "./limited";

/** Identyfikator nagrania stanu — typ pilnuje, że nazwa istnieje w katalogu. */
export type IdStanu = (typeof STANY)[number]["id"];

const WEDLUG_ID = new Map(STANY.map((pozycja) => [pozycja.id, pozycja.zrodla]));

/** Źródła nagrania stanu. Pakiet wydał stany w samym MP4; pole `webm` zostaje na przyszłość. */
export function zrodlaStanu(id: IdStanu): { mp4?: string; webm?: string } | null {
  return WEDLUG_ID.get(id) ?? null;
}

export interface NagranieStanuProps {
  nazwa: IdStanu;
  /** Pętla ma sens tam, gdzie stan trwa (przeciąganie pliku, pusty ekran). */
  petla?: boolean;
  className?: string;
}

/** Nagranie stanu jako warstwa dekoracyjna; przy ograniczonym ruchu nic nie rysuje. */
export function NagranieStanu({ nazwa, petla = true, className = "" }: NagranieStanuProps) {
  const wideo = useRef<HTMLVideoElement>(null);
  const zrodla = zrodlaStanu(nazwa);
  const bezRuchu = useOgraniczonyRuch();

  useEffect(() => {
    const element = wideo.current;
    if (!element) return;
    // Nagranie stanu pojawia się razem ze stanem, więc gra od razu — nie ma tu
    // przewijania, przy którym warto byłoby czekać na pole widzenia.
    void Promise.resolve(element.play()).catch(() => undefined);
  }, [nazwa]);

  if (!zrodla || bezRuchu) return null;
  return (
    <video
      ref={wideo}
      key={nazwa}
      className={className}
      muted
      playsInline
      loop={petla}
      preload="auto"
      aria-hidden="true"
    >
      {zrodla.webm && <source src={zrodla.webm} type="video/webm" />}
      {zrodla.mp4 && <source src={zrodla.mp4} type="video/mp4" />}
    </video>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
