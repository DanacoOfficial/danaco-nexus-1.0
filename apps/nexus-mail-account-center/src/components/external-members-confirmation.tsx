// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/external-members-confirmation.tsx
// Responsibility:   Implements external-members-confirmation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Button, Card } from '@nexus-mail/design-system/web';
import type { MessageKey } from '../i18n/messages';

/** Asks the person to confirm group members whose addresses are outside their own domains. */
export function ExternalMembersConfirmation({
  t,
  members,
  onConfirm,
  onCancel,
}: {
  t: Record<MessageKey, string>;
  members: readonly string[];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Card as="div" tone="subtle" role="alertdialog" aria-labelledby="nm-external-title">
      <h3 id="nm-external-title" className="font-semibold">
        {t.externalMembersTitle}
      </h3>
      <p>{t.externalMembersWarning}</p>
      <ul className="flex flex-col gap-1">
        {members.map((member) => (
          <li key={member} className="break-all font-mono text-sm">
            {member}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={onConfirm}>
          {t.confirmExternal}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </Card>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
