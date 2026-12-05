// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/devices/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł „Sprzęt” (urządzenia): klucze urządzeń, parowanie telefonu kodem QR, powiadomienia push.

import type { NexusModule } from "../registry";
import { DevicesIcon } from "../../shell/icons";
import { DevicesPage } from "./devices-page";

export const module: NexusModule = {
  id: "urzadzenia",
  // Nazwa z paska nawigacji też otwiera moduł.
  aliasy: ["sprzet"],
  label: "Sprzęt",
  description: "Telefon, Nexus Desktop i rozszerzenie przeglądarki: łączenie urządzeń, klucze, aplikacje do pobrania i powiadomienia.",
  icon: DevicesIcon,
  order: 900,
  Page: DevicesPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
