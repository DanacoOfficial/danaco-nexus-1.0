// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/contacts.ts
// Responsibility:   Implements contacts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ContactCard, ContactInput, NameComponentKind } from '@nexus-mail/jmap-client';
import { omit } from './calendar/omit.js';

type Card = ContactInput;

const NAME_ORDER: readonly NameComponentKind[] = ['surname', 'given', 'given2', 'title', 'generation'];

function unescapeValue(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_, character: string) =>
    character.toLowerCase() === 'n' ? '\n' : character,
  );
}

function escapeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function splitUnescaped(value: string, separator: ';' | ','): string[] {
  const parts: string[] = [];
  let current = '';
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index] ?? '';
    if (character === '\\') {
      current += character + (value[index + 1] ?? '');
      index += 1;
    } else if (character === separator) {
      parts.push(current);
      current = '';
    } else current += character;
  }
  parts.push(current);
  return parts.map(unescapeValue);
}

interface VLine {
  name: string;
  params: Record<string, string[]>;
  value: string;
}

function parseVLine(line: string): VLine | null {
  let quoted = false;
  let colon = -1;
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === '"') quoted = !quoted;
    else if (line[index] === ':' && !quoted) {
      colon = index;
      break;
    }
  }
  if (colon < 1) return null;
  const [rawName = '', ...rawParams] = line.slice(0, colon).split(';');
  const params: Record<string, string[]> = {};
  for (const parameter of rawParams) {
    const equals = parameter.indexOf('=');
    const key = (equals > 0 ? parameter.slice(0, equals) : 'TYPE').toUpperCase();
    const values = (equals > 0 ? parameter.slice(equals + 1) : parameter).replace(/"/g, '').split(',');
    params[key] = [...(params[key] ?? []), ...values.map((value) => value.toUpperCase())];
  }
  const name = (rawName.split('.').pop() ?? rawName).toUpperCase();
  return { name, params, value: line.slice(colon + 1) };
}

function contextsOf(params: Record<string, string[]>): Record<string, true> | undefined {
  const contexts: Record<string, true> = {};
  for (const type of params['TYPE'] ?? []) {
    if (type === 'WORK') contexts['work'] = true;
    if (type === 'HOME') contexts['private'] = true;
  }
  return Object.keys(contexts).length > 0 ? contexts : undefined;
}

function decodePhoto(line: VLine): { uri: string; mediaType?: string } | null {
  const value = line.value.trim();
  if (/^data:/i.test(value)) return { uri: value };
  if (/^https?:/i.test(value)) return { uri: value };
  const encoding = (line.params['ENCODING'] ?? []).join();
  if (encoding.includes('B') || encoding.includes('BASE64')) {
    const type = (line.params['TYPE'] ?? [])[0]?.toLowerCase() ?? 'jpeg';
    const mediaType = type.includes('/') ? type : `image/${type}`;
    return { uri: `data:${mediaType};base64,${value}`, mediaType };
  }
  return null;
}

function birthday(value: string): { year?: number; month?: number; day?: number } | null {
  const match = /^(?:(\d{4})|--)-?(\d{2})-?(\d{2})/.exec(value.trim());
  if (!match) return null;
  return { ...(match[1] ? { year: Number(match[1]) } : {}), month: Number(match[2]), day: Number(match[3]) };
}

/** Cards of a vCard file (versions 3.0 and 4.0), one per `BEGIN:VCARD`. Cards without any usable data are left out. */
export function parseVCards(text: string): Card[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const cards: Card[] = [];
  let current: VLine[] | null = null;
  for (const raw of lines) {
    const upper = raw.trim().toUpperCase();
    if (upper === 'BEGIN:VCARD') current = [];
    else if (upper === 'END:VCARD' && current) {
      const card = cardFromLines(current);
      if (card) cards.push(card);
      current = null;
    } else if (current) {
      const line = parseVLine(raw);
      if (line) current.push(line);
    }
  }
  return cards;
}

