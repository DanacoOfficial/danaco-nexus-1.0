// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/incognito.tsx
// Responsibility:   Implements incognito.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Tryb incognito rozmowy: przełącznik przy nowej rozmowie i pasek, który przez cały czas mówi, w jakim
// trybie toczy się rozmowa. Rozmowa incognito nie trafia na listę, do historii ani do bazy wiedzy, a serwer
// kasuje ją razem z plikami po zakończeniu albo po bezczynności (`nexus.incognito`).

import { EyeOffIcon } from "../components/icons";
import { Button, Switch } from "../ui";

/** „po 2 godzinach”, „po godzinie”, „po 45 minutach” – limit bezczynności z serwera słownie. */
export function poBezczynnosci(minuty: number | undefined): string {
  const wartosc = Math.max(1, Math.round(minuty ?? 120));
  if (wartosc % 60 === 0) {
    const godziny = wartosc / 60;
    return godziny === 1 ? "po godzinie" : `po ${godziny} godzinach`;
  }
  return wartosc === 1 ? "po minucie" : `po ${wartosc} minutach`;
}

export function PrzelacznikIncognito({
  wlaczony,
  zajety,
  onZmiana,
}: {
  wlaczony: boolean;
  zajety: boolean;
  onZmiana: (wlacz: boolean) => void | Promise<unknown>;
}) {
  return (
    <div className="mt-6 w-full max-w-md rounded-xl border border-line bg-raised/40 px-4 py-3 text-left">
      <Switch
        checked={wlaczony}
        disabled={zajety}
        label="Incognito"
        description="Rozmowa bez historii: nie trafi na listę ani do bazy wiedzy i zniknie razem z plikami po zakończeniu."
        onChange={async (wlacz) => {
          await onZmiana(wlacz);
        }}
      />
    </div>
  );
}

export function PasekIncognito({
  bezczynnoscMin,
  zajety,
  onZakoncz,
}: {
  bezczynnoscMin: number | undefined;
  zajety: boolean;
  onZakoncz: () => void;
}) {
  return (
    <div
      role="status"
      data-incognito
      className="flex flex-nowrap items-center gap-x-3 gap-y-1 border-b border-line/60 bg-raised px-4 py-2 text-sm sm:flex-wrap"
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-app px-2.5 py-0.5 font-medium whitespace-nowrap text-fg">
        <EyeOffIcon size={14} />
        Incognito
      </span>
      <span className="hidden text-muted sm:inline">
        Ta rozmowa nie trafi na listę, do historii ani do bazy wiedzy. Zniknie razem z plikami po zakończeniu albo{" "}
        {poBezczynnosci(bezczynnoscMin)} bez aktywności.
      </span>
      <span className="min-w-0 truncate text-muted sm:hidden">bez historii, zniknie po zakończeniu</span>
      <Button variant="secondary" size="sm" className="ml-auto" disabled={zajety} onClick={onZakoncz}>
        Zakończ i usuń
      </Button>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
