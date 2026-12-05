// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/panel-terminal.tsx
// Responsibility:   Implements panel-terminal.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel „terminal”: powłoka w piaskownicy serwera (karty, samouczek, wykaz poleceń) w oknie roboczym.
// Powłoka działa w katalogu projektu Kodu, więc panel bez projektu daje wybór projektu.

import { useEffect, useState } from "react";
import { kodApi, type Project } from "../../modules/code/api";
import { TerminalPowloki } from "../../terminal";
import { Button } from "../../ui/button";
import { useOtwieraniePaneli } from "./context-panels";
import type { ZawartoscPanelu } from "./model";

export interface PanelTerminalaProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "terminal" }>;
}

export function PanelTerminala({ zawartosc }: PanelTerminalaProps) {
  // Gdy panel rozmowy jest ukryty (wąski ekran), to jedyny nagłówek pierwszego poziomu na stronie.
  return (
    <>
      <h1 className="sr-only">{zawartosc.projekt ? `Terminal: ${zawartosc.projekt}` : "Terminal"}</h1>
      {zawartosc.projekt ? <TerminalPowloki projekt={zawartosc.projekt} /> : <WyborProjektu />}
    </>
  );
}

function WyborProjektu() {
  const panele = useOtwieraniePaneli();
  const [projekty, ustawProjekty] = useState<Project[] | null>(null);
  const [blad, ustawBlad] = useState(false);

  useEffect(() => {
    let aktualne = true;
    kodApi.projects().then(
      (lista) => aktualne && ustawProjekty(lista),
      () => aktualne && ustawBlad(true),
    );
    return () => {
      aktualne = false;
    };
  }, []);

  return (
    <section className="flex flex-col gap-3 p-4 text-sm" aria-label="Wybór projektu terminala">
      <h2 className="font-medium text-fg">Wybierz projekt, aby otworzyć terminal.</h2>
      <p className="text-muted">Powłoka działa w katalogu projektu Kodu.</p>
      {blad && <p role="alert" className="text-danger">Nie udało się wczytać projektów.</p>}
      {projekty === null && !blad && <p className="text-muted">Wczytywanie projektów…</p>}
      {projekty?.length === 0 && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-muted">Brak projektów.</p>
          {panele && (
            <Button variant="secondary" onClick={() => panele.otworzTutaj({ rodzaj: "modul", modul: "kod" })}>
              Otwórz Kod
            </Button>
          )}
        </div>
      )}
      {projekty && projekty.length > 0 && (
        <ul className="flex flex-col gap-1" aria-label="Projekty">
          {projekty.map((projekt) => (
            <li key={projekt.name}>
              <Button
                variant="ghost"
                className="w-full justify-start"
                disabled={!panele}
                onClick={() => panele?.otworzTutaj({ rodzaj: "terminal", projekt: projekt.name })}
              >
                {projekt.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
