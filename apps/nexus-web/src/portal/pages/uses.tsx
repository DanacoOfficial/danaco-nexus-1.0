// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/uses.tsx
// Responsibility:   Implements uses.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zastosowania: osiem sytuacji, w których Nexus zastępuje kilka programów i pół dnia pracy.
//
// Strona istnieje, bo wykaz narzędzi odpowiada na pytanie „co potrafi”, a nie „po co mi to”.
// Każde zastosowanie ma animację kampanijną z pakietu promocja/kampania i wskazuje narzędzia,
// które naprawdę wykonują pracę.

import { KAMPANIA } from "../../media/catalog";
import { DZIEDZINY } from "../../data/tools";
import { ZASTOSOWANIA, type Zastosowanie } from "../../data/uses";
import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { sciezka } from "../routes";
import { NaglowekStrony, OdsylaczPrzycisk } from "../ui";
import { BlokMedium, Karta, SiatkaKart, Wezwanie } from "../../website";
import { ADRES_ZALOZENIA_KONTA } from "../../account-home";

const OPIS =
  "Osiem sytuacji z życia i pracy, w których wystarczy jedno zdanie. Przy każdej widzisz, co napisać, " +
  "co dostajesz z powrotem i co wykonuje pracę za Ciebie.";

/** Nazwy narzędzi po polsku — po identyfikatorze z rejestru. */
const NAZWY = new Map(
  DZIEDZINY.flatMap((grupa) => grupa.narzedzia.map((n) => [n.id, n.nazwa] as const)),
);

/** Animacja tematu w danym kadrze; plakat jest zawsze, więc zatrzymane wideo nie jest czarnym prostokątem. */
function animacja(temat: string, kadr: string) {
  return KAMPANIA.find((pozycja) => pozycja.temat === temat && pozycja.kadr === kadr) ?? null;
}

function Film({ temat, tytul }: { temat: string; tytul: string }) {
  const pozioma = animacja(temat, "16:9");
  const pionowa = animacja(temat, "9:16");
  if (!pozioma) return null;
  return (
    <BlokMedium
      zrodla={pozioma.zrodla}
      plakat={pozioma.plakat || undefined}
      zrodlaTelefon={pionowa?.zrodla}
      opis={`Animacja: ${tytul}`}
    />
  );
}

function Sytuacja({ pozycja, indeks }: { pozycja: Zastosowanie; indeks: number }) {
  const odwrotnie = indeks % 2 === 1;
  const kwadrat = animacja(pozycja.temat, "1:1");
  return (
    <section
      id={pozycja.id}
      aria-labelledby={`zastosowanie-${pozycja.id}`}
      className="scroll-mt-24 py-12 md:py-16"
    >
      <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
        <div className={odwrotnie ? "lg:order-2" : ""}>
          <p className="inline-flex items-center gap-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase">
            <span aria-hidden="true" className="h-px w-8 bg-current" />
            {pozycja.dlaKogo}
          </p>
          <h2
            id={`zastosowanie-${pozycja.id}`}
            className="mt-4 font-heading text-3xl leading-tight font-bold tracking-tighter text-balance text-fg md:text-4xl"
          >
            {pozycja.tytul}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted text-pretty">{pozycja.problem}</p>
        </div>
        <div className={odwrotnie ? "lg:order-1" : ""}>
          <Film temat={pozycja.temat} tytul={pozycja.tytul} />
        </div>
      </div>

      <div className="mt-8">
        <SiatkaKart kolumny={2}>
          <Karta nad="Piszesz" okladka={kwadrat ? <BlokMedium zrodla={kwadrat.zrodla} plakat={kwadrat.plakat} kadr="1:1" opis={`Znak tematu: ${pozycja.tytul}`} ramka={false} className="mx-auto max-w-40 py-4" /> : undefined}>
            <p className="text-base leading-relaxed text-fg italic">„{pozycja.polecenie}”</p>
          </Karta>
          <Karta nad="Dostajesz" opis={pozycja.wynik} />
        </SiatkaKart>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-subtle">Pracę wykonują:</span>
        {pozycja.narzedzia.map((id) => (
          <span key={id} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
            {NAZWY.get(id) ?? id}
          </span>
        ))}
      </div>
    </section>
  );
}

export function Zastosowania() {
  usePozycjonowanie({
    ...seoStrony("/portal/zastosowania"),
    sciezka: sciezka("zastosowania"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Zastosowania", sciezka: sciezka("zastosowania") },
    ]),
  });

  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Zastosowania", sciezka: sciezka("zastosowania") },
        ]}
        nad="Zastosowania"
        tytul="Opisujesz wynik – dostajesz gotowy plik"
        opis={OPIS}
      />

      <nav aria-label="Spis zastosowań" className="mt-8 flex flex-wrap gap-2">
        {ZASTOSOWANIA.map((pozycja) => (
          <a
            key={pozycja.id}
            href={`#${pozycja.id}`}
            className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-fg"
          >
            {pozycja.tytul}
          </a>
        ))}
      </nav>

      <div className="mt-4">
        {ZASTOSOWANIA.map((pozycja, indeks) => (
          <Sytuacja key={pozycja.id} pozycja={pozycja} indeks={indeks} />
        ))}
      </div>

      <Wezwanie
        tytul="Zrób jedno własne zadanie"
        opis="Załóż konto Nexus Home, wybierz plan z asystentem i otwórz pełną aplikację, bez instalacji. Wgraj jeden skan i poproś o tabelę. Plik odbierzesz w tej samej rozmowie."
      >
        <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("narzedzia")} wariant="drugorzedny">
          Zobacz katalog narzędzi
        </OdsylaczPrzycisk>
      </Wezwanie>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
