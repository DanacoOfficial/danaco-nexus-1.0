// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/contacts-variants.test.ts
// Responsibility:   Implements contacts-variants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  contactsFromCsv,
  contactsToCsv,
  initialsOf,
  mergeCards,
  parseVCards,
  serializeVCards,
} from './contacts.js';

const lines = (...rows: string[]) => rows.join('\r\n');
const only = (...rows: string[]) => parseVCards(lines('BEGIN:VCARD', ...rows, 'END:VCARD'))[0];
const values = <T>(record: Record<string, T> | null | undefined) => Object.values(record ?? {});

describe('reading less common vCard input', () => {
  it('keeps an escaped separator inside a name component', () => {
    const card = only('N:Nowak\\;Kowalska;Anna;;;');
    expect(card?.name?.components?.[0]).toEqual({ kind: 'surname', value: 'Nowak;Kowalska' });
    expect(card?.name?.full).toBe('Anna Nowak;Kowalska');
  });

  it('ignores lines without a name and keeps a colon inside a quoted parameter', () => {
    const card = only('FN:Jan', 'to nie jest linia', ':bez nazwy', 'EMAIL;X-LABEL="a:b":jan@example.com');
    expect(values(card?.emails).map((entry) => entry.address)).toEqual(['jan@example.com']);
  });

  it('reads a type given without a parameter name', () => {
    const card = only('FN:Jan', 'EMAIL;WORK:jan@work.example', 'TEL;HOME,VOICE:123');
    expect(values(card?.emails)[0]?.contexts).toEqual({ work: true });
    expect(values(card?.phones)[0]?.contexts).toEqual({ private: true });
  });

  it('reads the type of an address and skips an address without any part', () => {
    const card = only('FN:Jan', 'ADR;TYPE=HOME:;;Ulica 2;Miasto;;;', 'ADR:;;;;;;');
    expect(values(card?.addresses)).toHaveLength(1);
    expect(values(card?.addresses)[0]).toMatchObject({
      contexts: { private: true },
      components: [
        { kind: 'name', value: 'Ulica 2' },
        { kind: 'locality', value: 'Miasto' },
      ],
    });
  });

  it('reads an address that has no type', () => {
    const card = only('FN:Jan', 'ADR:;;Ulica 3;Miasto;;;');
    expect(values(card?.addresses)[0]).not.toHaveProperty('contexts');
  });

  it('reads an organization without units and skips an empty one', () => {
    const card = only('FN:Jan', 'ORG:Firma', 'ORG:;;');
    expect(values(card?.organizations)).toEqual([{ name: 'Firma' }]);
  });

  it('reads photos kept inline, with and without a type, and ignores a photo it cannot place', () => {
    expect(only('FN:A', 'PHOTO:data:image/png;base64,AAAA')?.media?.['photo1']).toEqual({
      kind: 'photo',
      uri: 'data:image/png;base64,AAAA',
    });
    expect(only('FN:A', 'PHOTO;ENCODING=b:QUJD')?.media?.['photo1']).toEqual({
      kind: 'photo',
      uri: 'data:image/jpeg;base64,QUJD',
      mediaType: 'image/jpeg',
    });
    expect(only('FN:A', 'PHOTO;ENCODING=b;TYPE=image/png:QUJD')?.media?.['photo1']?.mediaType).toBe(
      'image/png',
    );
    expect(only('FN:A', 'PHOTO:QUJD')).not.toHaveProperty('media');
  });

  it('ignores a birthday that is not a date', () => {
    expect(only('FN:A', 'BDAY:kiedys')).not.toHaveProperty('anniversaries');
  });

  it('makes a group only of a card that says so', () => {
    expect(only('FN:A', 'KIND:individual')).not.toHaveProperty('kind');
    expect(only('FN:A', 'X-ADDRESSBOOKSERVER-KIND:group')?.kind).toBe('group');
    expect(only('FN:A', 'X-ADDRESSBOOKSERVER-KIND:other')).not.toHaveProperty('kind');
  });
});

describe('writing less common vCard input', () => {
  it('names a card by its first address and leaves the name empty without one', () => {
    const text = serializeVCards([
      { addressBookIds: {}, emails: { a: { address: 'x@example.com' } } },
      { addressBookIds: {} },
    ]);
    expect(text).toContain('FN:x@example.com\r\nN:;;;;\r\n');
    expect(text).toContain('FN:\r\nN:;;;;\r\n');
  });

  it('writes an organization with units only, an online service without an address and both contexts', () => {
    const text = serializeVCards([
      {
        addressBookIds: {},
        uid: 'u-1',
        name: { full: 'Jan' },
        nicknames: { n: { name: 'Jaś' } },
        organizations: { o: { units: [{ name: 'Dział' }] }, p: { name: 'Firma' } },
        onlineServices: { u: { user: 'jan' } },
        phones: { p: { number: '123', contexts: { work: true, private: true } } },
      },
    ]);
    expect(text).toContain('UID:u-1');
    expect(text).toContain('NICKNAME:Jaś');
    expect(text).toContain('ORG:;Dział');
    expect(text).toContain('ORG:Firma\r\n');
    expect(text).toContain('TEL;TYPE=WORK,HOME:123');
    expect(text).not.toContain('URL:');
  });
});

