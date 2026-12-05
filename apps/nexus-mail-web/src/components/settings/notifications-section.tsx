// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/notifications-section.tsx
// Responsibility:   Implements notifications-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { SettingsContext } from './context';

/** Notifications about new mail while the webmail is closed (Web Push). */
export function NotificationsSection({ t, notifications }: SettingsContext) {
  const { state } = notifications;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted">{t.notificationsIntro}</p>
      {!notifications.supported || state === 'unsupported' ? (
        <p role="status">{t.notificationsUnsupported}</p>
      ) : state === 'enabled' ? (
        <p role="status">{t.notificationsEnabled}</p>
      ) : (
        <>
          {state === 'denied' ? (
            <p role="alert" className="text-danger">
              {t.notificationsDenied}
            </p>
          ) : null}
          <button
            type="button"
            className="self-start rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
            onClick={notifications.enable}
          >
            {t.enableNotifications}
          </button>
        </>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
