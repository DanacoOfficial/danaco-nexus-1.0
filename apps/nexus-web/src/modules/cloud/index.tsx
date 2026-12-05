// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Cloud: chmura osobista (Nextcloud) wbudowana w aplikację.

import { CloudIcon } from "../../components/icons";
import type { NexusModule } from "../registry";
import { CloudPage } from "./cloud-page";

export const module: NexusModule = {
  id: "cloud",
  // Polska nazwa z paska nawigacji też otwiera moduł.
  aliasy: ["chmura"],
  label: "Chmura",
  description:
    "Twoja przestrzeń w chmurze – sąsiad zakładki Pliki: wersje, udostępnianie linkiem " +
    "i synchronizacja z komputerem oraz telefonem.",
  icon: CloudIcon,
  order: 16,
  Page: CloudPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
