// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/motion/states/motion.d.ts
// Responsibility:   Implements motion.d.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Typy kodu referencyjnego pakietu ruchu (`motion.js` jest kopią 1:1 z motion/states/code/motion.js).
// API opisuje motion/states/README.md, rozdz. 6.

/** Komponent animacji: wszystkie animacje WAAPI na wspólnym zegarze. */
export interface Komponent {
  dlugosc: number;
  petla: boolean;
  poza: number;
  animacje: Animation[];
  /** Odtwarzanie natywne (przy `prefers-reduced-motion` samo przechodzi w `statyczny()`). */
  odtworz(): Komponent;
  ustaw(t: number): void;
  /** Kadr „poza” i jedno przejście krycia — dla ograniczonego ruchu. */
  statyczny(): Komponent;
  pauza(): Komponent;
  /** Anuluje animacje i usuwa korzeń — pętla nie trwa po zakończeniu stanu. */
  zniszcz(): void;
}

export interface OpcjeKomponentu {
  wariant?: "mikro" | "duza" | "toast" | "pasek" | "panel";
  /** px; mikro 24–48, duża 160–240. */
  rozmiar?: number;
  poza?: number;
}

export declare const NexusRuch: {
  utworz(id: string, kontener: HTMLElement, opcje?: OpcjeKomponentu): Komponent;
  opis(id: string): { id: string; rodzina: string; nazwa?: string } | null;
  /** Identyfikatory rodziny „praca agenta według narzędzia” (dopisuje je narzedzia.js). */
  NARZEDZIA?: string[];
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