describe('writing and reading CSV with sparse cards', () => {
  it('writes an empty row for a card without data and keeps several notes in one cell', () => {
    const csv = contactsToCsv([
      { addressBookIds: {} },
      {
        addressBookIds: {},
        phones: { p: { number: '1' }, q: { number: '2' } },
        organizations: { o: { name: 'Firma' } },
        titles: { t: { name: 'Dyrektor' } },
        notes: { a: { note: 'x' }, b: { note: 'y, z' } },
      },
    ]);
    expect(csv.split('\r\n')[1]).toBe(','.repeat(13));
    const cards = contactsFromCsv(csv);
    expect(cards).toHaveLength(1);
    expect(values(cards[0]?.phones).map((entry) => entry.number)).toEqual(['1', '2']);
    expect(values(cards[0]?.notes)[0]?.note).toBe('x\ny, z');
  });

  it('reads a row that is shorter than the header', () => {
    const [card] = contactsFromCsv('Name,Email\r\nJan');
    expect(card?.name?.full).toBe('Jan');
    expect(card).not.toHaveProperty('emails');
  });
});

describe('merging cards with more kinds of data', () => {
  const card = (id: string, extra: Partial<ContactCard> = {}): ContactCard => ({
    id,
    addressBookIds: { b1: true },
    ...extra,
  });
  const gdansk = {
    '@type': 'Address' as const,
    components: [{ kind: 'locality' as const, value: 'Gdańsk' }],
  };
  const sopot = { '@type': 'Address' as const, components: [{ kind: 'locality' as const, value: 'Sopot' }] };

  it('adds what the other card knows and drops what it repeats', () => {
    const merged = mergeCards(
      card('1', {
        addresses: { a: gdansk },
        organizations: { o: { name: 'Firma' }, z: {} },
        titles: { t: { name: 'Dyrektor' } },
        nicknames: { n: { name: 'Ania' } },
        onlineServices: { u: { uri: 'https://a.example' } },
      }),
      [
        card('2', {
          addresses: { a: gdansk, b: sopot },
          organizations: { o: { name: 'FIRMA' }, p: { name: 'Inna' }, q: {} },
          titles: { t: { name: 'dyrektor' }, u: { name: 'Prezes' } },
          nicknames: { n: { name: 'ANIA' }, m: { name: 'Anka' } },
          onlineServices: { u: { uri: 'https://a.example' }, v: { user: 'jan' }, w: { service: 'x' } },
          anniversaries: { b: { kind: 'birth', date: { month: 5, day: 6 } } },
        }),
      ],
    );
    expect(values(merged.addresses)).toEqual([gdansk, sopot]);
    expect(values(merged.organizations).map((entry) => entry.name)).toEqual(['Firma', undefined, 'Inna']);
    expect(values(merged.titles).map((entry) => entry.name)).toEqual(['Dyrektor', 'Prezes']);
    expect(values(merged.nicknames).map((entry) => entry.name)).toEqual(['Ania', 'Anka']);
    expect(values(merged.onlineServices)).toHaveLength(3);
    expect(merged.anniversaries).toEqual({ b: { kind: 'birth', date: { month: 5, day: 6 } } });
  });

  it('tells apart addresses that are only given as a full text', () => {
    const merged = mergeCards(
      card('1', { addresses: { a: { '@type': 'Address', full: 'Długa 1, Gdańsk' } } }),
      [
        card('2', {
          addresses: {
            a: { '@type': 'Address', full: 'Długa 1, Gdańsk' },
            b: { '@type': 'Address', full: 'Krótka 2, Sopot' },
          },
        }),
      ],
    );
    expect(values(merged.addresses).map((entry) => entry.full)).toEqual([
      'Długa 1, Gdańsk',
      'Krótka 2, Sopot',
    ]);
  });

  it('keeps the birthday of the first card', () => {
    const merged = mergeCards(
      card('1', { anniversaries: { x: { kind: 'birth', date: { month: 1, day: 2 } } } }),
      [card('2', { anniversaries: { y: { kind: 'birth', date: { month: 5, day: 6 } } } })],
    );
    expect(Object.keys(merged.anniversaries ?? {})).toEqual(['x']);
  });

  it('leaves the name empty when no card has one and takes the other name when the first has no full name', () => {
    expect(mergeCards(card('1'), [card('2')]).name).toBeNull();
    const merged = mergeCards(card('1', { name: { components: [{ kind: 'given', value: 'Anna' }] } }), [
      card('2', { name: { full: 'Anna Nowak' } }),
    ]);
    expect(merged.name).toEqual({ full: 'Anna Nowak' });
  });

  it('gives a card added to a map a key that is not taken yet', () => {
    const merged = mergeCards(card('1', { emails: { e2: { address: 'a@x.pl' } } }), [
      card('2', { emails: { z: { address: 'b@x.pl' } } }),
    ]);
    expect(Object.keys(merged.emails ?? {})).toEqual(['e2', 'e2x']);
  });
});

describe('initials', () => {
  it('are empty for a card with nothing to show', () => {
    expect(initialsOf({ name: null })).toBe('');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
