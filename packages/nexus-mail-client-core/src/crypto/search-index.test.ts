// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/search-index.test.ts
// Responsibility:   Implements search-index.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { MemoryStore } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { freeTextOf, ProtectedIndex, withoutFreeText } from './search.js';

describe('index of opened encrypted messages', () => {
  it('finds messages that hold every word, ignoring case and spacing', async () => {
    const index = new ProtectedIndex(new MemoryStore());
    await index.note('m1', 'Umowa   o   PRACĘ na czas nieokreślony');
    await index.note('m2', 'Zaproszenie na spotkanie');
    expect(await index.match('umowa  czas')).toEqual(['m1']);
    expect(await index.match('na')).toEqual(['m1', 'm2']);
    expect(await index.match('brak')).toEqual([]);
  });

  it('finds nothing for a query without words, and keeps nothing for a text without letters', async () => {
    const store = new MemoryStore();
    const index = new ProtectedIndex(store);
    await index.note('m1', '   ');
    expect(await store.all('ProtectedText')).toEqual([]);
    await index.note('m2', 'tekst');
    expect(await index.match('   ')).toEqual([]);
  });

  it('keeps no more than the limit of text per message', async () => {
    const store = new MemoryStore();
    await new ProtectedIndex(store).note('m1', 'a'.repeat(30_000));
    expect(((await store.all('ProtectedText'))[0] as unknown as { text: string }).text).toHaveLength(20_000);
  });

  it('forgets the given messages and everything on request', async () => {
    const store = new MemoryStore();
    const index = new ProtectedIndex(store);
    await index.note('m1', 'jeden');
    await index.note('m2', 'dwa');
    await index.remove([]);
    await index.remove(['m1']);
    expect(await index.match('jeden')).toEqual([]);
    expect(await index.match('dwa')).toEqual(['m2']);
    await index.clear();
    expect(await index.match('dwa')).toEqual([]);
  });

  it('ignores an entry without text', async () => {
    const store = new MemoryStore();
    await store.put('ProtectedText', [{ id: 'm1' }] as never);
    expect(await new ProtectedIndex(store).match('a')).toEqual([]);
  });
});

describe('free text of a filter', () => {
  it('reads the text and the body of a condition', () => {
    expect(freeTextOf(null)).toBeNull();
    expect(freeTextOf(undefined)).toBeNull();
    expect(freeTextOf({ text: 'umowa', body: 'pracę' })).toBe('umowa pracę');
    expect(freeTextOf({ from: 'ola@example.pl' })).toBeNull();
  });

  it('collects the text of the conditions joined by AND or OR, and ignores what is negated', () => {
    expect(freeTextOf({ operator: 'AND', conditions: [{ text: 'a' }, { from: 'x' }, { operator: 'OR', conditions: [{ body: 'b' }] }] })).toBe('a b');
    expect(freeTextOf({ operator: 'AND', conditions: [{ from: 'x' }] })).toBeNull();
    expect(freeTextOf({ operator: 'NOT', conditions: [{ text: 'a' }] })).toBeNull();
  });

  it('takes the free text out of a filter and keeps the rest', () => {
    expect(withoutFreeText({ text: 'a' })).toBeNull();
    expect(withoutFreeText({ text: 'a', inMailbox: 'inbox' })).toEqual({ inMailbox: 'inbox' });
    expect(withoutFreeText({ operator: 'AND', conditions: [{ text: 'a' }, { inMailbox: 'inbox' }] })).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'inbox' }],
    });
    expect(withoutFreeText({ operator: 'OR', conditions: [{ text: 'a' }, { body: 'b' }] })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
