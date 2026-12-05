// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
