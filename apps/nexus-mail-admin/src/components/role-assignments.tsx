// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/role-assignments.tsx
// Responsibility:   Implements role-assignments.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Input, Select } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { Role, RoleAssignment } from '../client/admin-client';
import type { MessageKey } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import type { Texts } from './panel';

export const ROLE_LABELS: Record<Role, MessageKey> = {
  owner: 'roleOwner',
  admin: 'roleAdmin',
  helpdesk: 'roleHelpdesk',
  auditor: 'roleAuditor',
};

/** A list of role assignments with revoking and a form granting a role, shared by organizations and the platform. */
export function RoleAssignments({
  t,
  assignments,
  emptyText,
  onGrant,
  onRevoke,
}: {
  t: Texts;
  assignments: readonly RoleAssignment[];
  emptyText: string;
  onGrant: (subject: string, role: Role) => Promise<boolean>;
  onRevoke: (subject: string) => Promise<void>;
}) {
  const [subject, setSubject] = useState('');
  const [role, setRole] = useState<Role>('auditor');
  return (
    <div className="flex flex-col gap-3">
      {assignments.length === 0 ? <p className="text-muted">{emptyText}</p> : null}
      <ul className="flex flex-col gap-2">
        {assignments.map((entry) => (
          <li key={entry.subject} className="flex flex-wrap items-center gap-3">
            <span className="break-all">
              {entry.subject} — {t[ROLE_LABELS[entry.role]]}
            </span>
            <ConfirmButton
              t={t}
              label={t.revoke}
              title={t.confirmRoleTitle}
              confirmLabel={t.confirmRoleAction}
              target={`${entry.subject} — ${t[ROLE_LABELS[entry.role]]}`}
              onConfirm={() => onRevoke(entry.subject)}
            />
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void onGrant(subject.trim(), role).then((granted) => {
            if (granted) setSubject('');
          });
        }}
      >
        <Input
          className="min-w-72"
          label={t.subject}
          labelHidden
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
          }}
        />
        <Select
          label={t.role}
          labelHidden
          value={role}
          options={(Object.keys(ROLE_LABELS) as Role[]).map((name) => ({
            value: name,
            label: t[ROLE_LABELS[name]],
          }))}
          onChange={(event) => {
            setRole(event.target.value as Role);
          }}
        />
        <Button type="submit" variant="primary" disabled={!subject.trim()}>
          {t.grant}
        </Button>
      </form>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
