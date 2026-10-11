'use client';

import { type ContactCard, type ContactsApi, contactName } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactsPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<ContactsApi, 'addressBooks' | 'search' | 'save' | 'remove'>;
  onClose: () => void;
  /** Changes when the data changed on another device; the panel then loads again. */
  revision?: number;
  /** A page of the app instead of a floating window. */
  embedded?: boolean;
}

/** The address book: search, new contacts and removal. */
export function ContactsPanel({ t, api, revision = 0, onClose, embedded }: ContactsPanelProps) {
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<ContactCard[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const load = useCallback(() => {
    api.search(query, 200).then(setCards, () => {
      setProblem(t.error);
    });
  }, [api, query, t.error, revision]);

  useEffect(load, [load]);

  async function add() {
    if (!ADDRESS.test(email.trim())) {
      setProblem(t.contactInvalid);
      return;
    }
    try {
      const books = await api.addressBooks();
      const book = books.find((entry) => entry.isDefault) ?? books[0];
      if (!book) throw new Error('no address book');
      await api.save({
        addressBookIds: { [book.id]: true },
        ...(name.trim() ? { name: { full: name.trim() } } : {}),
        emails: { main: { address: email.trim() } },
      });
      setName('');
      setEmail('');
      setProblem(null);
      load();
    } catch {
      setProblem(t.saveFailed);
    }
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section
      aria-labelledby="nm-contacts-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(520px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-contacts-title" className="text-lg font-semibold">
        {t.contacts}
      </h2>
      <label className="flex flex-col">
        <span className="text-muted">{t.search}</span>
        <input
          type="search"
          className={input}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>
      {cards === null && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {cards?.length === 0 ? <p className="text-muted">{t.noContacts}</p> : null}
      <ul className="flex flex-col gap-2">
        {(cards ?? []).map((card) => (
          <li
            key={card.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
          >
            <span>
              <span className="font-semibold">{contactName(card)}</span>{' '}
              <span className="text-muted">
                {Object.values(card.emails ?? {})
                  .map((entry) => entry.address)
                  .join(', ')}
              </span>
            </span>
            <button
              type="button"
              aria-label={`${t.delete} ${contactName(card)}`}
              onClick={() => {
                api.remove(card.id).then(load, () => {
                  setProblem(t.saveFailed);
                });
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <label className="flex flex-col">
          <span className="text-muted">{t.contactName}</span>
          <input
            className={input}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-muted">{t.contactEmail}</span>
          <input
            type="email"
            className={input}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
          {t.addContact}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <button type="button" className="self-end rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}
