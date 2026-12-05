// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/link-panel-accounts.tsx
// Responsibility:   Implements link-panel-accounts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odsyłacz w postaci przycisku do panelu konta Nexus Home. Otwiera się w nowej karcie,
// żeby rozmowa i praca w Nexusie zostały na miejscu.

import type { ReactNode } from "react";
import { adresPaneluKonta, type SekcjaPaneluKonta } from "../account-home";
import { buttonClass } from "../modules/_office/ui";

export function OdsylaczPaneluKonta({
  sekcja,
  wariant = "secondary",
  className = "",
  children,
}: {
  sekcja?: SekcjaPaneluKonta;
  wariant?: "primary" | "secondary";
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={adresPaneluKonta(sekcja)} target="_blank" rel="noopener" className={`${buttonClass[wariant]} ${className}`}>
      {children}
    </a>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