function cardFromLines(lines: VLine[]): Card | null {
  const card: Card = { addressBookIds: {} };
  const emails: NonNullable<Card['emails']> = {};
  const phones: NonNullable<Card['phones']> = {};
  const addresses: NonNullable<Card['addresses']> = {};
  const organizations: NonNullable<Card['organizations']> = {};
  const titles: NonNullable<Card['titles']> = {};
  const online: NonNullable<Card['onlineServices']> = {};
  const notes: NonNullable<Card['notes']> = {};
  const nicknames: NonNullable<Card['nicknames']> = {};
  const members: Record<string, true> = {};
  let counter = 0;
  const next = (prefix: string) => `${prefix}${String((counter += 1))}`;
  for (const line of lines) {
    switch (line.name) {
      case 'UID':
        card.uid = line.value.replace(/^urn:uuid:/i, '');
        break;
      case 'FN':
        card.name = { ...card.name, full: unescapeValue(line.value) };
        break;
      case 'N': {
        const [surname, given, given2, title, generation] = splitUnescaped(line.value, ';');
        const components = (
          [
            ['surname', surname],
            ['given', given],
            ['given2', given2],
            ['title', title],
            ['generation', generation],
          ] as const
        ).flatMap(([kind, value]) => (value ? [{ kind, value }] : []));
        if (components.length > 0) card.name = { ...card.name, components: [...components] };
        break;
      }
      case 'NICKNAME':
        for (const name of splitUnescaped(line.value, ',').filter(Boolean)) nicknames[next('n')] = { name };
        break;
      case 'EMAIL': {
        const contexts = contextsOf(line.params);
        emails[next('e')] = {
          address: unescapeValue(line.value).replace(/^mailto:/i, ''),
          ...(contexts ? { contexts } : {}),
        };
        break;
      }
      case 'TEL': {
        const contexts = contextsOf(line.params);
        phones[next('p')] = {
          number: unescapeValue(line.value).replace(/^tel:/i, ''),
          ...(contexts ? { contexts } : {}),
        };
        break;
      }
      case 'ADR': {
        const [, , street, locality, region, postcode, country] = splitUnescaped(line.value, ';');
        const components = (
          [
            ['name', street],
            ['locality', locality],
            ['region', region],
            ['postcode', postcode],
            ['country', country],
          ] as const
        ).flatMap(([kind, value]) => (value ? [{ kind, value }] : []));
        const contexts = contextsOf(line.params);
        if (components.length > 0)
          addresses[next('a')] = {
            '@type': 'Address',
            components: [...components],
            ...(contexts ? { contexts } : {}),
          };
        break;
      }
      case 'ORG': {
        const [name, ...units] = splitUnescaped(line.value, ';').filter(Boolean);
        if (name)
          organizations[next('o')] = {
            name,
            ...(units.length ? { units: units.map((unit) => ({ name: unit })) } : {}),
          };
        break;
      }
      case 'TITLE':
      case 'ROLE':
        titles[next('t')] = {
          name: unescapeValue(line.value),
          kind: line.name === 'ROLE' ? 'role' : 'title',
        };
        break;
      case 'BDAY': {
        const date = birthday(line.value);
        if (date) card.anniversaries = { b1: { kind: 'birth', date } };
        break;
      }
      case 'NOTE':
        notes[next('m')] = { note: unescapeValue(line.value) };
        break;
      case 'URL':
        online[next('u')] = { uri: line.value.trim() };
        break;
      case 'PHOTO': {
        const photo = decodePhoto(line);
        if (photo) card.media = { photo1: { kind: 'photo', ...photo } };
        break;
      }
      case 'KIND':
        if (line.value.trim().toLowerCase() === 'group') card.kind = 'group';
        break;
      case 'X-ADDRESSBOOKSERVER-KIND':
        if (line.value.trim().toLowerCase() === 'group') card.kind = 'group';
        break;
      case 'MEMBER':
      case 'X-ADDRESSBOOKSERVER-MEMBER':
        members[line.value.replace(/^urn:uuid:/i, '').trim()] = true;
        break;
      default:
        break;
    }
  }
  if (Object.keys(emails).length) card.emails = emails;
  if (Object.keys(phones).length) card.phones = phones;
  if (Object.keys(addresses).length) card.addresses = addresses;
  if (Object.keys(organizations).length) card.organizations = organizations;
  if (Object.keys(titles).length) card.titles = titles;
  if (Object.keys(online).length) card.onlineServices = online;
  if (Object.keys(notes).length) card.notes = notes;
  if (Object.keys(nicknames).length) card.nicknames = nicknames;
  if (Object.keys(members).length) card.members = members;
  if (!card.name?.full && card.name?.components) {
    const sorted = [...card.name.components].sort(
      (a, b) => NAME_ORDER.indexOf(a.kind) - NAME_ORDER.indexOf(b.kind),
    );
    const given = sorted.filter((part) => part.kind !== 'surname').map((part) => part.value);
    const family = sorted.filter((part) => part.kind === 'surname').map((part) => part.value);
    card.name = { ...card.name, full: [...given, ...family].join(' ') };
  }
  const meaningful = card.name?.full || card.emails || card.phones || card.organizations || card.members;
  return meaningful ? card : null;
}

