// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/no-mailbox.tsx
// Responsibility:   Implements no-mailbox.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Button, LinkButton } from '@nexus-mail/design-system/web';
import type { MessageKey } from '../i18n/messages';

/**
 * A signed-in person with no mailbox. Account Center never creates one: the account and its `@nexus.mail.pl`
 * mailbox begin at registration in Nexus Home (ADR-0105). A mailbox that is only now being prepared
 * after registration appears on a refresh.
 */
export function NoMailbox({
  t,
  registrationUrl,
  onRefresh,
}: {
  t: Record<MessageKey, string>;
  /** Registration page of Nexus Home. */
  registrationUrl: string;
  onRefresh: () => void;
}) {
  return (
    <section aria-labelledby="nm-no-mailbox" className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-2">
        <h2 id="nm-no-mailbox" className="text-3xl font-semibold">
          {t.noMailboxTitle}
        </h2>
        <p className="max-w-prose">{t.noMailboxLead}</p>
        <p className="max-w-prose text-muted">{t.noMailboxHint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <LinkButton variant="primary" href={registrationUrl}>
          {t.registerAccount}
          <span className="nm-sr-only"> — {t.opensHome}</span>
        </LinkButton>
        <Button variant="ghost" onClick={onRefresh}>
          {t.refresh}
        </Button>
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
