// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/alias-editor.tsx
// Responsibility:   Implements alias-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, IconButton, Input } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage } from '../lib/problems';

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/** Aliases of one mailbox: add and remove addresses that deliver to it. */
export function AliasEditor({
  t,
  mailboxId,
  aliases,
  onChange,
}: {
  t: Record<MessageKey, string>;
  mailboxId: string;
  aliases: readonly string[];
  onChange: (aliases: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  async function save(next: string[]) {
    setFailure(null);
    let response: Response;
    try {
      response = await fetch(withBasePath(`/api/mailboxes/${encodeURIComponent(mailboxId)}/aliases`), {
        method: 'PUT',
        headers: HEADERS,
        body: JSON.stringify({ aliases: next }),
      });
    } catch {
      setFailure(t.genericError);
      return;
    }
    if (!response.ok) {
      setFailure(await problemMessage(response, t));
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { aliases?: string[] };
    setDraft('');
    onChange(body.aliases ?? next);
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <span className="text-muted">{t.aliases}</span>
      <ul className="flex flex-wrap gap-2">
        {aliases.map((alias) => (
          <li key={alias} className="flex items-center gap-1 rounded-full bg-subtle px-3 py-1">
            <span>{alias}</span>
            <IconButton
              size="sm"
              label={`${t.removeAlias} ${alias}`}
              onClick={() => void save(aliases.filter((entry) => entry !== alias))}
            >
              ×
            </IconButton>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) void save([...aliases, draft.trim()]);
        }}
      >
        <Input
          className="flex-1"
          label={t.newAlias}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
        <Button type="submit" variant="secondary" className="self-end">
          {t.addAlias}
        </Button>
      </form>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