function fold(line: string): string {
  const encoder = new TextEncoder();
  const pieces: string[] = [];
  let current = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(current);
      current = '';
      bytes = 0;
    }
    current += character;
    bytes += size;
  }
  pieces.push(current);
  return pieces.join('\r\n ');
}

function typeParam(contexts: Record<string, true> | undefined): string {
  const types = [contexts?.['work'] ? 'WORK' : '', contexts?.['private'] ? 'HOME' : ''].filter(Boolean);
  return types.length ? `;TYPE=${types.join(',')}` : '';
}

/** vCard 3.0 documents of the cards, understood by phones, Outlook, Thunderbird and Google Contacts. */
export function serializeVCards(cards: readonly (Card & { id?: string })[]): string {
  const out: string[] = [];
  for (const card of cards) {
    out.push('BEGIN:VCARD', 'VERSION:3.0');
    const full = card.name?.full ?? Object.values(card.emails ?? {})[0]?.address ?? '';
    out.push(`FN:${escapeValue(full)}`);
    const part = (kind: NameComponentKind) =>
      card.name?.components?.find((entry) => entry.kind === kind)?.value ?? '';
    out.push(
      `N:${[part('surname'), part('given'), part('given2'), part('title'), part('generation')].map(escapeValue).join(';')}`,
    );
    if (card.uid) out.push(`UID:${card.uid}`);
    if (card.kind === 'group') out.push('X-ADDRESSBOOKSERVER-KIND:group');
    for (const key of Object.keys(card.members ?? {})) out.push(`X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:${key}`);
    const nicknames = Object.values(card.nicknames ?? {}).map((entry) => escapeValue(entry.name));
    if (nicknames.length) out.push(`NICKNAME:${nicknames.join(',')}`);
    for (const entry of Object.values(card.emails ?? {}))
      out.push(`EMAIL${typeParam(entry.contexts)}:${entry.address}`);
    for (const entry of Object.values(card.phones ?? {}))
      out.push(`TEL${typeParam(entry.contexts)}:${entry.number}`);
    for (const entry of Object.values(card.addresses ?? {})) {
      const piece = (kind: string) =>
        entry.components?.find((component) => component.kind === kind)?.value ?? '';
      out.push(
        `ADR${typeParam(entry.contexts)}:;;${['name', 'locality', 'region', 'postcode', 'country'].map((kind) => escapeValue(piece(kind))).join(';')}`,
      );
    }
    for (const entry of Object.values(card.organizations ?? {}))
      out.push(
        `ORG:${[entry.name ?? '', ...(entry.units ?? []).map((unit) => unit.name)].map(escapeValue).join(';')}`,
      );
    for (const entry of Object.values(card.titles ?? {}))
      out.push(`${entry.kind === 'role' ? 'ROLE' : 'TITLE'}:${escapeValue(entry.name)}`);
    const birth = Object.values(card.anniversaries ?? {}).find((entry) => entry.kind === 'birth')?.date;
    if (birth?.month && birth.day) {
      const year = birth.year ? String(birth.year).padStart(4, '0') : '-';
      out.push(`BDAY:${year}-${String(birth.month).padStart(2, '0')}-${String(birth.day).padStart(2, '0')}`);
    }
    for (const entry of Object.values(card.notes ?? {})) out.push(`NOTE:${escapeValue(entry.note)}`);
    for (const entry of Object.values(card.onlineServices ?? {})) if (entry.uri) out.push(`URL:${entry.uri}`);
    const photo = Object.values(card.media ?? {}).find((entry) => entry.kind === 'photo');
    const embedded = photo ? /^data:image\/([a-z+]+);base64,(.*)$/i.exec(photo.uri) : null;
    if (embedded)
      out.push(`PHOTO;ENCODING=b;TYPE=${(embedded[1] ?? 'jpeg').toUpperCase()}:${embedded[2] ?? ''}`);
    else if (photo) out.push(`PHOTO;VALUE=uri:${photo.uri}`);
    out.push('END:VCARD');
  }
  return `${out.map(fold).join('\r\n')}\r\n`;
}

