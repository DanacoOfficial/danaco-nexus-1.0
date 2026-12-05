// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contacts-page.tsx
// Responsibility:   Implements contacts-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { displayName, letterOf } from '@nexus-mail/domain';
import type { ContactCard, ContactInput, DirectoryEntry } from '@nexus-mail/jmap-client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ContactsController } from '@nexus-mail/client-core';
import type { Route } from '../../client/route';
import type { MessageKey } from '../../i18n/messages';
import { EmptyState, ModuleError, ModuleSkeleton, OfflineNotice } from '../module-states';
import { ContactAvatar } from './contact-avatar';
import { ContactEditor } from './contact-editor';
import { DuplicatesDialog } from './duplicates-dialog';
import { GroupDialog } from './group-dialog';

type Source =
  { kind: 'all' } | { kind: 'book'; id: string } | { kind: 'group'; id: string } | { kind: 'directory' };

export interface ContactsPageProps {
  t: Record<MessageKey, string>;
  controller: ContactsController;
  route: Route;
  navigate: (route: Route) => void;
  narrow: boolean;
  onCompose: (address: string) => void;
  onToast: (text: string) => void;
}

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Contacts: address books, groups and the organization's list; full cards, import, export and merging of duplicates. */
export function ContactsPage({
  t,
  controller,
  route,
  navigate,
  narrow,
  onCompose,
  onToast,
}: ContactsPageProps) {
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<Source>({ kind: 'all' });
  const [editing, setEditing] = useState<{
    card: ContactCard | null;
    seed?: { name: string; email: string };
  } | null>(null);
  const [group, setGroup] = useState<ContactCard | 'new' | null>(null);
  const [duplicates, setDuplicates] = useState(false);
  const [people, setPeople] = useState<DirectoryEntry[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const selected = state.cards.find((card) => card.id === route.item) ?? null;

  useEffect(() => {
    if (source.kind !== 'directory') return undefined;
    let cancelled = false;
    setPeople(null);
    const timer = setTimeout(() => {
      controller.browseDirectory(query).then(
        (entries) => {
          if (!cancelled) setPeople(entries);
        },
        () => {
          if (!cancelled) setPeople([]);
        },
      );
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source.kind, query, controller]);

  const groups = state.cards.filter((card) => card.kind === 'group');
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const members =
      source.kind === 'group'
        ? new Set(Object.keys(groups.find((entry) => entry.id === source.id)?.members ?? {}))
        : null;
    return state.cards.filter((card) => {
      if (card.kind === 'group') return false;
      if (source.kind === 'book' && !card.addressBookIds[source.id]) return false;
      if (members && !members.has(card.uid ?? '')) return false;
      if (!needle) return true;
      const haystack = [
        displayName(card),
        ...Object.values(card.emails ?? {}).map((entry) => entry.address),
        ...Object.values(card.phones ?? {}).map((entry) => entry.number),
        ...Object.values(card.organizations ?? {}).map((entry) => entry.name ?? ''),
      ];
      return haystack.some((value) => value.toLowerCase().includes(needle));
    });
  }, [state.cards, groups, source, query]);

  if (!state.loaded) return <ModuleSkeleton t={t} label={t.contacts} />;

  const book = controller.defaultBook();
  const open = (id: string | null) => {
    navigate({ ...route, module: 'contacts', item: id });
  };
  const guarded = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch {
      onToast(t.saveFailed);
    }
  };

  const list = (
    <section
      aria-label={t.contacts}
      className={`flex min-h-0 flex-col border-line md:w-80 md:border-r ${narrow && selected ? 'hidden' : 'flex-1 md:flex-none'}`}
    >
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <input
          type="search"
          aria-label={t.search}
          placeholder={t.search}
          className="rounded-lg border border-line bg-canvas px-3 py-2"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t.contactSource}
            className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 py-2"
            value={
              source.kind === 'all' || source.kind === 'directory'
                ? source.kind
                : `${source.kind}:${source.id}`
            }
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || value === 'directory') setSource({ kind: value });
              else
                setSource({
                  kind: value.startsWith('book:') ? 'book' : 'group',
                  id: value.slice(value.indexOf(':') + 1),
                });
            }}
          >
            <option value="all">{t.contactsAll}</option>
            {state.books.map((entry) => (
              <option key={entry.id} value={`book:${entry.id}`}>
                {entry.name}
              </option>
            ))}
            {groups.map((entry) => (
              <option key={entry.id} value={`group:${entry.id}`}>
                {t.contactGroupPrefix} {displayName(entry)}
              </option>
            ))}
            <option value="directory">{t.contactsDirectory}</option>
          </select>
          <button
            type="button"
            disabled={!book}
            className="rounded-xl bg-accent px-3 py-2 font-semibold text-on-accent"
            onClick={() => {
              setEditing({ card: null });
            }}
          >
            {t.addContact}
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          <input
            ref={picker}
            type="file"
            accept=".vcf,.csv,text/vcard,text/csv"
            className="hidden"
            aria-label={t.contactImport}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file || !book) return;
              void file
                .text()
                .then((text) =>
                  controller.importFile(text, /\.csv$/i.test(file.name) ? 'csv' : 'vcard', book.id),
                )
                .then(
                  (count) => {
                    onToast(t.contactImported.replace('{count}', String(count)));
                  },
                  () => {
                    onToast(t.contactImportFailed);
                  },
                );
            }}
          />
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
            onClick={() => picker.current?.click()}
          >
            {t.contactImport}
          </button>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
            onClick={() => {
              download('contacts.vcf', 'text/vcard', controller.exportFile('vcard', []));
            }}
          >
            {t.contactExportVcard}
          </button>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
            onClick={() => {
              download('contacts.csv', 'text/csv', controller.exportFile('csv', []));
            }}
          >
            {t.contactExportCsv}
          </button>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
            onClick={() => {
              setDuplicates(true);
            }}
          >
            {t.duplicatesTitle}
          </button>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
            onClick={() => {
              setGroup('new');
            }}
          >
            {t.groupNew}
          </button>
          {source.kind === 'group' ? (
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
              onClick={() => {
                setGroup(groups.find((entry) => entry.id === source.id) ?? null);
              }}
            >
              {t.groupEdit}
            </button>
          ) : null}
        </div>
      </div>
      <OfflineNotice t={t} pending={state.pending} online={state.online} />
      {state.failed ? <ModuleError t={t} onRetry={() => void controller.sync()} /> : null}
      {source.kind === 'directory' ? (
        people === null ? (
          <ModuleSkeleton t={t} rows={5} />
        ) : people.length === 0 ? (
          <EmptyState title={t.directoryEmpty} />
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-2 border-b border-line px-3 py-2">
                <ContactAvatar
                  card={{ name: { full: person.name }, emails: { a: { address: person.email } } }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{person.name}</span>
                  <span className="block truncate text-xs text-muted">{person.email}</span>
                </span>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-accent hover:bg-hover"
                  onClick={() => {
                    onCompose(person.email);
                  }}
                >
                  {t.contactWrite}
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-accent hover:bg-hover"
                  onClick={() => {
                    setEditing({ card: null, seed: { name: person.name, email: person.email } });
                  }}
                >
                  {t.contactSaveFromDirectory}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <EmptyState title={t.noContacts} hint={t.noContactsHint} />
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((card, index) => {
            const letter = letterOf(card);
            const header = index === 0 || letterOf(shown[index - 1] ?? card) !== letter;
            return (
              <li key={card.id}>
                {header ? (
                  <p className="bg-subtle px-3 py-1 text-xs font-semibold text-muted">{letter}</p>
                ) : null}
                <button
                  type="button"
                  aria-current={selected?.id === card.id ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-hover ${selected?.id === card.id ? 'bg-selected' : ''}`}
                  onClick={() => {
                    open(card.id);
                  }}
                >
                  <ContactAvatar card={card} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{displayName(card) || t.noSubject}</span>
                    <span className="block truncate text-xs text-muted">
                      {Object.values(card.emails ?? {})[0]?.address ??
                        Object.values(card.organizations ?? {})[0]?.name ??
                        ''}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const detail = selected ? (
    <article
      aria-label={displayName(selected)}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5"
    >
      {narrow ? (
        <button
          type="button"
          className="self-start rounded-lg px-3 py-1.5 hover:bg-hover"
          onClick={() => {
            open(null);
          }}
        >
          {t.back}
        </button>
      ) : null}
      <header className="flex items-center gap-4">
        <ContactAvatar card={selected} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold">{displayName(selected)}</h1>
          <p className="truncate text-muted">
            {[
              Object.values(selected.titles ?? {})[0]?.name,
              Object.values(selected.organizations ?? {})[0]?.name,
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
          onClick={() => {
            setEditing({ card: selected });
          }}
        >
          {t.edit}
        </button>
        {confirming ? (
          <button
            type="button"
            className="rounded-lg bg-danger px-3 py-1.5 text-white"
            onClick={() => {
              setConfirming(false);
              open(null);
              void guarded(() => controller.removeCard(selected.id));
            }}
          >
            {t.contactDeleteConfirm}
          </button>
        ) : (
          <button
            type="button"
            className="rounded-lg px-3 py-1.5 text-danger hover:bg-hover"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {t.delete}
          </button>
        )}
      </header>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
        {Object.values(selected.emails ?? {}).map((entry) => (
          <div key={entry.address} className="contents">
            <dt className="text-muted">{t.contactEmail}</dt>
            <dd>
              <button
                type="button"
                className="text-accent hover:underline"
                onClick={() => {
                  onCompose(entry.address);
                }}
              >
                {entry.address}
              </button>
            </dd>
          </div>
        ))}
        {Object.values(selected.phones ?? {}).map((entry) => (
          <div key={entry.number} className="contents">
            <dt className="text-muted">{t.contactPhone}</dt>
            <dd>
              <a className="text-accent hover:underline" href={`tel:${entry.number.replace(/[^+\d]/g, '')}`}>
                {entry.number}
              </a>
            </dd>
          </div>
        ))}
        {Object.values(selected.addresses ?? {}).map((entry, index) => (
          <div key={index} className="contents">
            <dt className="text-muted">{t.contactAddress}</dt>
            <dd>{entry.full ?? (entry.components ?? []).map((part) => part.value).join(', ')}</dd>
          </div>
        ))}
        {Object.values(selected.onlineServices ?? {}).map((entry) =>
          entry.uri && /^https?:\/\//i.test(entry.uri) ? (
            <div key={entry.uri} className="contents">
              <dt className="text-muted">{t.contactUrl}</dt>
              <dd>
                <a
                  className="text-accent hover:underline"
                  href={entry.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {entry.uri}
                </a>
              </dd>
            </div>
          ) : null,
        )}
        {Object.values(selected.anniversaries ?? {})
          .filter((entry) => entry.kind === 'birth' && entry.date.month && entry.date.day)
          .map((entry) => (
            <div key="birth" className="contents">
              <dt className="text-muted">{t.contactBirthday}</dt>
              <dd>{`${entry.date.year ? String(entry.date.year) + '-' : ''}${String(entry.date.month).padStart(2, '0')}-${String(entry.date.day).padStart(2, '0')}`}</dd>
            </div>
          ))}
        {Object.values(selected.notes ?? {}).map((entry, index) => (
          <div key={index} className="contents">
            <dt className="text-muted">{t.noteText}</dt>
            <dd className="whitespace-pre-wrap">{entry.note}</dd>
          </div>
        ))}
      </dl>
    </article>
  ) : narrow ? null : (
    <div className="hidden flex-1 md:grid">
      <EmptyState title={t.contactSelect} />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {list}
      {detail}
      {editing && book ? (
        <ContactEditor
          t={t}
          card={editing.card}
          books={state.books}
          defaultBookId={book.id}
          {...(editing.seed ? { seed: editing.seed } : {})}
          onClose={() => {
            setEditing(null);
          }}
          onSave={(input: ContactInput, existing) => controller.saveCard(input, existing ?? undefined)}
        />
      ) : null}
      {group ? (
        <GroupDialog
          t={t}
          group={group === 'new' ? null : group}
          people={state.cards.filter((card) => card.kind !== 'group')}
          onClose={() => {
            setGroup(null);
          }}
          onSave={(name, uids) => controller.saveGroup(name, uids, group === 'new' ? undefined : group)}
          onDelete={(entry) => controller.removeCard(entry.id)}
        />
      ) : null}
      {duplicates ? (
        <DuplicatesDialog
          t={t}
          groups={controller.duplicates()}
          cards={state.cards}
          onMerge={(primary, others) => controller.merge(primary, others)}
          onClose={() => {
            setDuplicates(false);
          }}
        />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
