// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/admins-panel.tsx
// Responsibility:   Implements admins-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { RoleAssignment } from '../client/admin-client';
import type { SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';
import { RoleAssignments } from './role-assignments';

/** Administrators of the organization and their roles; nobody grants or revokes above their own role. */
export function AdminsPanel({ client, organization, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(() => client.admins(organization), [client, organization], onError);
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
    <ResourceView state={state} t={t} onRetry={reload}>
      {(admins: RoleAssignment[]) => (
        <RoleAssignments
          t={t}
          assignments={admins}
          emptyText={t.adminsEmpty}
          onGrant={(subject, role) => done(client.grant(organization, subject, role))}
          onRevoke={async (subject) => {
            await done(client.revoke(organization, subject));
          }}
        />
      )}
    </ResourceView>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