/** Rows of a CSV file (RFC 4180) with a comma or a semicolon as the separator, whichever the first line uses. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, '');
  const firstLine = body.split(/\r?\n/, 1)[0] ?? '';
  const separator = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < body.length; index += 1) {
    const character = body[index] ?? '';
    if (quoted) {
      if (character === '"' && body[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"') quoted = true;
    else if (character === separator) {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && body[index + 1] === '\n') index += 1;
      row.push(cell);
      cell = '';
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
    } else cell += character;
  }
  row.push(cell);
  if (row.some((value) => value !== '')) rows.push(row);
  return rows;
}

function csvCell(value: string): string {
  return /[",\r\n;]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export const CSV_HEADER = [
  'Full name',
  'Given name',
  'Family name',
  'Email',
  'Email 2',
  'Phone',
  'Phone 2',
  'Organization',
  'Title',
  'Street',
  'City',
  'Postal code',
  'Country',
  'Notes',
] as const;

export function contactsToCsv(cards: readonly Card[]): string {
  const rows = cards.map((card) => {
    const component = (kind: NameComponentKind) =>
      card.name?.components?.find((entry) => entry.kind === kind)?.value ?? '';
    const emails = Object.values(card.emails ?? {}).map((entry) => entry.address);
    const phones = Object.values(card.phones ?? {}).map((entry) => entry.number);
    const address = Object.values(card.addresses ?? {})[0];
    const piece = (kind: string) => address?.components?.find((entry) => entry.kind === kind)?.value ?? '';
    return [
      card.name?.full ?? '',
      component('given'),
      component('surname'),
      emails[0] ?? '',
      emails[1] ?? '',
      phones[0] ?? '',
      phones[1] ?? '',
      Object.values(card.organizations ?? {})[0]?.name ?? '',
      Object.values(card.titles ?? {})[0]?.name ?? '',
      piece('name'),
      piece('locality'),
      piece('postcode'),
      piece('country'),
      Object.values(card.notes ?? {})
        .map((entry) => entry.note)
        .join('\n'),
    ];
  });
  return `${[CSV_HEADER as readonly string[], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

const COLUMN_ALIASES: Record<string, string[]> = {
  full: ['full name', 'name', 'display name', 'nazwa', 'imię i nazwisko'],
  given: ['given name', 'first name', 'imię', 'imie'],
  family: ['family name', 'last name', 'surname', 'nazwisko'],
  email: ['email', 'e-mail', 'e-mail address', 'e-mail 1 - value', 'email address', 'adres e-mail'],
  email2: ['email 2', 'e-mail 2 address', 'e-mail 2 - value'],
  phone: ['phone', 'mobile phone', 'phone 1 - value', 'primary phone', 'telefon', 'telefon komórkowy'],
  phone2: ['phone 2', 'home phone', 'business phone', 'phone 2 - value'],
  organization: ['organization', 'company', 'organization 1 - name', 'firma', 'organizacja'],
  title: ['title', 'job title', 'organization 1 - title', 'stanowisko'],
  street: ['street', 'business street', 'home street', 'address 1 - street'],
  city: ['city', 'business city', 'home city', 'address 1 - city', 'miasto'],
  postcode: [
    'postal code',
    'business postal code',
    'home postal code',
    'address 1 - postal code',
    'kod pocztowy',
  ],
  country: ['country', 'business country/region', 'country/region', 'address 1 - country', 'kraj'],
  notes: ['notes', 'note', 'notatki', 'uwagi'],
};

/** Cards of a CSV export from this app, Google Contacts or Outlook; the first row must name the columns. */
export function contactsFromCsv(text: string): Card[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const names = header.map((name) => name.trim().toLowerCase());
  const column = (key: string) => names.findIndex((name) => COLUMN_ALIASES[key]?.includes(name));
  const indexes = Object.fromEntries(Object.keys(COLUMN_ALIASES).map((key) => [key, column(key)]));
  const cards: Card[] = [];
  for (const row of rows) {
    const read = (key: string) => {
      const index = indexes[key] ?? -1;
      return index >= 0 ? (row[index] ?? '').trim() : '';
    };
    const given = read('given');
    const family = read('family');
    const full = read('full') || [given, family].filter(Boolean).join(' ');
    const emails = [read('email'), read('email2')].filter(Boolean);
    const phones = [read('phone'), read('phone2')].filter(Boolean);
    const card: Card = { addressBookIds: {} };
    if (full) {
      const components = [
        ...(given ? [{ kind: 'given' as const, value: given }] : []),
        ...(family ? [{ kind: 'surname' as const, value: family }] : []),
      ];
      card.name = { full, ...(components.length ? { components } : {}) };
    }
    if (emails.length)
      card.emails = Object.fromEntries(
        emails.map((address, index) => [`e${String(index + 1)}`, { address }]),
      );
    if (phones.length)
      card.phones = Object.fromEntries(phones.map((number, index) => [`p${String(index + 1)}`, { number }]));
    if (read('organization')) card.organizations = { o1: { name: read('organization') } };
    if (read('title')) card.titles = { t1: { name: read('title'), kind: 'title' } };
    const street = read('street');
    const city = read('city');
    const postcode = read('postcode');
    const country = read('country');
    const components = [
      ...(street ? [{ kind: 'name' as const, value: street }] : []),
      ...(city ? [{ kind: 'locality' as const, value: city }] : []),
      ...(postcode ? [{ kind: 'postcode' as const, value: postcode }] : []),
      ...(country ? [{ kind: 'country' as const, value: country }] : []),
    ];
    if (components.length) card.addresses = { a1: { '@type': 'Address', components } };
    if (read('notes')) card.notes = { m1: { note: read('notes') } };
    if (card.name || card.emails || card.phones || card.organizations) cards.push(card);
  }
  return cards;
}

