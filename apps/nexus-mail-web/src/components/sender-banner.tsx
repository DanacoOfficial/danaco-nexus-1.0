// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/sender-banner.tsx
// Responsibility:   Implements sender-banner.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { parseAuthenticationResults, senderWarnings, type SenderWarning } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import type { MessageKey } from '../i18n/messages';
import { Icon } from './icons';

const TEXTS: Record<SenderWarning, MessageKey> = {
  'dmarc-fail': 'warnDmarc',
  unauthenticated: 'warnUnauthenticated',
  'display-name-address': 'warnDisplayName',
  'reply-to-mismatch': 'warnReplyTo',
};

/** Warnings about a sender that may not be who the message says; empty for a trustworthy message. */
export function warningsOf(email: Email): SenderWarning[] {
  return senderWarnings({
    from: email.from,
    replyTo: email.replyTo,
    authentication: parseAuthenticationResults(email['header:Authentication-Results:asText:all']),
  });
}

export interface SenderBannerProps {
  t: Record<MessageKey, string>;
  email: Email;
  onReport: () => void;
}

export function SenderBanner({ t, email, onReport }: SenderBannerProps) {
  const warnings = warningsOf(email);
  if (warnings.length === 0) return null;
  return (
    <div role="alert" className="mx-6 mb-2 flex flex-col gap-1 rounded-lg border border-danger p-3">
      <p className="flex items-center gap-2 font-semibold text-danger">
        <Icon name="alert" />
        {t.warnTitle}
      </p>
      <ul className="list-disc pl-6">
        {warnings.map((warning) => (
          <li key={warning}>{t[TEXTS[warning]]}</li>
        ))}
      </ul>
      <button type="button" className="self-start font-semibold text-accent" onClick={onReport}>
        {t.reportPhishing}
      </button>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
