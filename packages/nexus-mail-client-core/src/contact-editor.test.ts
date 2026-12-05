// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/contact-editor.test.ts
// Responsibility:   Implements contact-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  cardFromDraft,
  type ContactDraft,
  contactDraftFromCard,
  contactDraftProblem,
  emptyContactDraft,
} from './contact-editor.js';

const card = (over: Record<string, unknown> = {}): ContactCard =>
  ({ id: 'c1', uid: 'u1', addressBookIds: { book1: true }, ...over }) as unknown as ContactCard;

const draft = (over: Partial<ContactDraft> = {}): ContactDraft => ({ ...emptyContactDraft('book1'), ...over });

describe('empty draft', () => {
  it('has one empty row for an address and one for a phone number', () => {
    expect(emptyContactDraft('b')).toMatchObject({
      bookId: 'b',
      given: '',
      emails: [{ value: '', context: '' }],
      phones: [{ value: '', context: '' }],
      photo: null,
    });
  });
});

describe('form from a card', () => {
  it('reads every field the form shows', () => {
    const form = contactDraftFromCard(
      card({
        name: { full: 'Anna Nowak', components: [{ kind: 'given', value: 'Anna' }, { kind: 'surname', value: 'Nowak' }] },
        nicknames: { n: { name: 'Ania' } },
        organizations: { o: { name: 'Danaco' } },
        titles: { t: { name: 'Doktor' } },
        emails: {
          a: { address: 'anna@work.pl', contexts: { work: true } },
          b: { address: 'anna@home.pl', contexts: { private: true } },
          c: { address: 'anna@other.pl' },
        },
        phones: { p: { number: '+48 600 100 200', contexts: { work: true } } },
        addresses: {
          a: {
            components: [
              { kind: 'name', value: 'Długa 1' },
              { kind: 'locality', value: 'Gdańsk' },
              { kind: 'postcode', value: '80-001' },
              { kind: 'country', value: 'Polska' },
            ],
          },
        },
        anniversaries: { x: { kind: 'death', date: { year: 2000, month: 1, day: 1 } }, b: { kind: 'birth', date: { year: 1990, month: 3, day: 7 } } },
        onlineServices: { u: { uri: 'https://danaco.pl' } },
        notes: { m1: { note: 'Pierwsza' }, m2: { note: 'Druga' } },
        media: { x: { kind: 'logo', uri: 'data:logo' }, p: { kind: 'photo', uri: 'data:photo' } },
      }),
    );
    expect(form).toEqual({
      bookId: 'book1',
      given: 'Anna',
      surname: 'Nowak',
      nickname: 'Ania',
      organization: 'Danaco',
      title: 'Doktor',
      emails: [
        { value: 'anna@work.pl', context: 'work' },
        { value: 'anna@home.pl', context: 'private' },
        { value: 'anna@other.pl', context: '' },
      ],
      phones: [{ value: '+48 600 100 200', context: 'work' }],
      street: 'Długa 1',
      city: 'Gdańsk',
      postcode: '80-001',
      country: 'Polska',
      birthday: '1990-03-07',
      url: 'https://danaco.pl',
      notes: 'Pierwsza\nDruga',
      photo: 'data:photo',
    });
  });

  it('guesses the given name and surname from a full name that has no parts', () => {
    const form = contactDraftFromCard(card({ name: { full: 'Anna Maria Nowak' } }));
    expect(form).toMatchObject({ given: 'Anna', surname: 'Maria Nowak' });
    expect(contactDraftFromCard(card({ name: { full: 'Madonna' } }))).toMatchObject({ given: 'Madonna', surname: '' });
  });

  it('takes the parts when only one of them is there', () => {
    const form = contactDraftFromCard(card({ name: { full: 'Nowak', components: [{ kind: 'surname', value: 'Nowak' }] } }));
    expect(form).toMatchObject({ given: '', surname: 'Nowak' });
  });

  it('falls back to empty values and a single empty row for a bare card', () => {
    const form = contactDraftFromCard(card({ addressBookIds: {} }));
    expect(form).toMatchObject({
      bookId: '',
      given: '',
      surname: '',
      nickname: '',
      organization: '',
      title: '',
      emails: [{ value: '', context: '' }],
      phones: [{ value: '', context: '' }],
      street: '',
      birthday: '',
      url: '',
      notes: '',
      photo: null,
    });
  });

  it('leaves out a birthday that has no full date', () => {
    expect(contactDraftFromCard(card({ anniversaries: { b: { kind: 'birth', date: { year: 1990, month: 3 } } } })).birthday).toBe('');
    expect(contactDraftFromCard(card({ anniversaries: { b: { kind: 'birth', date: { year: 990, month: 3, day: 7 } } } })).birthday).toBe('0990-03-07');
  });
});

