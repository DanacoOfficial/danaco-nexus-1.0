// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/block-medium.tsx
// Responsibility:   Implements block-medium.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Blok medium: film albo pętla w kadrze z plakatem. Gra bez dźwięku tylko w polu widzenia,
// ma przycisk „Wstrzymaj pokaz” (WCAG 2.2.2), a przy ograniczonym ruchu pokazuje sam plakat
// (albo pierwszą klatkę z przyciskiem odtwarzania, gdy plakatu nie ma).

import { useEffect, useState } from "react";
import { PauseIcon, PlayIcon } from "../components/icons";
import { useOgraniczonyRuch, useWidocznosc } from "../motion";

const PROPORCJE = {
  "16:9": "aspect-video",
  "1:1": "aspect-square",
  "9:16": "aspect-[9/16]",
} as const;

export interface ZrodlaMedium {
  mp4?: string;
  webm?: string;
}

export function BlokMedium({
  zrodla,
  plakat,
  opis,
  kadr = "16:9",
  zrodlaTelefon,
  podpis,
  ramka = true,
  className = "",
}: {
  zrodla?: ZrodlaMedium | null;
  plakat?: string;
  /** Opis dla czytnika ekranu – co widać w kadrze. */
  opis: string;
  kadr?: keyof typeof PROPORCJE;
  /** Kadr pionowy na telefon (poniżej 768 px). */
  zrodlaTelefon?: ZrodlaMedium | null;
  podpis?: string;
  /** Bez ramki – medium jako okładka karty. */
  ramka?: boolean;
  className?: string;
}) {
  const [wideo, widocznaSurowo, zmierzone] = useWidocznosc<HTMLVideoElement>({ ciagla: true, margines: "100px" });
  // Strona z prerenderu jest „widoczna” z założenia – film rusza dopiero po pomiarze.
  const widoczne = widocznaSurowo && zmierzone;
  const bezRuchu = useOgraniczonyRuch();
  const [wstrzymany, setWstrzymany] = useState(false);
  useEffect(() => {
    const film = wideo.current;
    if (!film || bezRuchu) return;
    if (widoczne && !wstrzymany) void Promise.resolve(film.play()).catch(() => undefined);
    else film.pause();
  }, [widoczne, wstrzymany, bezRuchu, wideo]);

  const obramowanie = ramka ? "rounded-2xl border border-line-strong bg-app shadow-floating" : "bg-app";
  const ruchomy = Boolean(zrodla && (zrodla.mp4 || zrodla.webm)) && !(bezRuchu && plakat);
  return (
    <figure className={`relative w-full ${className}`}>
      <div className={`relative overflow-hidden ${obramowanie} ${PROPORCJE[kadr]}`}>
        {ruchomy ? (
          <video
            ref={wideo}
            className="absolute inset-0 size-full object-cover"
            muted
            loop
            playsInline
            poster={plakat}
            controls={bezRuchu}
            preload={plakat ? "none" : "metadata"}
            aria-label={opis}
          >
            {zrodlaTelefon?.webm && <source media="(max-width: 767px)" src={zrodlaTelefon.webm} type="video/webm" />}
            {zrodlaTelefon?.mp4 && <source media="(max-width: 767px)" src={zrodlaTelefon.mp4} type="video/mp4" />}
            {zrodla?.webm && <source src={zrodla.webm} type="video/webm" />}
            {zrodla?.mp4 && <source src={zrodla.mp4} type="video/mp4" />}
          </video>
        ) : (
          plakat && (
            <img src={plakat} alt={opis} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
          )
        )}
        {ruchomy && !bezRuchu && (
          <button
            type="button"
            onClick={() => setWstrzymany((stan) => !stan)}
            aria-label={wstrzymany ? "Wznów pokaz" : "Wstrzymaj pokaz"}
            className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full border border-line bg-app/80 text-fg opacity-80 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100"
          >
            {wstrzymany ? <PlayIcon size={16} aria-hidden="true" /> : <PauseIcon size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      {podpis && <figcaption className="mt-3 text-sm text-subtle">{podpis}</figcaption>}
    </figure>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
