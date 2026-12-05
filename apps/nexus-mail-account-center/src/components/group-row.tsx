// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/group-row.tsx
// Responsibility:   Implements group-row.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, ConfirmAction, Textarea } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { newExternalMembers, parseMembers, splitMembers } from '../lib/group-members';
import { ExternalMembersConfirmation } from './external-members-confirmation';

export interface Group {
  id: string;
  address: string;
  recipients: string[];
}

/** One group: its members as editable text, saved explicitly; outside addresses are confirmed first. */
export function GroupRow({
  t,
  group,
  ownDomains,
  onSave,
  onDelete,
}: {
  t: Record<MessageKey, string>;
  group: Group;
  ownDomains: readonly string[];
  onSave: (id: string, recipients: string[]) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState(group.recipients.join('\n'));
  const [pending, setPending] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const outside = splitMembers(group.recipients, ownDomains).external;

  async function save() {
    setSaving(true);
    await onSave(group.id, parseMembers(draft));
    setSaving(false);
    setPending(null);
  }

  function submit() {
    const added = newExternalMembers(parseMembers(draft), group.recipients, ownDomains);
    if (added.length > 0) setPending(added);
    else void save();
  }

  return (
    <Card as="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="break-all">{group.address}</strong>
        <ConfirmAction
          label={t.deleteGroup}
          accessibleName={`${t.deleteGroup} ${group.address}`}
          title={t.confirmGroupTitle}
          description={t.confirmGroupDescription}
          target={group.address}
          confirmLabel={t.deleteGroup}
          cancelLabel={t.cancel}
          closeLabel={t.close}
          onConfirm={() => {
            onDelete(group.id);
          }}
        />
      </div>
      <Textarea
        label={t.members}
        rows={4}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setPending(null);
        }}
      />
      {outside.length > 0 ? (
        <p className="text-muted">
          {t.externalMember}: {outside.join(', ')}
        </p>
      ) : null}
      {pending ? (
        <ExternalMembersConfirmation
          t={t}
          members={pending}
          onConfirm={() => {
            void save();
          }}
          onCancel={() => {
            setPending(null);
          }}
        />
      ) : (
        <Button
          className="self-start"
          disabled={saving || draft === group.recipients.join('\n')}
          loading={saving}
          onClick={submit}
        >
          {t.saveMembers}
        </Button>
      )}
    </Card>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
