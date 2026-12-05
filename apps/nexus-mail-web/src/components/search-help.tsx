// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/search-help.tsx
// Responsibility:   Implements search-help.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { MessageKey } from '../i18n/messages';

const OPERATORS: readonly (readonly [string, MessageKey])[] = [
  ['from:anna', 'searchFrom'],
  ['to:jan', 'searchTo'],
  ['subject:"umowa"', 'searchSubject'],
  ['has:attachment', 'searchAttachment'],
  ['is:unread', 'searchUnread'],
  ['is:flagged', 'searchFlagged'],
  ['is:pinned', 'searchPinned'],
  ['label:Pilne', 'searchLabel'],
  ['in:inbox', 'searchIn'],
  ['after:2026-01-01', 'searchDate'],
  ['newer_than:7d', 'searchNewer'],
  ['larger:5M', 'searchLarger'],
  ['-from:anna', 'searchNot'],
  ['from:anna OR from:jan', 'searchOr'],
];

/** Search syntax, opened from the search box: each operator with an example and what it finds. */
export function SearchHelp({
  t,
  onPick,
}: {
  t: Record<MessageKey, string>;
  onPick: (example: string) => void;
}) {
  return (
    <details className="border-b border-line px-3 py-1">
      <summary className="cursor-pointer text-muted">{t.searchSyntax}</summary>
      <ul className="flex flex-col gap-1 py-2">
        {OPERATORS.map(([example, meaning]) => (
          <li key={example} className="flex flex-wrap items-baseline gap-2">
            <button
              type="button"
              className="rounded bg-subtle px-2 py-0.5 font-mono text-sm hover:bg-hover"
              onClick={() => {
                onPick(example);
              }}
            >
              {example}
            </button>
            <span className="text-muted">{t[meaning]}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
