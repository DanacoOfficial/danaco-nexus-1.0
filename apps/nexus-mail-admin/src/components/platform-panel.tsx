// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/platform-panel.tsx
// Responsibility:   Implements platform-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { RoleAssignment } from '../client/admin-client';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';
import { RoleAssignments } from './role-assignments';

/** Roles that apply to the whole platform. Reading them needs a platform role; only an owner grants them. */
export function PlatformPanel({ client, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(() => client.platformAdmins(), [client], onError, true);
  const done = (action: Promise<void>): Promise<boolean> =>
    action.then(
      () => {
        onSaved();
        reload();
        return true;
      },
      (error: unknown) => {
        onError(error);
        return false;
      },
    );
  return (
    <section aria-label={t.platformRolesTitle} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.platformRolesTitle}</h2>
      <p className="text-muted">{t.platformRolesNote}</p>
      <ResourceView state={state} t={t} onRetry={reload} forbiddenText={t.platformOnly}>
        {(admins: RoleAssignment[]) => (
          <RoleAssignments
            t={t}
            assignments={admins}
            emptyText={t.platformRolesEmpty}
            onGrant={(subject, role) => done(client.grantPlatform(subject, role))}
            onRevoke={async (subject) => {
              await done(client.revokePlatform(subject));
            }}
          />
        )}
      </ResourceView>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