const stripMarks = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');

function nameKey(card: Card): string | null {
  const full = card.name?.full;
  if (!full) return null;
  const tokens = stripMarks(full.toLowerCase())
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort();
  return tokens.length >= 2 ? tokens.join(' ') : null;
}

function phoneKeys(card: Card): string[] {
  return Object.values(card.phones ?? {})
    .map((entry) => entry.number.replace(/\D/g, '').slice(-9))
    .filter((digits) => digits.length >= 7);
}

function emailKeys(card: Card): string[] {
  return Object.values(card.emails ?? {}).map((entry) => entry.address.trim().toLowerCase());
}

export type DuplicateReason = 'email' | 'phone' | 'name';

export interface DuplicateGroup {
  ids: string[];
  reasons: DuplicateReason[];
}

/** Groups of cards that look like the same person: a shared address, a shared phone number or the same name. */
export function findDuplicates(cards: readonly ContactCard[]): DuplicateGroup[] {
  const people = cards.filter((card) => card.kind !== 'group');
  const parent = new Map(people.map((card) => [card.id, card.id]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root) ?? root;
    parent.set(id, root);
    return root;
  };
  const reasons = new Map<string, Set<DuplicateReason>>();
  const seen = new Map<string, string>();
  const link = (key: string, card: ContactCard, reason: DuplicateReason) => {
    const other = seen.get(key);
    if (other === undefined) {
      seen.set(key, card.id);
      return;
    }
    parent.set(find(card.id), find(other));
    reasons.set(card.id, (reasons.get(card.id) ?? new Set()).add(reason));
    reasons.set(other, (reasons.get(other) ?? new Set()).add(reason));
  };
  for (const card of people) {
    for (const key of emailKeys(card)) link(`e:${key}`, card, 'email');
    for (const key of phoneKeys(card)) link(`p:${key}`, card, 'phone');
    const name = nameKey(card);
    if (name) link(`n:${name}`, card, 'name');
  }
  const groups = new Map<string, string[]>();
  for (const card of people) groups.set(find(card.id), [...(groups.get(find(card.id)) ?? []), card.id]);
  return [...groups.values()]
    .filter((ids) => ids.length > 1)
    .map((ids) => ({
      ids,
      reasons: [...new Set(ids.flatMap((id) => [...(reasons.get(id) ?? [])]))],
    }));
}

