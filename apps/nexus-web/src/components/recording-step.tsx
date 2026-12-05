// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/recording-step.tsx
// Responsibility:   Implements recording-step.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Animacja pracującego narzędzia w karcie kroku.
//
// Do 27 września 2026 karta odtwarzała nagranie z `motion/states/wideo` — a to są plansze
// specyfikacji (tytuł, podpisy skali, oś czasu i miniatura okna aplikacji), przycięte do
// paska 112 px. W karcie widać było ucięty kadr z cudzym interfejsem w środku. Teraz gra sama
// animacja: kod referencyjny pakietu (`motion/states`, kopia 1:1 z motion/states/code) w wersji
// „duża” — pusty obszar wyniku, 160 px — tak jak rysuje ją plansza w rozmiarze 1 : 1.
// Tylko rodzina „praca agenta według narzędzia”; stany i przejścia widoków zostają w katalogu
// „Możliwości”, a narzędzie bez własnej animacji pokazuje sam wiersz kroku.

import { useEffect, useRef } from "react";
import { animacjaKroku } from "../modules/capabilities/motion";
import { ograniczonyRuch } from "../preferences";
import "../motion/states/tools.js";
import "../motion/states/states.css";
import { NexusRuch } from "../motion/states/motion.js";

const ROZMIAR = 160;

export function NagranieKroku({ narzedzie, program }: { narzedzie: string; program?: string }) {
  const miejsce = useRef<HTMLDivElement>(null);
  const animacja = animacjaKroku(narzedzie, program);

  useEffect(() => {
    const element = miejsce.current;
    if (!element || !animacja) return;
    let komponent: ReturnType<typeof NexusRuch.utworz> | null = null;
    try {
      komponent = NexusRuch.utworz(animacja, element, { wariant: "duza", rozmiar: ROZMIAR });
      if (ograniczonyRuch()) komponent.statyczny();
      else komponent.odtworz();
    } catch {
      // Animacja jest ozdobą kroku: brak Web Animations API nie może zasłonić samej pracy.
      komponent = null;
    }
    return () => komponent?.zniszcz();
  }, [animacja]);

  if (!animacja) return null;
  return (
    <div
      className="mt-2.5 ml-7 flex flex-col items-center gap-1 overflow-hidden rounded-xl border border-line/60 bg-app px-3 pt-3 pb-2 text-fg"
      data-animacja-narzedzia={animacja}
    >
      <div ref={miejsce} className="grid place-items-center" style={{ minHeight: ROZMIAR }} aria-hidden="true" />
      <span className="text-xs text-muted">Wynik pojawi się tutaj</span>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
