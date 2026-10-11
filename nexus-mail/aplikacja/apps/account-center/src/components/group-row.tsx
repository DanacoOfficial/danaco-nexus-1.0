'use client';

import { ConfirmAction } from '@nexus-mail/design-system/web';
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
    <li className="flex flex-col gap-2 rounded-xl border border-line p-4">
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
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.members}</span>
        <textarea
          className="min-h-24 rounded-lg border border-line bg-canvas px-3 py-2"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setPending(null);
          }}
        />
      </label>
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
        <button
          type="button"
          disabled={saving || draft === group.recipients.join('\n')}
          className="self-start rounded-xl border border-line px-4 py-2 font-semibold disabled:opacity-50"
          onClick={submit}
        >
          {t.saveMembers}
        </button>
      )}
    </li>
  );
}
