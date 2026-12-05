// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/pages/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Strony (Twórca stron): lista stron i edycja rozmową z podglądem na żywo.

import { useState } from "react";
import type { ModulePageProps, NexusModule } from "../registry";
import { GlobeIcon } from "../_creative/icons";
import { SiteEditor } from "./site-editor";
import { SiteList } from "./site-list";

function SitesPage({ openConversation }: ModulePageProps) {
  const [open, setOpen] = useState<{ address: string; prompt?: string } | null>(null);
  if (open) {
    return (
      <SiteEditor
        key={open.address}
        address={open.address}
        firstPrompt={open.prompt}
        onBack={() => setOpen(null)}
        openConversation={openConversation}
      />
    );
  }
  return <SiteList onOpen={(address, prompt) => setOpen({ address, prompt })} />;
}

export const module: NexusModule = {
  id: "strony",
  label: "Strony",
  description: "Twórca stron WWW: opis → strona na żywo, wersje i publikacja pod adresem Nexusa.",
  icon: GlobeIcon,
  order: 61,
  Page: SitesPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
