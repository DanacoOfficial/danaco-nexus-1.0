// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/mailbox-list.tsx
// Responsibility:   Implements mailbox-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LinkButton } from '@nexus-mail/design-system/web';
import { formatSize } from '@nexus-mail/i18n';
import { languageOf, type MessageKey } from '../i18n/messages';
import { AliasEditor } from './alias-editor';

export interface Mailbox {
  id: string;
  address: string;
  usedBytes: number;
  aliases?: string[];
}

/**
 * The person's mailbox and its aliases, with the space used and a link to mail. The size of the mailbox follows
 * from the plan of the Nexus account (ADR-0107), so no quota is shown here.
 */
export function MailboxList({
  t,
  mailboxes,
  webmailUrl,
  onAliases,
}: {
  t: Record<MessageKey, string>;
  mailboxes: readonly Mailbox[];
  webmailUrl: string;
  onAliases: (mailboxId: string, aliases: string[]) => void;
}) {
  return (
    <section aria-labelledby="nm-mailboxes" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="nm-mailboxes" className="text-lg font-semibold">
          {t.mailboxes}
        </h2>
        <LinkButton variant="primary" href={webmailUrl}>
          {t.openMail}
        </LinkButton>
      </div>
      {mailboxes.length === 0 ? <p className="text-muted">{t.none}</p> : null}
      <ul className="flex flex-col gap-2">
        {mailboxes.map((mailbox) => (
          <li key={mailbox.id} className="flex flex-col rounded-xl bg-surface px-4 py-3">
            <div className="flex flex-wrap justify-between gap-x-4">
              <span className="break-all">{mailbox.address}</span>
              <span className="text-muted">
                {formatSize(languageOf(t), mailbox.usedBytes)} {t.used}
              </span>
            </div>
            <AliasEditor
              t={t}
              mailboxId={mailbox.id}
              aliases={mailbox.aliases ?? []}
              onChange={(next) => {
                onAliases(mailbox.id, next);
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
