'use client';

import { useEffect, useState } from 'react';
import type { UserProfile } from '../client/admin-client';
import { MailboxesPanel } from './mailboxes-panel';
import { NewMailboxForm } from './new-mailbox-form';
import { buttonClass, inputClass, type SavingPanelProps } from './panel';

const PAGE_SIZE = 50;

type Listing =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; users: UserProfile[]; more: boolean };

/** Users of the organization (Nexus accounts with mailboxes in its domains), a page at a time. */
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
        <input
          aria-label={t.searchUsers}
          className={`${inputClass} min-w-64 flex-1`}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
        <button type="submit" className={buttonClass}>
          {t.search}
        </button>
      </form>
      {listing.status === 'loading' ? (
        <p role="status" className="text-muted">
          {t.loading}
        </p>
      ) : null}
      {listing.status === 'failed' ? (
        <p>
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              setVersion((value) => value + 1);
            }}
          >
            {t.retry}
          </button>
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
              <button
                type="button"
                className={buttonClass}
                aria-label={`${t.mailboxes} ${user.email ?? user.id}`}
                onClick={() => {
                  setOpen(user.id);
                }}
              >
                {t.mailboxes}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {listing.status === 'ready' && listing.more ? (
        <button
          type="button"
          className={`${buttonClass} self-start`}
          onClick={() => {
            loadMore(listing.users);
          }}
        >
          {t.loadMore}
        </button>
      ) : null}
      {open ? <MailboxesPanel {...props} userId={open} /> : null}
      <NewMailboxForm
        {...props}
        onCreated={(userId) => {
          setOpen(userId);
          setVersion((value) => value + 1);
        }}
      />
    </div>
  );
}
