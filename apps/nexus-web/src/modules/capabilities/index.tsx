// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/capabilities/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł „Możliwości”: pełny wykaz tego, co Nexus potrafi — dziedzina po dziedzinie,
// narzędzie po narzędziu, z przykładowym zdaniem do wpisania i nagraniem pokazującym pracę.
//
// Spis narzędzi generuje frontend/scripts/tools.py z rejestru backend/nexus/tools,
// więc moduł nie może obiecać czegoś, czego agent nie ma, ani przemilczeć nowego narzędzia.

import { useMemo, useState } from "react";
import { DZIEDZINY, LICZBA_NARZEDZI, type Narzedzie } from "../../data/tools";
import { Button } from "../../ui";
import { ModuleHeader } from "../_creative/ui";
import type { ModulePageProps, NexusModule } from "../registry";
import { PodgladNagrania } from "./preview-recordings";
import { nagranieNarzedzia } from "./motion";
import { SparkIcon } from "./icons";
import { liczbaNarzedzi } from "../../data/inflection";

function pasuje(narzedzie: Narzedzie, szukane: string): boolean {
  if (!szukane) return true;
  const igla = szukane.toLocaleLowerCase("pl");
  return [narzedzie.nazwa, narzedzie.opis, narzedzie.przyklad].some((pole) =>
    pole.toLocaleLowerCase("pl").includes(igla),
  );
}

function KartaNarzedzia({ narzedzie, onUzyj }: { narzedzie: Narzedzie; onUzyj: (tekst: string) => void }) {
  const [ruch, setRuch] = useState(false);
  const nagranie = nagranieNarzedzia(narzedzie.id);

  return (
    <li
      className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-raised transition-colors hover:border-line-strong"
      onMouseEnter={() => setRuch(true)}
      onClick={() => setRuch(true)}
      onMouseLeave={() => setRuch(false)}
      onFocusCapture={() => setRuch(true)}
      onBlurCapture={() => setRuch(false)}
    >
      <PodgladNagrania
        nagranie={nagranie}
        inicjal={narzedzie.nazwa.slice(0, 1).toLocaleUpperCase("pl-PL")}
        aktywny={ruch}
      />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-heading text-base font-semibold text-fg">{narzedzie.nazwa}</h3>
        <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted" title={narzedzie.opis}>
          {narzedzie.opis}
        </p>
        {narzedzie.przyklad && (
          <button
            type="button"
            onClick={() => onUzyj(narzedzie.przyklad)}
            className="mt-3 rounded-lg border border-line-control px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-hover"
          >
            <span className="mr-1.5 text-subtle">Napisz:</span>
            „{narzedzie.przyklad}”
          </button>
        )}
      </div>
    </li>
  );
}

function Strona({ openChat }: ModulePageProps) {
  const [szukane, setSzukane] = useState("");
  const [dziedzina, setDziedzina] = useState("");
  const [skopiowane, setSkopiowane] = useState("");

  const widoczne = useMemo(
    () =>
      DZIEDZINY.filter((grupa) => !dziedzina || grupa.id === dziedzina)
        .map((grupa) => ({ ...grupa, narzedzia: grupa.narzedzia.filter((n) => pasuje(n, szukane)) }))
        .filter((grupa) => grupa.narzedzia.length > 0),
    [szukane, dziedzina],
  );
  const znalezione = widoczne.reduce((suma, grupa) => suma + grupa.narzedzia.length, 0);

  // Zdanie ląduje w polu wiadomości nowej rozmowy; kopia w schowku jest zapasem,
  // gdy użytkownik woli wkleić je gdzie indziej.
  const uzyj = (tekst: string) => {
    void navigator.clipboard?.writeText(tekst).catch(() => undefined);
    setSkopiowane(tekst);
    openChat(tekst);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModuleHeader title="Narzędzia" subtitle="Wszystko, co Nexus potrafi – z przykładami do kliknięcia" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-5 py-8">
          <p className="max-w-2xl text-sm text-muted">
            {liczbaNarzedzi(LICZBA_NARZEDZI)} w {DZIEDZINY.length} dziedzinach. Nie musisz ich wybierać ani
            zapamiętywać – piszesz zdaniem, co ma powstać, a agent samodzielnie sięga po to, czego trzeba.
            Przykład pod każdym narzędziem możesz kliknąć i wysłać.
          </p>

          <div className="sticky top-0 z-10 -mx-5 mt-6 border-b border-line/60 bg-app/90 px-5 pb-3 pt-1 backdrop-blur">
            <label className="block">
              <span className="sr-only">Szukaj wśród narzędzi</span>
              <input
                value={szukane}
                onChange={(zdarzenie) => setSzukane(zdarzenie.target.value)}
                placeholder="Szukaj: faktura, nagranie, tło, publikacja…"
                className="h-11 w-full rounded-lg border border-line-control bg-raised px-3.5 text-sm outline-none transition-colors focus:border-accent"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant={dziedzina === "" ? "primary" : "secondary"}
                onClick={() => setDziedzina("")}
                aria-pressed={dziedzina === ""}
              >
                Wszystkie
              </Button>
              {DZIEDZINY.map((grupa) => (
                <Button
                  key={grupa.id}
                  variant={grupa.id === dziedzina ? "primary" : "secondary"}
                  onClick={() => setDziedzina(grupa.id === dziedzina ? "" : grupa.id)}
                  aria-pressed={grupa.id === dziedzina}
                >
                  {grupa.tytul}
                </Button>
              ))}
            </div>
          </div>

          <p aria-live="polite" className="mt-4 text-xs text-subtle">
            {szukane || dziedzina ? `Pasujących narzędzi: ${znalezione}` : `Wszystkich narzędzi: ${LICZBA_NARZEDZI}`}
          </p>

          {widoczne.length === 0 && (
            <p className="mt-10 text-center text-sm text-muted">
              Nic nie pasuje do „{szukane}”. Spróbuj innego słowa albo po prostu opisz zadanie w rozmowie.
            </p>
          )}

          {widoczne.map((grupa) => (
            <section key={grupa.id} aria-labelledby={`dziedzina-${grupa.id}`} className="mt-10">
              <h2 id={`dziedzina-${grupa.id}`} className="font-heading text-xl font-semibold text-fg">
                {grupa.tytul}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted">{grupa.opis}</p>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {grupa.narzedzia.map((narzedzie) => (
                  <KartaNarzedzia key={narzedzie.id} narzedzie={narzedzie} onUzyj={uzyj} />
                ))}
              </ul>
            </section>
          ))}

          <div aria-live="polite" className="sr-only">
            {skopiowane && `Skopiowano zdanie: ${skopiowane}`}
          </div>
        </div>
      </div>
    </div>
  );
}

export const module: NexusModule = {
  id: "mozliwosci",
  // Nazwa z paska nawigacji też otwiera moduł.
  aliasy: ["narzedzia"],
  label: "Narzędzia",
  description: `Wszystko, co Nexus potrafi – ${liczbaNarzedzi(LICZBA_NARZEDZI)} z przykładami`,
  icon: SparkIcon,
  order: 20,
  Page: Strona,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
