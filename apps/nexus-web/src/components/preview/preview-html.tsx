// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-html.tsx
// Responsibility:   Implements preview-html.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd HTML w izolowanej ramce: sandbox bez allow-same-origin (skrypty nie widzą ciasteczek ani API aplikacji).
// Projekt Kodu: dokument z serwera z nagłówkiem CSP (adresHtml). Pozostałe źródła: srcdoc z meta CSP.

import { useMemo, useState } from "react";
import { Karty, PanelKarty } from "./cards";
import { PodgladTekstu } from "./preview-text";
import type { OpcjeKodu } from "./types";

export const SANDBOX_PODGLADU = "allow-scripts allow-forms";

// Treść na wzór SITE_CSP (backend/nexus/api/modules/pages.py). Dyrektywy „sandbox” i „frame-ancestors”
// nie działają w znaczniku meta – izolację zapewnia atrybut sandbox ramki.
export const CSP_PODGLADU =
  "default-src 'self' https: data: blob:; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com https://cdn.jsdelivr.net " +
  "https://cdnjs.cloudflare.com https://esm.sh https://cdn.tailwindcss.com; " +
  "style-src 'self' 'unsafe-inline' https:; img-src 'self' https: data: blob:; " +
  "font-src 'self' https: data:; media-src 'self' https: data: blob:; connect-src https:; " +
  "frame-src https:; worker-src 'none'; object-src 'none'; base-uri 'self'; form-action https:";

const ZNACZNIK_CSP = `<meta http-equiv="Content-Security-Policy" content="${CSP_PODGLADU}">`;

/** Wstawia meta CSP na początek dokumentu – po doctype, aby nie przełączać strony w tryb zgodności. */
export function dokumentZCsp(html: string): string {
  const poczatek = /^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i.exec(html);
  if (!poczatek) return ZNACZNIK_CSP + html;
  return html.slice(0, poczatek[0].length) + ZNACZNIK_CSP + html.slice(poczatek[0].length);
}

export function RamkaHtml({ tytul, src, srcDoc }: { tytul: string; src?: string; srcDoc?: string }) {
  return (
    <iframe
      title={tytul}
      sandbox={SANDBOX_PODGLADU}
      referrerPolicy="no-referrer"
      src={src}
      srcDoc={srcDoc}
      className="size-full border-0 bg-white"
    />
  );
}

const KARTY = [
  { id: "strona", etykieta: "Strona" },
  { id: "zrodlo", etykieta: "Źródło" },
  { id: "obok", etykieta: "Obok siebie" },
];

export function PodgladHtml({
  tekst,
  nazwa,
  adres,
  opcje,
}: {
  tekst: string;
  nazwa: string;
  /** Adres dokumentu z nagłówkiem CSP po stronie serwera (projekt Kodu); gdy brak – srcdoc. */
  adres?: string;
  opcje: OpcjeKodu;
}) {
  const [karta, ustawKarte] = useState("strona");
  const srcDoc = useMemo(() => (adres ? undefined : dokumentZCsp(tekst)), [adres, tekst]);
  const ramka = <RamkaHtml tytul={`Podgląd strony ${nazwa}`} src={adres} srcDoc={srcDoc} />;
  const zrodlo = <PodgladTekstu tekst={tekst} jezyk="html" nazwa={nazwa} opcje={opcje} />;
  return (
    <div className="flex size-full min-h-0 flex-col">
      <Karty karty={KARTY} aktywna={karta} naZmiane={ustawKarte} etykieta="Widok strony" prefiks="html" />
      <PanelKarty id={karta} prefiks="html">
        {karta === "strona" && ramka}
        {karta === "zrodlo" && zrodlo}
        {karta === "obok" && (
          <div className="grid size-full min-h-0 grid-rows-2 md:grid-cols-2 md:grid-rows-1">
            <div className="min-h-0 border-b border-line md:border-r md:border-b-0">{zrodlo}</div>
            <div className="min-h-0">{ramka}</div>
          </div>
        )}
      </PanelKarty>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
