// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/typography.ts
// Responsibility:   Implements typography.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Twarde spacje w tekstach strony produktu i portalu — te same reguły co w wiadomościach
// (`narzedzia/mail/system.py`, funkcja `typografia`): jednoliterowy spójnik albo przyimek nie
// zostaje na końcu wiersza, myślnik nie zaczyna wiersza, liczba nie odrywa się od jednostki,
// a skrót od tego, co po nim stoi.
//
// Filtr działa na gotowym drzewie dokumentu, a nie na każdym tekście z osobna: teksty strony
// leżą w stałych, w JSX i w materiałach z serwera, więc tylko tak obejmuje wszystkie, także
// dopisane później. Wyrażenia bez patrzenia wstecz — Safari przed 16.4 go nie zna, a pakiet
// strony nie może się przez to nie wczytać.

import { useEffect, type RefObject } from "react";

export const NBSP = " ";

const JEDNOLITEROWE = /([aiouwzAIOUWZ])\s+(?=\S|$)/gu;
/** Znak, po którym litera jest częścią słowa, skrótu albo adresu, a nie osobnym wyrazem. */
const PRZED_WYRAZEM = /[\p{L}\p{N}_.@/]/u;
/** Pauza „—” i półpauza „–”: teksty strony używają obu, a żadna nie zaczyna wiersza. */
const PRZED_MYSLNIKIEM = /(\S) +([–—])/g;
const LICZBA_I_JEDNOSTKA = /(\d) +(?=[A-Za-zżźćńółęąśŻŹĆŃÓŁĘĄŚ%×])/g;
const SKROTY = /(^|[^\p{L}\p{N}])(rozdz\.|pkt|ust\.|art\.|nr|ok\.|np\.|tzw\.) +/gu;

/** Elementy, których tekstu nie ruszamy: kod, pola edycji, skrypty (na przykład dane strukturalne). */
const POMIJANE = "script, style, textarea, pre, code, kbd, samp, svg, [contenteditable]";

export function typografia(tekst: string): string {
  return tekst
    .replace(JEDNOLITEROWE, (calosc, litera: string, miejsce: number, zrodlo: string) =>
      miejsce > 0 && PRZED_WYRAZEM.test(zrodlo[miejsce - 1]) ? calosc : litera + NBSP,
    )
    .replace(PRZED_MYSLNIKIEM, `$1${NBSP}$2`)
    .replace(LICZBA_I_JEDNOSTKA, `$1${NBSP}`)
    .replace(SKROTY, `$1$2${NBSP}`);
}

function popraw(wezel: Text): void {
  if (wezel.parentElement?.closest(POMIJANE)) return;
  const tekst = wezel.nodeValue ?? "";
  const poprawiony = typografia(tekst);
  if (poprawiony !== tekst) wezel.nodeValue = poprawiony;
}

/** Poprawia wszystkie węzły tekstowe w poddrzewie (albo sam węzeł tekstowy). */
export function poprawTypografie(korzen: Node): void {
  if (korzen.nodeType === Node.TEXT_NODE) {
    popraw(korzen as Text);
    return;
  }
  const spacer = document.createTreeWalker(korzen, NodeFilter.SHOW_TEXT);
  for (let wezel = spacer.nextNode(); wezel; wezel = spacer.nextNode()) popraw(wezel as Text);
}

/**
 * Twarde spacje w całym elemencie i w tym, co React dopisze później (zmiana strony, dane
 * z serwera). Zmiana węzła przez filtr wraca do obserwatora, ale drugi przebieg nie ma już
 * czego poprawiać, więc pętli nie ma.
 */
export function useTypografia(korzen: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = korzen.current;
    if (!element || typeof MutationObserver === "undefined") return;
    poprawTypografie(element);
    const obserwator = new MutationObserver((zmiany) => {
      for (const zmiana of zmiany) {
        if (zmiana.type === "characterData") poprawTypografie(zmiana.target);
        else zmiana.addedNodes.forEach((wezel) => poprawTypografie(wezel));
      }
    });
    obserwator.observe(element, { subtree: true, childList: true, characterData: true });
    return () => obserwator.disconnect();
  }, [korzen]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