function mergeMap<T>(
  into: Record<string, T> | null | undefined,
  from: Record<string, T> | null | undefined,
  key: (value: T) => string,
  prefix: string,
): Record<string, T> | undefined {
  const result: Record<string, T> = { ...into };
  const known = new Set(Object.values(result).map(key));
  for (const value of Object.values(from ?? {})) {
    if (known.has(key(value))) continue;
    known.add(key(value));
    let id = `${prefix}${String(Object.keys(result).length + 1)}`;
    while (id in result) id += 'x';
    result[id] = value;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * One card made of several: the first is kept and completed with what the others know that it does not,
 * and its fields win where both have one. The others are meant to be removed.
 */
export function mergeCards(primary: ContactCard, others: readonly ContactCard[]): ContactInput {
  let merged: Card = omit(primary, 'id');
  for (const other of others) {
    const emails = mergeMap(merged.emails, other.emails, (entry) => entry.address.toLowerCase(), 'e');
    const phones = mergeMap(merged.phones, other.phones, (entry) => entry.number.replace(/\D/g, ''), 'p');
    const addresses = mergeMap(
      merged.addresses,
      other.addresses,
      (entry) => JSON.stringify(entry.components ?? entry.full),
      'a',
    );
    const organizations = mergeMap(
      merged.organizations,
      other.organizations,
      (entry) => (entry.name ?? '').toLowerCase(),
      'o',
    );
    const titles = mergeMap(merged.titles, other.titles, (entry) => entry.name.toLowerCase(), 't');
    const notes = mergeMap(merged.notes, other.notes, (entry) => entry.note, 'm');
    const nicknames = mergeMap(merged.nicknames, other.nicknames, (entry) => entry.name.toLowerCase(), 'n');
    const online = mergeMap(
      merged.onlineServices,
      other.onlineServices,
      (entry) => entry.uri ?? entry.user ?? '',
      'u',
    );
    merged = {
      ...merged,
      name: merged.name?.full ? merged.name : (other.name ?? merged.name ?? null),
      ...(merged.media || !other.media ? {} : { media: other.media }),
      ...(merged.anniversaries || !other.anniversaries ? {} : { anniversaries: other.anniversaries }),
      addressBookIds: { ...other.addressBookIds, ...merged.addressBookIds },
      ...(emails ? { emails } : {}),
      ...(phones ? { phones } : {}),
      ...(addresses ? { addresses } : {}),
      ...(organizations ? { organizations } : {}),
      ...(titles ? { titles } : {}),
      ...(notes ? { notes } : {}),
      ...(nicknames ? { nicknames } : {}),
      ...(online ? { onlineServices: online } : {}),
    };
  }
  return merged;
}

/** Name used to sort and to show a card: its full name, else the first address, else the organization. */
export function displayName(card: Pick<ContactCard, 'name' | 'emails' | 'organizations'>): string {
  return (
    card.name?.full ??
    Object.values(card.emails ?? {})[0]?.address ??
    Object.values(card.organizations ?? {})[0]?.name ??
    ''
  );
}

/** Two-letter initials for a card without a photo. */
export function initialsOf(card: Pick<ContactCard, 'name' | 'emails' | 'organizations'>): string {
  const words = displayName(card)
    .split(/[\s@.]+/)
    .filter(Boolean);
  return (
    (words[0]?.[0] ?? '') + (words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '')
  ).toUpperCase();
}

/** The part of the alphabet a card is listed under; cards that start with something else go under `#`. */
export function letterOf(card: Pick<ContactCard, 'name' | 'emails' | 'organizations'>): string {
  const first = stripMarks(displayName(card).trim().charAt(0).toLowerCase()).toUpperCase();
  return /[A-Z]/.test(first) ? first : '#';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
