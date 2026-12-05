// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/panel-session-code.tsx
// Responsibility:   Implements panel-session-code.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Sesja Kodu jako zawartość panelu okna roboczego: rozmowa w trybie `code` z nazwą projektu.
// Z identyfikatorem otwiera wskazaną sesję, bez niego – nową sesję projektu.

import type { ZawartoscPanelu } from "../../shell/panels/model";
import { SesjaKodu } from "./session-code";
import { zapiszUklad } from "./layout-project";

export interface PanelSesjiKoduProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "rozmowa" }>;
  openConversation: (id: string) => void;
}

export function PanelSesjiKodu({ zawartosc, openConversation }: PanelSesjiKoduProps) {
  const projekt = zawartosc.projekt;
  if (!projekt) return <p className="p-4 text-sm text-muted">Wybierz projekt w module Kod.</p>;
  return (
    <SesjaKodu
      project={projekt}
      onRunFinished={() => undefined}
      openConversation={openConversation}
      startOd={zawartosc.id ? "ostatnia" : "nowa"}
      sesja={zawartosc.id ?? undefined}
      onZmianaSesji={(id) => {
        if (id) zapiszUklad(projekt, { sesjaPanelu: id });
      }}
      etykieta={`Sesja kodu – ${projekt}`}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
