'use client';

import { useState } from 'react';
import type { Role, RoleAssignment } from '../client/admin-client';
import type { MessageKey } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import { inputClass, primaryButtonClass, type Texts } from './panel';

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
        <input
          aria-label={t.subject}
          className={`${inputClass} min-w-72`}
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
          }}
        />
        <select
          aria-label={t.role}
          className={inputClass}
          value={role}
          onChange={(event) => {
            setRole(event.target.value as Role);
          }}
        >
          {(Object.keys(ROLE_LABELS) as Role[]).map((name) => (
            <option key={name} value={name}>
              {t[ROLE_LABELS[name]]}
            </option>
          ))}
        </select>
        <button type="submit" className={primaryButtonClass} disabled={!subject.trim()}>
          {t.grant}
        </button>
      </form>
    </div>
  );
}
