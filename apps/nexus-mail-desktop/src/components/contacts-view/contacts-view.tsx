// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/contacts-view/contacts-view.tsx
// Responsibility:   Implements contacts-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Avatar,
  ConfirmAction,
  Button,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
  useToast,
} from '@nexus-mail/design-system/web';
import {
  type ContactContext,
  type ContactDraft,
  type ContactsController,
  type LabelledValue,
  MAX_PHOTO_BYTES,
  cardFromDraft,
  contactDraftFromCard,
  contactDraftProblem,
  describeError,
  emptyContactDraft,
} from '@nexus-mail/client-core';
import { type ContactCard, type DirectoryEntry, contactName } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { useObservable } from '@nexus-mail/client-core/react';
import { tauriShell } from '../../shell.js';
import { LoadingView } from '../state-views.js';
import './contacts-view.css';

const DIRECTORY = 'directory';
const GROUP_PREFIX = 'group:';

export function ContactsView() {
  const { collaboration, translator } = useApp();
  if (!collaboration.people) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Contacts people={collaboration.people} />;
}

function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(new Error('photo'));
    };
    reader.readAsDataURL(file);
  });
}

function Contacts({ people }: { people: ContactsController }) {
  const { translator, openCompose, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const importer = useRef<HTMLInputElement>(null);
  const photoPicker = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [source, setSource] = useState('');
  const [selected, setSelected] = useState<ContactCard | 'new' | null>(null);
  const [draft, setDraft] = useState<ContactDraft>(emptyContactDraft(''));
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [group, setGroup] = useState<ContactCard | 'new' | null>(null);
  const [duplicates, setDuplicates] = useState<ReturnType<ContactsController['duplicates']> | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const state = useObservable(people);
  const groups = useMemo(() => state.cards.filter((card) => card.kind === 'group'), [state.cards]);

  useEffect(() => {
    if (source !== DIRECTORY) return;
    let current = true;
    void people.browseDirectory(debounced).then((entries) => {
      if (current) setDirectory(entries);
    });
    return () => {
      current = false;
    };
  }, [people, source, debounced]);

  const cards = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const chosenGroup = source.startsWith(GROUP_PREFIX)
      ? groups.find((card) => card.id === source.slice(GROUP_PREFIX.length))
      : undefined;
    const members = chosenGroup ? new Set(Object.keys(chosenGroup.members ?? {})) : null;
    const real = state.cards.filter(
      (card) =>
        card.kind !== 'group' && (members === null || (card.uid !== undefined && members.has(card.uid))),
    );
    const matching =
      needle === ''
        ? real
        : real.filter((card) =>
            [contactName(card), ...Object.values(card.emails ?? {}).map((entry) => entry.address)].some(
              (text) => text.toLowerCase().includes(needle),
            ),
          );
    return matching.sort((a, b) => contactName(a).localeCompare(contactName(b)));
  }, [state.cards, groups, source, debounced]);

  const bookId = people.defaultBook()?.id ?? '';
  const choose = (card: ContactCard | 'new') => {
    setSelected(card);
    setDraft(card === 'new' ? emptyContactDraft(bookId) : contactDraftFromCard(card));
  };

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const problem = contactDraftProblem(draft);
  const save = async () => {
    if (problem === 'empty') {
      toast.show({ title: t('contacts.emptyContact'), tone: 'danger' });
      return;
    }
    if (problem === 'email') {
      toast.show({ title: t('contacts.invalidEmail'), tone: 'danger' });
      return;
    }
    if (draft.bookId === '') return;
    try {
      await people.saveCard(
        cardFromDraft(draft, selected && selected !== 'new' ? selected : null),
        selected && selected !== 'new' ? selected : undefined,
      );
      setSelected(null);
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!selected || selected === 'new') return;
    try {
      await people.removeCard(selected.id);
      setSelected(null);
    } catch (error) {
      fail(error);
    }
  };

  const set = (patch: Partial<ContactDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const setValue = (key: 'emails' | 'phones', index: number, patch: Partial<LabelledValue>) => {
    setDraft((current) => ({
      ...current,
      [key]: current[key].map((entry, at) => (at === index ? { ...entry, ...patch } : entry)),
    }));
  };
  const addValue = (key: 'emails' | 'phones') => {
    setDraft((current) => ({
      ...current,
      [key]: [...current[key], { value: '', context: '' as ContactContext }],
    }));
  };

  const contextOptions = [
    { value: '', label: t('contacts.contextNone') },
    { value: 'work', label: t('contacts.contextWork') },
    { value: 'private', label: t('contacts.contextPrivate') },
  ];

  const importFile = async (file: File | undefined) => {
    if (!file || bookId === '') return;
    try {
      const kind = /\.csv$/i.test(file.name) ? 'csv' : 'vcard';
      const count = await people.importFile(await file.text(), kind, bookId);
      toast.show({ title: t('contacts.imported', { count }), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const exportFile = async (kind: 'vcard' | 'csv') => {
    try {
      const text = people.exportFile(kind, []);
      const name = kind === 'vcard' ? 'kontakty.vcf' : 'kontakty.csv';
      const saved = await tauriShell.saveFile(name, new TextEncoder().encode(text), false);
      if (saved) toast.show({ title: t('contacts.exported'), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_PHOTO_BYTES) {
      toast.show({ title: t('contacts.photoFailed'), tone: 'danger' });
      return;
    }
    try {
      set({ photo: await readPhoto(file) });
    } catch {
      toast.show({ title: t('contacts.photoFailed'), tone: 'danger' });
    }
  };

  const sourceOptions = [
    { value: '', label: t('contacts.sourceAll') },
    { value: DIRECTORY, label: t('contacts.sourceDirectory') },
    ...groups.map((card) => ({ value: `${GROUP_PREFIX}${card.id}`, label: contactName(card) })),
  ];
  const openedGroup = source.startsWith(GROUP_PREFIX)
    ? groups.find((card) => card.id === source.slice(GROUP_PREFIX.length))
    : undefined;

  return (
    <section className="contacts-view" aria-label={t('contacts.title')}>
      <div className="contacts-view-list">
        <div className="contacts-view-tools">
          <Input
            label={t('contacts.search')}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <Select
            label={t('contacts.title')}
            value={source}
            options={sourceOptions}
            onChange={(event) => {
              setSource(event.target.value);
              setSelected(null);
            }}
          />
          <div className="contacts-view-actions">
            <Button
              variant="primary"
              onClick={() => {
                choose('new');
              }}
            >
              {t('contacts.new')}
            </Button>
            <Button
              onClick={() => {
                setGroup('new');
              }}
            >
              {t('contacts.newGroup')}
            </Button>
            {openedGroup ? (
              <Button
                onClick={() => {
                  setGroup(openedGroup);
                }}
              >
                {t('contacts.groupMembers')}
              </Button>
            ) : null}
          </div>
          <div className="contacts-view-actions">
            <Button
              onClick={() => {
                importer.current?.click();
              }}
            >
              {t('contacts.import')}
            </Button>
            <Button
              onClick={() => {
                void exportFile('vcard');
              }}
            >
              {t('contacts.exportVcard')}
            </Button>
            <Button
              onClick={() => {
                void exportFile('csv');
              }}
            >
              {t('contacts.exportCsv')}
            </Button>
            <Button
              onClick={() => {
                setDuplicates(people.duplicates());
              }}
            >
              {t('contacts.duplicates')}
            </Button>
          </div>
          <input
            ref={importer}
            type="file"
            accept=".vcf,.csv,text/vcard,text/csv"
            hidden
            onChange={(event) => {
              void importFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
        {!state.loaded ? <LoadingView /> : null}
        {state.loaded && source !== DIRECTORY && cards.length === 0 ? (
          <EmptyState title={t('contacts.empty')} />
        ) : null}
        {state.loaded && source === DIRECTORY ? (
          <ul className="contacts-view-cards">
            {directory.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="contacts-view-card"
                  onClick={() => {
                    openCompose({ kind: 'fields', fields: { to: entry.email } });
                  }}
                >
                  <Avatar name={entry.name} email={entry.email} />
                  <span className="contacts-view-card-text">
                    <span>{entry.name}</span>
                    <span className="contacts-view-card-address">{entry.email}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {state.loaded && source !== DIRECTORY ? (
          <ul className="contacts-view-cards">
            {cards.map((card) => {
              const address = Object.values(card.emails ?? {})[0]?.address ?? '';
              return (
                <li key={card.id}>
                  <button
                    type="button"
                    className="contacts-view-card"
                    aria-current={
                      selected !== null && selected !== 'new' && selected.id === card.id ? 'true' : undefined
                    }
                    onClick={() => {
                      choose(card);
                    }}
                  >
                    <Avatar name={contactName(card)} email={address} />
                    <span className="contacts-view-card-text">
                      <span>{contactName(card)}</span>
                      <span className="contacts-view-card-address">{address}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="contacts-view-detail">
        {selected ? (
          <form
            className="contacts-view-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="contacts-view-actions">
              {draft.photo ? (
                <img className="contacts-view-photo" src={draft.photo} alt={t('contacts.photo')} />
              ) : null}
              <Button
                onClick={() => {
                  photoPicker.current?.click();
                }}
              >
                {t('contacts.photoChoose')}
              </Button>
              {draft.photo ? (
                <Button
                  onClick={() => {
                    set({ photo: null });
                  }}
                >
                  {t('contacts.photoRemove')}
                </Button>
              ) : null}
              <input
                ref={photoPicker}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  void choosePhoto(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </div>
            <Input
              label={t('contacts.given')}
              value={draft.given}
              onChange={(event) => {
                set({ given: event.target.value });
              }}
            />
            <Input
              label={t('contacts.surname')}
              value={draft.surname}
              onChange={(event) => {
                set({ surname: event.target.value });
              }}
            />
            <Input
              label={t('contacts.nickname')}
              value={draft.nickname}
              onChange={(event) => {
                set({ nickname: event.target.value });
              }}
            />
            <Input
              label={t('contacts.organization')}
              value={draft.organization}
              onChange={(event) => {
                set({ organization: event.target.value });
              }}
            />
            <Input
              label={t('contacts.jobTitle')}
              value={draft.title}
              onChange={(event) => {
                set({ title: event.target.value });
              }}
            />
            {draft.emails.map((entry, index) => (
              <div className="contacts-view-values" key={`e${String(index)}`}>
                <Input
                  label={t('contacts.email')}
                  type="email"
                  value={entry.value}
                  onChange={(event) => {
                    setValue('emails', index, { value: event.target.value });
                  }}
                />
                <Select
                  label={t('contacts.contextNone')}
                  value={entry.context}
                  options={contextOptions}
                  onChange={(event) => {
                    setValue('emails', index, { context: event.target.value as ContactContext });
                  }}
                />
              </div>
            ))}
            <Button
              onClick={() => {
                addValue('emails');
              }}
            >
              {t('contacts.addEmail')}
            </Button>
            {draft.phones.map((entry, index) => (
              <div className="contacts-view-values" key={`p${String(index)}`}>
                <Input
                  label={t('contacts.phone')}
                  type="tel"
                  value={entry.value}
                  onChange={(event) => {
                    setValue('phones', index, { value: event.target.value });
                  }}
                />
                <Select
                  label={t('contacts.contextNone')}
                  value={entry.context}
                  options={contextOptions}
                  onChange={(event) => {
                    setValue('phones', index, { context: event.target.value as ContactContext });
                  }}
                />
              </div>
            ))}
            <Button
              onClick={() => {
                addValue('phones');
              }}
            >
              {t('contacts.addPhone')}
            </Button>
            <Input
              label={t('contacts.street')}
              value={draft.street}
              onChange={(event) => {
                set({ street: event.target.value });
              }}
            />
            <Input
              label={t('contacts.postcode')}
              value={draft.postcode}
              onChange={(event) => {
                set({ postcode: event.target.value });
              }}
            />
            <Input
              label={t('contacts.city')}
              value={draft.city}
              onChange={(event) => {
                set({ city: event.target.value });
              }}
            />
            <Input
              label={t('contacts.country')}
              value={draft.country}
              onChange={(event) => {
                set({ country: event.target.value });
              }}
            />
            <Input
              label={t('contacts.birthday')}
              type="date"
              value={draft.birthday}
              onChange={(event) => {
                set({ birthday: event.target.value });
              }}
            />
            <Input
              label={t('contacts.url')}
              type="url"
              value={draft.url}
              onChange={(event) => {
                set({ url: event.target.value });
              }}
            />
            <Textarea
              label={t('contacts.note')}
              value={draft.notes}
              onChange={(event) => {
                set({ notes: event.target.value });
              }}
            />
            <div className="contacts-view-actions">
              <Button type="submit" variant="primary">
                {t('actions.save')}
              </Button>
              {draft.emails[0]?.value ? (
                <Button
                  onClick={() => {
                    openCompose({ kind: 'fields', fields: { to: draft.emails[0]?.value ?? '' } });
                  }}
                >
                  {t('contacts.write')}
                </Button>
              ) : null}
              {selected !== 'new' ? (
                <ConfirmAction
                  label={t('contacts.delete')}
                  title={t('confirm.removeContactTitle')}
                  description={t('confirm.irreversible')}
                  target={contactName(selected)}
                  confirmLabel={t('contacts.delete')}
                  cancelLabel={t('actions.cancel')}
                  closeLabel={t('actions.close')}
                  variant="danger"
                  onConfirm={() => remove()}
                />
              ) : null}
            </div>
          </form>
        ) : (
          <EmptyState title={t('contacts.title')} />
        )}
      </div>
      {group ? (
        <GroupDialog
          people={people}
          group={group === 'new' ? null : group}
          onClose={() => {
            setGroup(null);
          }}
          onFail={fail}
        />
      ) : null}
      {duplicates ? (
        <Dialog
          open
          onClose={() => {
            setDuplicates(null);
          }}
          title={t('contacts.duplicates')}
          closeLabel={t('actions.close')}
        >
          {duplicates.length === 0 ? (
            <p>{t('contacts.duplicatesNone')}</p>
          ) : (
            <p>{t('contacts.duplicatesIntro')}</p>
          )}
          {duplicates.map((found) => (
            <div key={found.ids.join('|')} className="contacts-view-duplicate">
              <ul className="contacts-view-duplicate-people">
                {found.ids.map((id) => {
                  const card = state.cards.find((entry) => entry.id === id);
                  return card ? <li key={id}>{contactName(card)}</li> : null;
                })}
              </ul>
              <span>
                {found.reasons
                  .map((reason) =>
                    t(
                      reason === 'email'
                        ? 'contacts.reasonEmail'
                        : reason === 'phone'
                          ? 'contacts.reasonPhone'
                          : 'contacts.reasonName',
                    ),
                  )
                  .join(', ')}
              </span>
              <Button
                onClick={() => {
                  const [primary, ...others] = found.ids;
                  if (primary === undefined) return;
                  void people
                    .merge(primary, others)
                    .then(() => {
                      setDuplicates(people.duplicates());
                    })
                    .catch(fail);
                }}
              >
                {t('contacts.merge')}
              </Button>
            </div>
          ))}
        </Dialog>
      ) : null}
    </section>
  );
}

function GroupDialog(props: {
  people: ContactsController;
  group: ContactCard | null;
  onClose: () => void;
  onFail: (error: unknown) => void;
}) {
  const { translator } = useApp();
  const t = translator.t;
  const state = useObservable(props.people);
  const [name, setName] = useState(props.group ? contactName(props.group) : '');
  const [members, setMembers] = useState<Set<string>>(new Set(Object.keys(props.group?.members ?? {})));
  const [busy, setBusy] = useState(false);
  const everyone = state.cards.filter((card) => card.kind !== 'group' && card.uid !== undefined);

  const toggle = (uid: string) => {
    setMembers((current) => {
      const next = new Set(current);
      if (!next.delete(uid)) next.add(uid);
      return next;
    });
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      props.onClose();
    } catch (error) {
      props.onFail(error);
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={props.onClose}
      title={props.group ? contactName(props.group) : t('contacts.newGroup')}
      closeLabel={t('actions.close')}
      footer={
        <>
          {props.group ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                const existing = props.group;
                if (existing) void run(() => props.people.removeCard(existing.id));
              }}
            >
              {t('contacts.deleteGroup')}
            </Button>
          ) : null}
          <Button onClick={props.onClose}>{t('actions.cancel')}</Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={name.trim() === ''}
            onClick={() => {
              void run(() => props.people.saveGroup(name.trim(), [...members], props.group ?? undefined));
            }}
          >
            {t('contacts.saveGroup')}
          </Button>
        </>
      }
    >
      <Input
        label={t('contacts.groupName')}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <ul className="contacts-view-members">
        {everyone.map((card) => (
          <li key={card.id} className="contacts-view-member">
            <label>
              <input
                type="checkbox"
                checked={card.uid !== undefined && members.has(card.uid)}
                onChange={() => {
                  if (card.uid !== undefined) toggle(card.uid);
                }}
              />{' '}
              {contactName(card)}
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
