// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/sessions-project.tsx
// Responsibility:   Implements sessions-project.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista sesji projektu w module Kod, gdy sesje otwierają się w panelach okna roboczego.

import { useEffect, useState } from "react";
import { Button } from "../../ui";
import { kodApi, nasluchujZmianSesji, type CodeConversation } from "./api";

export function SesjeProjektu({
  project,
  ostatnia,
  onOtworz,
}: {
  project: string;
  ostatnia?: string;
  /** null – nowa sesja projektu. */
  onOtworz: (id: string | null) => void;
}) {
  const [sesje, setSesje] = useState<CodeConversation[] | null>(null);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    let aktualne = true;
    const wczytaj = () =>
      kodApi
        .conversations(project)
        .then((lista) => {
          if (!aktualne) return;
          setSesje(lista);
          setBlad("");
        })
        .catch((powod) => aktualne && setBlad(powod instanceof Error ? powod.message : String(powod)));
    setSesje(null);
    void wczytaj();
    // Sesje zakłada i prowadzi panel obok: lista odświeża się od razu, bez przełączania zakładki.
    const odepnij = nasluchujZmianSesji(project, () => void wczytaj());
    return () => {
      aktualne = false;
      odepnij();
    };
  }, [project]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" aria-label="Sesje projektu" role="region">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" onClick={() => onOtworz(null)}>
          Nowa sesja
        </Button>
        {ostatnia && (
          <Button size="sm" variant="secondary" onClick={() => onOtworz(ostatnia)}>
            Ostatnia sesja
          </Button>
        )}
      </div>
      {blad && <p className="text-sm text-danger">{blad}</p>}
      {sesje && sesje.length === 0 && <p className="text-sm text-muted">Projekt nie ma jeszcze sesji.</p>}
      <ul className="space-y-1">
        {(sesje ?? []).map((sesja) => (
          <li key={sesja.id}>
            <button
              type="button"
              onClick={() => onOtworz(sesja.id)}
              className="w-full rounded-md px-2 py-1.5 text-left hover:bg-hover"
              aria-label={`Otwórz sesję ${sesja.title}`}
            >
              <span className="block truncate text-sm">{sesja.title}</span>
              <span className="block text-xs text-muted">
                {new Date(sesja.updated_at).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
