// Typy kodu referencyjnego pakietu ruchu (`ruch.js` jest kopią 1:1 z motion/stany/kod/ruch.js).
// API opisuje motion/stany/README.md, sekcja „Kod referencyjny i API”.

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