describe('checking the form', () => {
  it('needs a name, an organization, an address or a phone number', () => {
    expect(contactDraftProblem(draft())).toBe('empty');
    expect(contactDraftProblem(draft({ given: '   ' }))).toBe('empty');
    expect(contactDraftProblem(draft({ given: 'Anna' }))).toBeNull();
    expect(contactDraftProblem(draft({ surname: 'Nowak' }))).toBeNull();
    expect(contactDraftProblem(draft({ organization: 'Danaco' }))).toBeNull();
    expect(contactDraftProblem(draft({ phones: [{ value: '600', context: '' }] }))).toBeNull();
    expect(contactDraftProblem(draft({ emails: [{ value: 'a@b.pl', context: '' }] }))).toBeNull();
  });

  it('refuses an address that is not one, whichever row it is on', () => {
    expect(contactDraftProblem(draft({ given: 'A', emails: [{ value: 'nie-adres', context: '' }] }))).toBe('email');
    expect(
      contactDraftProblem(
        draft({ given: 'A', emails: [{ value: 'a@b.pl', context: '' }, { value: 'a@b', context: '' }, { value: '', context: '' }] }),
      ),
    ).toBe('email');
  });
});

describe('card from the form', () => {
  it('builds a whole card from a filled form', () => {
    const input = cardFromDraft(
      draft({
        given: ' Anna ',
        surname: 'Nowak',
        nickname: 'Ania',
        organization: 'Danaco',
        title: 'Doktor',
        emails: [{ value: ' anna@work.pl ', context: 'work' }, { value: '', context: '' }, { value: 'anna@home.pl', context: 'private' }, { value: 'a@x.pl', context: '' }],
        phones: [{ value: '600', context: '' }],
        street: 'Długa 1',
        city: '',
        postcode: '80-001',
        country: '  ',
        birthday: '1990-03-07',
        url: 'https://danaco.pl',
        notes: 'Notatka',
        photo: 'data:photo',
      }),
      null,
    );
    expect(input).toEqual({
      addressBookIds: { book1: true },
      name: {
        full: 'Anna Nowak',
        components: [
          { kind: 'given', value: 'Anna' },
          { kind: 'surname', value: 'Nowak' },
        ],
      },
      nicknames: { n1: { name: 'Ania' } },
      organizations: { o1: { name: 'Danaco' } },
      titles: { t1: { name: 'Doktor', kind: 'title' } },
      emails: {
        e1: { address: 'anna@work.pl', contexts: { work: true } },
        e2: { address: 'anna@home.pl', contexts: { private: true } },
        e3: { address: 'a@x.pl' },
      },
      phones: { p1: { number: '600' } },
      addresses: {
        a1: {
          '@type': 'Address',
          components: [
            { kind: 'name', value: 'Długa 1' },
            { kind: 'postcode', value: '80-001' },
          ],
        },
      },
      anniversaries: { b1: { kind: 'birth', date: { year: 1990, month: 3, day: 7 } } },
      onlineServices: { u1: { uri: 'https://danaco.pl' } },
      notes: { m1: { note: 'Notatka' } },
      media: { photo1: { kind: 'photo', uri: 'data:photo' } },
    });
  });

  it('clears the fields the form leaves empty', () => {
    const input = cardFromDraft(draft({ birthday: '7.3.1990' }), null);
    expect(input).toMatchObject({
      name: null,
      nicknames: null,
      organizations: null,
      titles: null,
      emails: null,
      phones: null,
      addresses: null,
      anniversaries: null,
      onlineServices: null,
      notes: null,
      media: null,
    });
  });

  it('names the card after the organization when no person is named, and after the person otherwise', () => {
    expect(cardFromDraft(draft({ organization: ' Danaco ' }), null).name).toEqual({ full: 'Danaco' });
    expect(cardFromDraft(draft({ given: 'Anna' }), null).name).toEqual({ full: 'Anna', components: [{ kind: 'given', value: 'Anna' }] });
    expect(cardFromDraft(draft({ surname: 'Nowak', organization: 'Danaco' }), null).name).toEqual({
      full: 'Nowak',
      components: [{ kind: 'surname', value: 'Nowak' }],
    });
  });

  it('lays the form over an existing card and keeps what the form does not show', () => {
    const input = cardFromDraft(draft({ given: 'Anna', bookId: 'book2' }), card({ uid: 'u9', kind: 'individual', extra: { keep: true } }));
    expect(input).not.toHaveProperty('id');
    expect(input).toMatchObject({ uid: 'u9', kind: 'individual', extra: { keep: true }, addressBookIds: { book2: true } });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
