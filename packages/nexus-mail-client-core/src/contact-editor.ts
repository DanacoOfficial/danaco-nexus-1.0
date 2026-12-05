// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/contact-editor.ts
// Responsibility:   Implements contact-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard, ContactInput } from '@nexus-mail/jmap-client';
import { omit } from '@nexus-mail/domain';

export type ContactContext = 'work' | 'private' | '';

export interface LabelledValue {
  value: string;
  context: ContactContext;
}

export interface ContactDraft {
  bookId: string;
  given: string;
  surname: string;
  nickname: string;
  organization: string;
  title: string;
  emails: LabelledValue[];
  phones: LabelledValue[];
  street: string;
  city: string;
  postcode: string;
  country: string;
  birthday: string;
  url: string;
  notes: string;
  photo: string | null;
}

const BIRTHDAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function contextOf(contexts: Record<string, true> | undefined): ContactContext {
  if (contexts?.['work']) return 'work';
  return contexts?.['private'] ? 'private' : '';
}

function contexts(context: ContactContext): { contexts: Record<string, true> } | Record<string, never> {
  return context ? { contexts: { [context]: true } } : {};
}

export function emptyContactDraft(bookId: string): ContactDraft {
  return {
    bookId,
    given: '',
    surname: '',
    nickname: '',
    organization: '',
    title: '',
    emails: [{ value: '', context: '' }],
    phones: [{ value: '', context: '' }],
    street: '',
    city: '',
    postcode: '',
    country: '',
    birthday: '',
    url: '',
    notes: '',
    photo: null,
  };
}

/** The editable fields of a card; what the form has no field for stays in the card untouched. */
export function contactDraftFromCard(card: ContactCard): ContactDraft {
  const part = (kind: string) => card.name?.components?.find((entry) => entry.kind === kind)?.value ?? '';
  const place = Object.values(card.addresses ?? {})[0];
  const piece = (kind: string) => place?.components?.find((entry) => entry.kind === kind)?.value ?? '';
  const born = Object.values(card.anniversaries ?? {}).find((entry) => entry.kind === 'birth')?.date;
  const emails = Object.values(card.emails ?? {}).map((entry) => ({
    value: entry.address,
    context: contextOf(entry.contexts),
  }));
  const phones = Object.values(card.phones ?? {}).map((entry) => ({
    value: entry.number,
    context: contextOf(entry.contexts),
  }));
  const full = card.name?.full ?? '';
  const [guessGiven = '', ...guessRest] = full.split(' ');
  const hasParts = part('given') !== '' || part('surname') !== '';
  return {
    bookId: Object.keys(card.addressBookIds)[0] ?? '',
    given: hasParts ? part('given') : guessGiven,
    surname: hasParts ? part('surname') : guessRest.join(' '),
    nickname: Object.values(card.nicknames ?? {})[0]?.name ?? '',
    organization: Object.values(card.organizations ?? {})[0]?.name ?? '',
    title: Object.values(card.titles ?? {})[0]?.name ?? '',
    emails: emails.length > 0 ? emails : [{ value: '', context: '' }],
    phones: phones.length > 0 ? phones : [{ value: '', context: '' }],
    street: piece('name'),
    city: piece('locality'),
    postcode: piece('postcode'),
    country: piece('country'),
    birthday:
      born?.year && born.month && born.day
        ? `${String(born.year).padStart(4, '0')}-${String(born.month).padStart(2, '0')}-${String(born.day).padStart(2, '0')}`
        : '',
    url: Object.values(card.onlineServices ?? {})[0]?.uri ?? '',
    notes: Object.values(card.notes ?? {})
      .map((entry) => entry.note)
      .join('\n'),
    photo: Object.values(card.media ?? {}).find((entry) => entry.kind === 'photo')?.uri ?? null,
  };
}

export function contactDraftProblem(form: ContactDraft): 'empty' | 'email' | null {
  const hasName = [form.given, form.surname, form.organization].some((value) => value.trim() !== '');
  const addresses = form.emails.map((entry) => entry.value.trim()).filter(Boolean);
  const hasOther = addresses.length > 0 || form.phones.some((entry) => entry.value.trim() !== '');
  if (!hasName && !hasOther) return 'empty';
  return addresses.every((address) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) ? null : 'email';
}

/** The card to store: the form laid over the existing card, so fields the form does not show survive. */
export function cardFromDraft(form: ContactDraft, existing: ContactCard | null): ContactInput {
  const base: ContactInput = existing ? omit(existing, 'id') : { addressBookIds: {} };
  const full = [form.given.trim(), form.surname.trim()].filter(Boolean).join(' ');
  const components = [
    ...(form.given.trim() ? [{ kind: 'given' as const, value: form.given.trim() }] : []),
    ...(form.surname.trim() ? [{ kind: 'surname' as const, value: form.surname.trim() }] : []),
  ];
  const emails = form.emails.filter((entry) => entry.value.trim() !== '');
  const phones = form.phones.filter((entry) => entry.value.trim() !== '');
  const address = [
    ['name', form.street],
    ['locality', form.city],
    ['postcode', form.postcode],
    ['country', form.country],
  ].flatMap(([kind, value]) => (value?.trim() ? [{ kind: kind as 'name', value: value.trim() }] : []));
  const born = BIRTHDAY.exec(form.birthday);
  return {
    ...base,
    addressBookIds: { [form.bookId]: true },
    name:
      full || form.organization.trim()
        ? { full: full || form.organization.trim(), ...(components.length > 0 ? { components } : {}) }
        : null,
    nicknames: form.nickname.trim() ? { n1: { name: form.nickname.trim() } } : null,
    organizations: form.organization.trim() ? { o1: { name: form.organization.trim() } } : null,
    titles: form.title.trim() ? { t1: { name: form.title.trim(), kind: 'title' } } : null,
    emails:
      emails.length > 0
        ? Object.fromEntries(
            emails.map((entry, index) => [
              `e${String(index + 1)}`,
              { address: entry.value.trim(), ...contexts(entry.context) },
            ]),
          )
        : null,
    phones:
      phones.length > 0
        ? Object.fromEntries(
            phones.map((entry, index) => [
              `p${String(index + 1)}`,
              { number: entry.value.trim(), ...contexts(entry.context) },
            ]),
          )
        : null,
    addresses: address.length > 0 ? { a1: { '@type': 'Address', components: address } } : null,
    anniversaries: born
      ? {
          b1: {
            kind: 'birth',
            date: { year: Number(born[1]), month: Number(born[2]), day: Number(born[3]) },
          },
        }
      : null,
    onlineServices: form.url.trim() ? { u1: { uri: form.url.trim() } } : null,
    notes: form.notes.trim() ? { m1: { note: form.notes.trim() } } : null,
    media: form.photo ? { photo1: { kind: 'photo', uri: form.photo } } : null,
  };
}

/** Name of the file chosen as a photo: only pictures of a size that fits in a card are accepted. */
export const MAX_PHOTO_BYTES = 1_500_000;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
