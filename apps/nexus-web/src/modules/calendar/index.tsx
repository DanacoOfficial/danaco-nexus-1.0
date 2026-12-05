// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/calendar/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Kalendarz: kalendarz chmury (CalDAV) z planowaniem przez Nexusa.

import { CalendarIcon } from "../_office/icons";
import type { NexusModule } from "../registry";
import { KalendarzPage } from "./calendar-page";

export const module: NexusModule = {
  id: "kalendarz",
  label: "Kalendarz",
  description: "Terminy i spotkania: widok tygodnia i miesiąca, planowanie z Nexusem, synchronizacja z telefonem w planach z synchronizacją.",
  icon: CalendarIcon,
  order: 42,
  Page: KalendarzPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
