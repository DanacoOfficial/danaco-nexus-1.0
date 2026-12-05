// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-markdown.tsx
// Responsibility:   Implements preview-markdown.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd Markdown: karty „Podgląd / Źródło / Obok siebie”; treść oczyszczana przez DOMPurify.

import { useState, type MouseEvent } from "react";
import { useNexusOne } from "../../nexus-one";
import { Markdown } from "../markdown";
import { Karty, PanelKarty } from "./cards";
import { PodgladTekstu } from "./preview-text";
import type { OpcjeKodu } from "./types";

/** Odnośniki w dokumencie nie mogą przenosić aplikacji: zewnętrzne otwiera nowa karta, reszta stoi. */
export function blokujOdsylaczeWewnetrzne(event: MouseEvent<HTMLElement>): void {
  const odnosnik = (event.target as HTMLElement).closest("a");
  if (!odnosnik) return;
  const adres = odnosnik.getAttribute("href") ?? "";
  if (!/^(https?:|mailto:|nexus:\/\/nexus-newtab\/)/i.test(adres) && !adres.startsWith("#")) event.preventDefault();
}

export function DokumentMarkdown({ tekst }: { tekst: string }) {
  const nexusOne = useNexusOne();
  return (
    <div className="size-full overflow-auto p-4 md:p-6" onClick={blokujOdsylaczeWewnetrzne}>
      <div className="mx-auto max-w-prose">
        <Markdown text={tekst} proza nexusOne={nexusOne} />
      </div>
    </div>
  );
}

const KARTY = [
  { id: "podglad", etykieta: "Podgląd" },
  { id: "zrodlo", etykieta: "Źródło" },
  { id: "obok", etykieta: "Obok siebie" },
];

export function PodgladMarkdown({ tekst, nazwa, opcje }: { tekst: string; nazwa: string; opcje: OpcjeKodu }) {
  const [karta, ustawKarte] = useState("podglad");
  return (
    <div className="flex size-full min-h-0 flex-col">
      <Karty karty={KARTY} aktywna={karta} naZmiane={ustawKarte} etykieta="Widok dokumentu" prefiks="md" />
      <PanelKarty id={karta} prefiks="md">
        {karta === "podglad" && <DokumentMarkdown tekst={tekst} />}
        {karta === "zrodlo" && <PodgladTekstu tekst={tekst} jezyk="markdown" nazwa={nazwa} opcje={opcje} />}
        {karta === "obok" && (
          <div className="grid size-full min-h-0 grid-rows-2 md:grid-cols-2 md:grid-rows-1">
            <div className="min-h-0 border-b border-line md:border-r md:border-b-0">
              <PodgladTekstu tekst={tekst} jezyk="markdown" nazwa={nazwa} opcje={opcje} />
            </div>
            <div className="min-h-0">
              <DokumentMarkdown tekst={tekst} />
            </div>
          </div>
        )}
      </PanelKarty>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
