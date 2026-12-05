// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/not-found.tsx
// Responsibility:   Implements not-found.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Strona „Nie znaleziono strony”: wspólny komponent portalu i aplikacji.
//
// Kontrakt:
//   <NieZnalezionoStrony />                        – wystarcza; bez wymaganych props.
//   adres?     adres, którego nie ma (pokazany w treści; bez niego zdanie o adresie znika).
//   nawiguj?   przejście bez przeładowania (portal przekazuje własne); bez niego odnośniki
//              przeładowują stronę, więc komponent działa też poza portalem (trasa notFound).
//   children?  dodatek pod przyciskami (portal dokłada spis sekcji).
// Strona ma znacznik noindex z tego samego mechanizmu co reszta portalu (`usePozycjonowanie`).
// Adres strony produktu ustala efekt po zamontowaniu: pierwszy render (także prerender) daje „/”,
// bo w oknie aplikacji „/” jest startem aplikacji, a stroną produktu jest „/start”.

import { useEffect, useState, type ReactNode } from "react";
import { jestOknemAplikacji } from "../pwa";
import { adresStronyProduktu } from "../shell/route";
import { usePozycjonowanie } from "./seo";
import { DOKUMENTY_PLATFORMY } from "../account-home";
import { sciezka } from "./routes";
import { DostawcaNawigacji, OdsylaczPrzycisk, type Nawigacja } from "./ui";
import { ZnakRuchu } from "../motion";

const przeladuj: Nawigacja = (adres) => window.location.assign(adres);

export function NieZnalezionoStrony({
  adres,
  nawiguj,
  children,
}: {
  adres?: string;
  nawiguj?: Nawigacja;
  children?: ReactNode;
}) {
  usePozycjonowanie({
    tytul: "Nie znaleziono strony",
    opis: "Pod tym adresem nie ma strony Danaco Nexus. Wróć na stronę produktu, do portalu albo napisz do nas.",
    sciezka: adres ?? "/",
    noindex: true,
  });
  const [adresProduktu, ustawAdresProduktu] = useState("/");
  useEffect(() => ustawAdresProduktu(adresStronyProduktu(jestOknemAplikacji())), []);
  return (
    <DostawcaNawigacji nawiguj={nawiguj ?? przeladuj}>
      <div className="py-16 md:py-20">
        <ZnakRuchu moment="blad" rozmiar={64} />
        <p className="mt-8 inline-flex items-center gap-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase">
          <span aria-hidden="true" className="h-px w-8 bg-current" />
          Błąd 404
        </p>
        <h1
          tabIndex={-1}
          id="portal-tytul"
          className="mt-4 font-heading text-4xl leading-[1.05] font-bold tracking-tighter text-balance text-fg outline-none focus-visible:outline-none md:text-6xl"
        >
          Tu nic nie ma – ale Nexus czeka obok
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          {adres ? (
            <>
              Adres <span className="text-fg">{adres}</span> nie prowadzi do żadnej strony – mógł się zmienić albo zawiera
              literówkę.{" "}
            </>
          ) : (
            "Ten adres nie prowadzi do żadnej strony – mógł się zmienić albo zawiera literówkę. "
          )}
          Wróć na start: Ty mówisz, Nexus robi resztę.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <OdsylaczPrzycisk adres={adresProduktu}>Strona produktu</OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={sciezka("glowna")} wariant="drugorzedny">
            Portal
          </OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={DOKUMENTY_PLATFORMY.kontakt} wariant="drugorzedny">
            Kontakt
          </OdsylaczPrzycisk>
        </div>
        {children}
      </div>
    </DostawcaNawigacji>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
