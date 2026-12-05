// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/contacts.test.ts
// Responsibility:   Implements contacts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  contactsFromCsv,
  contactsToCsv,
  displayName,
  findDuplicates,
  initialsOf,
  letterOf,
  mergeCards,
  parseCsv,
  parseVCards,
  serializeVCards,
} from './contacts.js';

const lines = (...rows: string[]) => rows.join('\r\n');

const VCF = lines(
  'BEGIN:VCARD',
  'VERSION:3.0',
  'UID:urn:uuid:11111111-1111-1111-1111-111111111111',
  'FN:Anna Nowak',
  'N:Nowak;Anna;Maria;dr;',
  'NICKNAME:Ania,Anka',
  'EMAIL;TYPE=WORK:anna@example.com',
  'EMAIL;TYPE=HOME,INTERNET:anna@home.example',
  'TEL;TYPE=CELL:+48 600 100 200',
  'ADR;TYPE=WORK:;;Długa 1;Gdańsk;;80-001;Polska',
  'ORG:Firma;Dział',
  'TITLE:Dyrektor',
  'ROLE:Zarząd',
  'BDAY:1990-05-06',
  'NOTE:Wiersz1\\nWiersz2\\, dalej',
  'URL:https://example.com',
  'PHOTO;ENCODING=b;TYPE=JPEG:QUJD',
  'END:VCARD',
  'BEGIN:VCARD',
  'VERSION:4.0',
  'KIND:group',
  'FN:Zespół',
  'MEMBER:urn:uuid:11111111-1111-1111-1111-111111111111',
  'END:VCARD',
  'BEGIN:VCARD',
  'FN:',
  'END:VCARD',
  'BEGIN:VCARD',
  'N:Kowalski;Jan;;;',
  'item1.EMAIL:jan@example.com',
  'PHOTO;VALUE=uri:https://example.com/jan.png',
  'BDAY:--10-05',
  'END:VCARD',
);

