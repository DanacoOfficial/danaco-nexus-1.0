// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contact-form.test.ts
// Responsibility:   Implements contact-form.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { cardFromForm, contactProblem, emptyContactForm, formFromCard } from './contact-form';

const card: ContactCard = {
  id: 'k1',
  uid: 'u1',
  addressBookIds: { b1: true },
  name: {
    full: 'Anna Maria Nowak',
    components: [
      { kind: 'given', value: 'Anna' },
      { kind: 'surname', value: 'Nowak' },
    ],
  },
  nicknames: { n: { name: 'Ania' } },
  emails: {
    a: { address: 'anna@firma.example', contexts: { work: true } },
    b: { address: 'anna@dom.example', contexts: { private: true } },
  },
  phones: { p: { number: '+48 600 100 200' } },
  organizations: { o: { name: 'Firma' } },
  titles: { t: { name: 'Dyrektor' } },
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
  anniversaries: { b: { kind: 'birth', date: { year: 1990, month: 5, day: 6 } } },
  onlineServices: { u: { uri: 'https://anna.example' } },
  notes: { m: { note: 'Pierwsza' }, n: { note: 'Druga' } },
  media: { p: { kind: 'photo', uri: 'data:image/jpeg;base64,AA==' } },
  members: { x: true },
};

describe('contact form', () => {
  it('reads every field of a card', () => {
    const form = formFromCard(card);
    expect(form).toMatchObject({
      bookId: 'b1',
      given: 'Anna',
      surname: 'Nowak',
      nickname: 'Ania',
      organization: 'Firma',
      title: 'Dyrektor',
      street: 'Długa 1',
      city: 'Gdańsk',
      postcode: '80-001',
      country: 'Polska',
      birthday: '1990-05-06',
      url: 'https://anna.example',
      notes: 'Pierwsza\nDruga',
      photo: 'data:image/jpeg;base64,AA==',
    });
    expect(form.emails).toEqual([
      { value: 'anna@firma.example', context: 'work' },
      { value: 'anna@dom.example', context: 'private' },
    ]);
    expect(form.phones).toEqual([{ value: '+48 600 100 200', context: '' }]);
  });

  it('splits a bare full name and leaves an empty row for new fields', () => {
    const form = formFromCard({ id: 'k2', addressBookIds: {}, name: { full: 'Jan van der Berg' } });
    expect(form).toMatchObject({ bookId: '', given: 'Jan', surname: 'van der Berg' });
    expect(form.emails).toEqual([{ value: '', context: '' }]);
    expect(emptyContactForm('b9').bookId).toBe('b9');
    expect(formFromCard({ id: 'k3', addressBookIds: { b1: true } }).given).toBe('');
  });

  it('refuses an empty card and a wrong address', () => {
    const form = emptyContactForm('b1');
    expect(contactProblem(form)).toBe('empty');
    expect(contactProblem({ ...form, emails: [{ value: 'zle', context: '' }], given: 'Jan' })).toBe('email');
    expect(contactProblem({ ...form, organization: 'Firma' })).toBeNull();
    expect(contactProblem({ ...form, phones: [{ value: '600', context: '' }] })).toBeNull();
  });

  it('builds a card and keeps what the form does not show', () => {
    const form = {
      ...formFromCard(card),
      given: 'Ania',
      notes: '',
      url: '',
      photo: null,
      phones: [{ value: '', context: '' as const }],
    };
    const input = cardFromForm(form, card);
    expect(input).toMatchObject({ uid: 'u1', members: { x: true } });
    expect(input).not.toHaveProperty('id');
    expect(input.name).toEqual({
      full: 'Ania Nowak',
      components: [
        { kind: 'given', value: 'Ania' },
        { kind: 'surname', value: 'Nowak' },
      ],
    });
    expect(input).toMatchObject({ notes: null, onlineServices: null, media: null, phones: null });
    expect(input.emails).toEqual({
      e1: { address: 'anna@firma.example', contexts: { work: true } },
      e2: { address: 'anna@dom.example', contexts: { private: true } },
    });
    expect(input.anniversaries).toEqual({ b1: { kind: 'birth', date: { year: 1990, month: 5, day: 6 } } });
  });

  it('builds a new card of a company only', () => {
    const input = cardFromForm({ ...emptyContactForm('b1'), organization: 'Firma', birthday: 'jutro' }, null);
    expect(input.name).toEqual({ full: 'Firma' });
    expect(input).toMatchObject({
      addressBookIds: { b1: true },
      organizations: { o1: { name: 'Firma' } },
      emails: null,
      addresses: null,
      anniversaries: null,
      nicknames: null,
      titles: null,
    });
    expect(cardFromForm(emptyContactForm('b1'), null).name).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
