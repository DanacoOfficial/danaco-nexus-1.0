// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/reminder-sync.tsx
// Responsibility:   Implements reminder-sync.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect } from 'react';
import { calendarZone, type CalendarController } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { clearReminders, scheduleReminders } from '../push/reminders';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Keeps the reminders of events and tasks scheduled with the system while notifications are on; shows nothing. */
export function ReminderSync() {
  const { collaboration } = useAccount();
  const planner = collaboration.planner;
  return planner ? <PlannerReminders planner={planner} /> : null;
}

function PlannerReminders({ planner }: { planner: CalendarController }) {
  const { userSettings } = useAccount();
  const { settings, translator } = useUi();
  const state = useObservable(planner);
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const enabled = settings.notifications;
  const locale = translator.locale;

  useEffect(() => {
    const work = enabled ? scheduleReminders(state.objects, zone, locale) : clearReminders();
    void work.catch(() => undefined);
  }, [state.objects, zone, enabled, locale]);
  return null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