describe('vCard', () => {
  const [anna, group, jan] = parseVCards(VCF);

  it('reads cards and leaves out the empty one', () => {
    expect(parseVCards(VCF)).toHaveLength(3);
    expect(parseVCards('nic')).toEqual([]);
  });

  it('reads names, addresses, phones and places', () => {
    expect(anna).toMatchObject({
      uid: '11111111-1111-1111-1111-111111111111',
      name: {
        full: 'Anna Nowak',
        components: [
          { kind: 'surname', value: 'Nowak' },
          { kind: 'given', value: 'Anna' },
          { kind: 'given2', value: 'Maria' },
          { kind: 'title', value: 'dr' },
        ],
      },
      nicknames: { n1: { name: 'Ania' }, n2: { name: 'Anka' } },
    });
    const emails = Object.values(anna?.emails ?? {});
    expect(emails.map((entry) => entry.address)).toEqual(['anna@example.com', 'anna@home.example']);
    expect(emails[0]?.contexts).toEqual({ work: true });
    expect(emails[1]?.contexts).toEqual({ private: true });
    expect(Object.values(anna?.phones ?? {})[0]?.number).toBe('+48 600 100 200');
    expect(Object.values(anna?.addresses ?? {})[0]?.components).toEqual([
      { kind: 'name', value: 'Długa 1' },
      { kind: 'locality', value: 'Gdańsk' },
      { kind: 'postcode', value: '80-001' },
      { kind: 'country', value: 'Polska' },
    ]);
    expect(Object.values(anna?.organizations ?? {})[0]).toEqual({
      name: 'Firma',
      units: [{ name: 'Dział' }],
    });
    expect(Object.values(anna?.titles ?? {}).map((entry) => [entry.name, entry.kind])).toEqual([
      ['Dyrektor', 'title'],
      ['Zarząd', 'role'],
    ]);
    expect(Object.values(anna?.notes ?? {})[0]?.note).toBe('Wiersz1\nWiersz2, dalej');
    expect(Object.values(anna?.onlineServices ?? {})[0]?.uri).toBe('https://example.com');
    expect(anna?.anniversaries?.['b1']).toEqual({ kind: 'birth', date: { year: 1990, month: 5, day: 6 } });
  });

  it('reads photos, groups and cards without a full name', () => {
    expect(anna?.media?.['photo1']).toEqual({
      kind: 'photo',
      uri: 'data:image/jpeg;base64,QUJD',
      mediaType: 'image/jpeg',
    });
    expect(group).toMatchObject({ kind: 'group', members: { '11111111-1111-1111-1111-111111111111': true } });
    expect(jan?.name?.full).toBe('Jan Kowalski');
    expect(Object.values(jan?.emails ?? {})[0]?.address).toBe('jan@example.com');
    expect(jan?.media?.['photo1']?.uri).toBe('https://example.com/jan.png');
    expect(jan?.anniversaries?.['b1']?.date).toEqual({ month: 10, day: 5 });
  });

  it('writes vCard 3.0 that reads back the same', () => {
    const text = serializeVCards([anna ?? { addressBookIds: {} }, group ?? { addressBookIds: {} }]);
    expect(text).toContain('VERSION:3.0');
    expect(text).toContain('EMAIL;TYPE=WORK:anna@example.com');
    expect(text).toContain('NOTE:Wiersz1\\nWiersz2\\, dalej');
    expect(text).toContain('X-ADDRESSBOOKSERVER-KIND:group');
    expect(text).toContain('PHOTO;ENCODING=b;TYPE=JPEG:QUJD');
    expect(text).toContain('BDAY:1990-05-06');
    const [again, groupAgain] = parseVCards(text);
    expect(again?.name?.full).toBe('Anna Nowak');
    expect(Object.values(again?.emails ?? {}).map((entry) => entry.address)).toEqual([
      'anna@example.com',
      'anna@home.example',
    ]);
    expect(Object.values(again?.addresses ?? {})[0]?.components).toHaveLength(4);
    expect(groupAgain?.kind).toBe('group');
    expect(groupAgain?.members).toEqual({ '11111111-1111-1111-1111-111111111111': true });
  });

  it('writes a photo kept at an address, a birthday without a year and folds long lines', () => {
    const text = serializeVCards([
      {
        addressBookIds: {},
        name: { full: 'ż'.repeat(60) },
        media: { p: { kind: 'photo', uri: 'https://example.com/a.png' } },
        anniversaries: { b: { kind: 'birth', date: { month: 10, day: 5 } } },
      },
    ]);
    expect(text).toContain('PHOTO;VALUE=uri:https://example.com/a.png');
    expect(text).toContain('BDAY:--10-05');
    for (const line of text.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('CSV', () => {
  it('reads quoted cells, line breaks inside cells and either separator', () => {
    expect(parseCsv('a,b\r\n"x, y","z ""q"""\r\n"l1\nl2",\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'z "q"'],
      ['l1\nl2', ''],
    ]);
    expect(parseCsv('\uFEFFa;b\nc;d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
    expect(parseCsv('')).toEqual([]);
  });

  it('writes and reads back the app format', () => {
    const [anna] = parseVCards(VCF);
    const csv = contactsToCsv([anna ?? { addressBookIds: {} }]);
    expect(csv.split('\r\n')[0]).toBe(
      'Full name,Given name,Family name,Email,Email 2,Phone,Phone 2,Organization,Title,Street,City,Postal code,Country,Notes',
    );
    const [back] = contactsFromCsv(csv);
    expect(back?.name).toEqual({
      full: 'Anna Nowak',
      components: [
        { kind: 'given', value: 'Anna' },
        { kind: 'surname', value: 'Nowak' },
      ],
    });
    expect(Object.values(back?.emails ?? {}).map((entry) => entry.address)).toEqual([
      'anna@example.com',
      'anna@home.example',
    ]);
    expect(Object.values(back?.addresses ?? {})[0]?.components?.map((entry) => entry.value)).toEqual([
      'Długa 1',
      'Gdańsk',
      '80-001',
      'Polska',
    ]);
    expect(Object.values(back?.notes ?? {})[0]?.note).toBe('Wiersz1\nWiersz2, dalej');
  });

  it('understands the columns of Google Contacts and Outlook', () => {
    const google = contactsFromCsv(
      'Name,E-mail 1 - Value,Phone 1 - Value,Organization 1 - Name\r\nJan Kowalski,jan@example.com,600100200,Firma\r\n',
    );
    expect(google[0]).toMatchObject({
      name: { full: 'Jan Kowalski' },
      organizations: { o1: { name: 'Firma' } },
    });
    const outlook = contactsFromCsv(
      'First Name;Last Name;E-mail Address;Mobile Phone;Company\r\nAnna;Nowak;anna@example.com;600;Firma\r\n',
    );
    expect(outlook[0]?.name?.full).toBe('Anna Nowak');
    expect(Object.values(outlook[0]?.phones ?? {})[0]?.number).toBe('600');
  });

  it('skips empty rows and files without a header', () => {
    expect(contactsFromCsv('')).toEqual([]);
    expect(contactsFromCsv('Name,Email\r\n,\r\nJan,\r\n')).toHaveLength(1);
    expect(contactsFromCsv('x,y\r\n1,2\r\n')).toEqual([]);
  });
});

describe('duplicates and merging', () => {
  const card = (id: string, extra: Partial<ContactCard> = {}): ContactCard => ({
    id,
    addressBookIds: { b1: true },
    ...extra,
  });
  const cards = [
    card('1', {
      name: { full: 'Anna Nowak' },
      emails: { a: { address: 'a@x.pl' } },
      phones: { p: { number: '+48 600 100 200' } },
    }),
    card('2', { name: { full: 'Nowak, Anna' } }),
    card('3', { emails: { a: { address: 'A@x.pl' } } }),
    card('4', { name: { full: 'Zed' } }),
    card('5', { name: { full: 'Ktoś' }, phones: { p: { number: '600-100-200' } } }),
    card('6', { name: { full: 'Zespół' }, kind: 'group' }),
    card('7', { name: { full: 'Zespół' }, kind: 'group' }),
  ];

  it('groups cards that share an address, a phone number or a name', () => {
    const groups = findDuplicates(cards);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.ids.sort()).toEqual(['1', '2', '3', '5']);
    expect(groups[0]?.reasons.sort()).toEqual(['email', 'name', 'phone']);
    expect(
      findDuplicates([card('a', { name: { full: 'Jan' } }), card('b', { name: { full: 'Jan' } })]),
    ).toEqual([]);
  });

  it('completes the first card with what the others know', () => {
    const merged = mergeCards(
      card('1', {
        name: { full: 'Anna Nowak' },
        emails: { a: { address: 'a@x.pl' } },
        notes: { m: { note: 'Pierwsza' } },
      }),
      [
        card('3', {
          emails: { a: { address: 'A@x.pl' }, b: { address: 'b@x.pl' } },
          notes: { m: { note: 'Druga' } },
          phones: { p: { number: '600' } },
        }),
        card('2', {
          name: { full: 'Nowak, Anna' },
          addressBookIds: { b2: true },
          media: { ph: { kind: 'photo', uri: 'data:image/png;base64,AA==' } },
        }),
      ],
    );
    expect(merged).not.toHaveProperty('id');
    expect(merged.name?.full).toBe('Anna Nowak');
    expect(Object.values(merged.emails ?? {}).map((entry) => entry.address)).toEqual(['a@x.pl', 'b@x.pl']);
    expect(Object.values(merged.notes ?? {}).map((entry) => entry.note)).toEqual(['Pierwsza', 'Druga']);
    expect(Object.values(merged.phones ?? {})).toHaveLength(1);
    expect(merged.addressBookIds).toEqual({ b2: true, b1: true });
    expect(merged.media).toBeDefined();
  });

  it('takes the name of the other card when the first has none', () => {
    const merged = mergeCards(card('1', { emails: { a: { address: 'a@x.pl' } } }), [
      card('2', { name: { full: 'Anna' } }),
    ]);
    expect(merged.name?.full).toBe('Anna');
  });
});

describe('listing', () => {
  it('names a card, gives initials and the letter it is listed under', () => {
    expect(displayName(card({ name: { full: 'Zofia Żak' } }))).toBe('Zofia Żak');
    expect(displayName(card({ emails: { a: { address: 'jan@example.com' } } }))).toBe('jan@example.com');
    expect(displayName(card({ organizations: { o: { name: 'Firma' } } }))).toBe('Firma');
    expect(displayName(card({}))).toBe('');
    expect(initialsOf(card({ name: { full: 'zofia żak' } }))).toBe('ZŻ');
    expect(initialsOf(card({ name: { full: 'Cher' } }))).toBe('C');
    expect(letterOf(card({ name: { full: 'Łukasz' } }))).toBe('L');
    expect(letterOf(card({ name: { full: 'Ćma' } }))).toBe('C');
    expect(letterOf(card({ name: { full: '7-Eleven' } }))).toBe('#');
    expect(letterOf(card({}))).toBe('#');
  });
});

function card(extra: Partial<ContactCard>): Pick<ContactCard, 'name' | 'emails' | 'organizations'> {
  return { name: null, ...extra };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
