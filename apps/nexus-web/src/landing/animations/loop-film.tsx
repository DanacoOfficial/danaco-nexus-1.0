// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/loop-film.tsx
// Responsibility:   Implements loop-film.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Film sekcji jako pętla bez dźwięku: rusza w kadrze, plakat dociąga się dopiero przy zbliżeniu,
// plik wideo – dopiero przy odtwarzaniu (`preload="none"`). Przy ograniczonym ruchu stoi plakat
// z przyciskami odtwarzacza. Na telefonie przeglądarka bierze kadr pionowy, jeśli istnieje.

import { useEffect } from "react";

import { KAMPANIA } from "../../media/catalog";
import type { Kampania } from "../../media/catalog-types";
import { useGra } from "./play";

const TELEFON = "(max-width: 639px)";

function pozycja(temat: string, kadr: string): Kampania | undefined {
  return (KAMPANIA as readonly Kampania[]).find((p) => p.temat === temat && p.kadr === kadr);
}

export function PetlaFilmu({ temat, opis, pion = false, kadr = "16:9" }: { temat: string; opis: string; pion?: boolean; kadr?: string }) {
  const { wezel, gra, blisko, ograniczony } = useGra<HTMLVideoElement>("300px");
  const film = pozycja(temat, kadr);
  const pionowy = pion ? pozycja(temat, "9:16") : undefined;

  useEffect(() => {
    const el = wezel.current;
    if (!el) return;
    if (gra) void Promise.resolve(el.play?.()).catch(() => undefined);
    else if (!el.paused) el.pause();
  }, [gra, wezel]);

  if (!film) return null;
  return (
    <video
      ref={wezel}
      className={`petla-filmu w-full rounded-lg border border-line bg-app object-cover ${kadr === "9:16" ? "aspect-[9/16]" : pionowy ? "aspect-[9/16] sm:aspect-video" : "aspect-video"}`}
      poster={blisko ? film.plakat : undefined}
      muted
      loop
      playsInline
      controls={ograniczony}
      preload="none"
      aria-label={opis}
    >
      {pionowy?.zrodla.webm && <source media={TELEFON} src={pionowy.zrodla.webm} type="video/webm" />}
      {pionowy?.zrodla.mp4 && <source media={TELEFON} src={pionowy.zrodla.mp4} type="video/mp4" />}
      {film.zrodla.webm && <source src={film.zrodla.webm} type="video/webm" />}
      {film.zrodla.mp4 && <source src={film.zrodla.mp4} type="video/mp4" />}
      {film.napisy.pl && <track kind="captions" srcLang="pl" label="Polski" src={film.napisy.pl} />}
    </video>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
