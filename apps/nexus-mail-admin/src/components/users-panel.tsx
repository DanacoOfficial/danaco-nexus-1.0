// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/users-panel.tsx
// Responsibility:   Implements users-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Input } from '@nexus-mail/design-system/web';
import { useEffect, useState } from 'react';
import type { UserProfile } from '../client/admin-client';
import { MailboxesPanel } from './mailboxes-panel';
import type { SavingPanelProps } from './panel';

const PAGE_SIZE = 50;

type Listing =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; users: UserProfile[]; more: boolean };

/**
 * Users of the organization (Nexus accounts with mailboxes in its domains), a page at a time: found and
 * managed here, never created. A personal account and its mailbox begin at registration in Nexus Home
 * (ADR-0106); shared and organization mailboxes have their own section.
 */
export function UsersPanel(props: SavingPanelProps) {
  const { client, organization, t, onError } = props;
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [listing, setListing] = useState<Listing>({ status: 'loading' });
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setListing({ status: 'loading' });
    client.users(organization, query, { limit: PAGE_SIZE, offset: 0 }).then(
      (users) => {
        if (current) setListing({ status: 'ready', users, more: users.length === PAGE_SIZE });
      },
      (error: unknown) => {
        if (!current) return;
        setListing({ status: 'failed' });
        onError(error);
      },
    );
    return () => {
      current = false;
    };
  }, [client, organization, query, version, onError]);

  function loadMore(shown: UserProfile[]) {
    client.users(organization, query, { limit: PAGE_SIZE, offset: shown.length }).then((users) => {
      setListing({ status: 'ready', users: [...shown, ...users], more: users.length === PAGE_SIZE });
    }, onError);
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <Input
          className="min-w-64 flex-1"
          label={t.searchUsers}
          labelHidden
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
        <Button type="submit" className="self-end">
          {t.search}
        </Button>
      </form>
      {listing.status === 'loading' ? (
        <p role="status" className="text-muted">
          {t.loading}
        </p>
      ) : null}
      {listing.status === 'failed' ? (
        <p>
          <Button
            onClick={() => {
              setVersion((value) => value + 1);
            }}
          >
            {t.retry}
          </Button>
        </p>
      ) : null}
      {listing.status === 'ready' && listing.users.length === 0 ? (
        <p className="text-muted">{t.usersEmpty}</p>
      ) : null}
      {listing.status === 'ready' ? (
        <ul className="flex flex-col gap-2">
          {listing.users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {user.displayName ?? user.id} {user.email ? <>&lt;{user.email}&gt;</> : null}
              </span>
              {user.status === 'disabled' ? <span className="text-danger">{t.disabled}</span> : null}
              {user.status === 'deleted' ? <span className="text-danger">{t.deleted}</span> : null}
              <span className="text-muted">
                {user.mailboxes.map((mailbox) => mailbox.address).join(', ')}
              </span>
              <Button
                size="sm"
                aria-label={`${t.mailboxes} ${user.email ?? user.id}`}
                onClick={() => {
                  setOpen(user.id);
                }}
              >
                {t.mailboxes}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {listing.status === 'ready' && listing.more ? (
        <Button
          className="self-start"
          onClick={() => {
            loadMore(listing.users);
          }}
        >
          {t.loadMore}
        </Button>
      ) : null}
      {open ? <MailboxesPanel {...props} userId={open} /> : null}
      <p className="text-muted">{t.usersHomeNote}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
