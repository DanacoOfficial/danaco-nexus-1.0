// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contact-editor.tsx
// Responsibility:   Implements contact-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { AddressBook, ContactCard, ContactInput } from '@nexus-mail/jmap-client';
import { useRef, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';
import { ContactAvatar } from './contact-avatar';
import { photoDataUri } from './contact-photo';
import {
  cardFromForm,
  type Context,
  type ContactForm,
  contactProblem,
  emptyContactForm,
  formFromCard,
  type Labelled,
  MAX_PHOTO_BYTES,
} from './contact-form';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

type TextKey = {
  [K in keyof ContactForm]: ContactForm[K] extends string ? K : never;
}[keyof ContactForm];

export interface ContactEditorProps {
  t: Record<MessageKey, string>;
  card: ContactCard | null;
  books: readonly AddressBook[];
  defaultBookId: string;
  /** Values to start a new card with (a person added from the organization's list or from a message). */
  seed?: { name: string; email: string };
  onSave: (input: ContactInput, existing: ContactCard | null) => Promise<void>;
  onClose: () => void;
}

function LabelledList(props: {
  t: Record<MessageKey, string>;
  legend: string;
  type: 'email' | 'tel';
  rows: Labelled[];
  onChange: (rows: Labelled[]) => void;
}) {
  const { t, rows } = props;
  const set = (index: number, change: Partial<Labelled>) => {
    props.onChange(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted">{props.legend}</legend>
      {rows.map((row, index) => (
        <div key={index} className="flex gap-2">
          <input
            type={props.type}
            aria-label={props.legend}
            className={`${field} min-w-0 flex-1`}
            value={row.value}
            onChange={(event) => {
              set(index, { value: event.target.value });
            }}
          />
          <select
            aria-label={t.contactContext}
            className={field}
            value={row.context}
            onChange={(event) => {
              set(index, { context: event.target.value as Context });
            }}
          >
            <option value="">{t.contextNone}</option>
            <option value="work">{t.contextWork}</option>
            <option value="private">{t.contextPrivate}</option>
          </select>
          {rows.length > 1 ? (
            <button
              type="button"
              aria-label={t.remove}
              className="rounded px-2 hover:bg-hover"
              onClick={() => {
                props.onChange(rows.filter((_, at) => at !== index));
              }}
            >
              ×
            </button>
          ) : null}
        </div>
      ))}
      <button
        type="button"
        className="self-start rounded-lg px-2 py-1 text-accent hover:bg-hover"
        onClick={() => {
          props.onChange([...rows, { value: '', context: '' }]);
        }}
      >
        {t.contactAddField}
      </button>
    </fieldset>
  );
}

/** Full card: names, work, addresses and phones (several, with their kind), postal address, birthday, notes and photo. */
export function ContactEditor({ t, card, books, defaultBookId, seed, onSave, onClose }: ContactEditorProps) {
  const [form, setForm] = useState<ContactForm>(() => {
    if (card) return formFromCard(card);
    const start = emptyContactForm(defaultBookId);
    if (!seed) return start;
    const [given = '', ...rest] = seed.name.split(' ');
    return { ...start, given, surname: rest.join(' '), emails: [{ value: seed.email, context: '' }] };
  });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const patch = (change: Partial<ContactForm>) => {
    setForm((current) => ({ ...current, ...change }));
  };
  const text = (key: TextKey, label: string, type = 'text') => (
    <label className="flex flex-col gap-1">
      <span className="text-muted">{label}</span>
      <input
        type={type}
        className={field}
        value={form[key]}
        onChange={(event) => {
          patch({ [key]: event.target.value });
        }}
      />
    </label>
  );

  return (
    <Dialog title={card ? t.contactEdit : t.contactNew} closeLabel={t.close} onClose={onClose} wide>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const found = contactProblem(form);
          if (found) {
            setProblem(found === 'empty' ? t.contactEmpty : t.contactInvalid);
            return;
          }
          setBusy(true);
          onSave(cardFromForm(form, card), card).then(onClose, () => {
            setProblem(t.saveFailed);
            setBusy(false);
          });
        }}
      >
        <div className="flex items-center gap-4">
          <ContactAvatar
            card={{
              name: { full: `${form.given} ${form.surname}`.trim() },
              media: form.photo ? { p: { kind: 'photo', uri: form.photo } } : null,
            }}
            size={64}
          />
          <input
            ref={picker}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label={t.contactPhoto}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              if (file.size > MAX_PHOTO_BYTES * 4) {
                setProblem(t.contactPhotoTooLarge);
                return;
              }
              photoDataUri(file).then(
                (uri) => {
                  patch({ photo: uri });
                },
                () => {
                  setProblem(t.contactPhotoFailed);
                },
              );
            }}
          />
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
            onClick={() => picker.current?.click()}
          >
            {form.photo ? t.contactPhotoChange : t.contactPhoto}
          </button>
          {form.photo ? (
            <button
              type="button"
              className="rounded-lg px-3 py-1.5 text-danger hover:bg-hover"
              onClick={() => {
                patch({ photo: null });
              }}
            >
              {t.contactPhotoRemove}
            </button>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {text('given', t.contactGiven)}
          {text('surname', t.contactSurname)}
          {text('nickname', t.contactNickname)}
          {text('organization', t.contactOrganization)}
          {text('title', t.contactTitle)}
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.contactBook}</span>
            <select
              className={field}
              value={form.bookId}
              onChange={(event) => {
                patch({ bookId: event.target.value });
              }}
            >
              {books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <LabelledList
          t={t}
          legend={t.contactEmail}
          type="email"
          rows={form.emails}
          onChange={(emails) => {
            patch({ emails });
          }}
        />
        <LabelledList
          t={t}
          legend={t.contactPhone}
          type="tel"
          rows={form.phones}
          onChange={(phones) => {
            patch({ phones });
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {text('street', t.contactStreet)}
          {text('city', t.contactCity)}
          {text('postcode', t.contactPostcode)}
          {text('country', t.contactCountry)}
          {text('birthday', t.contactBirthday, 'date')}
          {text('url', t.contactUrl, 'url')}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.noteText}</span>
          <textarea
            className={`${field} min-h-20`}
            value={form.notes}
            onChange={(event) => {
              patch({ notes: event.target.value });
            }}
          />
        </label>
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={onClose}>
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
          >
            {t.save}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
