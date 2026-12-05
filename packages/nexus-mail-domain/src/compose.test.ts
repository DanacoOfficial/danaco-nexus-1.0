// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/compose.test.ts
// Responsibility:   Implements compose.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { formatAddress, forwardDraft, parseAddressList, prefixedSubject, replyDraft } from './compose.js';

describe('address lists', () => {
  it('parses names, quoted names with commas, separators and duplicates', () => {
    expect(
      parseAddressList('Anna Nowak <anna@x.pl>, "Kowalski, Jan" <jan@x.pl>; ola@x.pl, ANNA@x.pl'),
    ).toEqual({
      valid: [
        { name: 'Anna Nowak', email: 'anna@x.pl' },
        { name: 'Kowalski, Jan', email: 'jan@x.pl' },
        { name: null, email: 'ola@x.pl' },
      ],
      invalid: [],
    });
    expect(parseAddressList('niepoprawny, a@b, <x@y.pl>')).toEqual({
      valid: [{ name: null, email: 'x@y.pl' }],
      invalid: ['niepoprawny', 'a@b'],
    });
    expect(parseAddressList('  ,; ')).toEqual({ valid: [], invalid: [] });
  });

  it('formats addresses and quotes names with special characters', () => {
    expect(formatAddress({ name: null, email: 'a@x.pl' })).toBe('a@x.pl');
    expect(formatAddress({ name: 'Anna', email: 'a@x.pl' })).toBe('Anna <a@x.pl>');
    expect(formatAddress({ name: 'Kowalski, "Jan"', email: 'j@x.pl' })).toBe('"Kowalski, Jan" <j@x.pl>');
  });
});

describe('subjects', () => {
  it('collapses stacked prefixes of several languages', () => {
    expect(prefixedSubject('Re: RE: Odp: Faktura', 'Re')).toBe('Re: Faktura');
    expect(prefixedSubject('Fwd: PD: AW[2]: Plan', 'Fwd')).toBe('Fwd: Plan');
    expect(prefixedSubject(null, 'Re')).toBe('Re: ');
  });
});

describe('replies and forwards', () => {
  const original = {
    from: [{ name: 'Anna', email: 'anna@x.pl' }],
    replyTo: null,
    to: [
      { name: 'Jan', email: 'jan@x.pl' },
      { name: 'Ola', email: 'ola@x.pl' },
    ],
    cc: [
      { name: null, email: 'anna@x.pl' },
      { name: 'Piotr', email: 'piotr@x.pl' },
    ],
    subject: 'Plan',
    messageId: ['<m2@x.pl>'],
    references: ['<m1@x.pl>'],
    sentAt: '2026-09-30T08:00:00Z',
    receivedAt: '2026-09-30T08:00:05Z',
  };
  const attribution = (sender: string, date: string) => `${date} ${sender} napisał(a):`;

  it('replies to the sender and keeps the thread', () => {
    const reply = replyDraft(original, ['jan@x.pl'], false, 'linia 1\n> stary cytat', attribution);
    expect(reply).toMatchObject({
      to: [{ email: 'anna@x.pl' }],
      cc: [],
      subject: 'Re: Plan',
      inReplyTo: ['<m2@x.pl>'],
      references: ['<m1@x.pl>', '<m2@x.pl>'],
    });
    expect(reply.quotedText).toContain(
      '2026-09-30T08:00:00Z Anna <anna@x.pl> napisał(a):\n> linia 1\n>> stary cytat',
    );
  });

  it('replies to everyone except oneself and honours Reply-To', () => {
    const reply = replyDraft(
      { ...original, replyTo: [{ name: 'Lista', email: 'lista@x.pl' }] },
      ['JAN@x.pl'],
      true,
      '',
      attribution,
    );
    expect(reply.to.map((address) => address.email)).toEqual(['lista@x.pl']);
    expect(reply.cc.map((address) => address.email)).toEqual(['ola@x.pl', 'anna@x.pl', 'piotr@x.pl']);
  });

  it('replies to the original recipients of an own message', () => {
    const own = {
      ...original,
      from: [{ name: 'Jan', email: 'jan@x.pl' }],
      to: [{ name: 'Ola', email: 'ola@x.pl' }],
      cc: null,
      messageId: null,
      references: null,
      sentAt: null,
    };
    const reply = replyDraft(own, ['jan@x.pl'], false, 'x', attribution);
    expect(reply.to.map((address) => address.email)).toEqual(['ola@x.pl']);
    expect(reply.references).toEqual([]);
    expect(reply.quotedText).toContain('2026-09-30T08:00:05Z');
    const orphan = replyDraft({ ...own, from: null, to: null }, [], false, '', attribution);
    expect(orphan.to).toEqual([]);
  });

  it('forwards with a header block', () => {
    const forward = forwardDraft(
      original,
      'treść',
      (fields) => `--- ${fields.from} → ${fields.to} (${fields.date}) ${fields.subject}`,
    );
    expect(forward.subject).toBe('Fwd: Plan');
    expect(forward.text).toContain(
      '--- Anna <anna@x.pl> → Jan <jan@x.pl>, Ola <ola@x.pl> (2026-09-30T08:00:00Z) Plan\n\ntreść',
    );
    const bare = forwardDraft(
      { from: null, to: null, subject: null, sentAt: null, receivedAt: 'r' },
      '',
      (fields) => `${fields.from}|${fields.to}|${fields.date}|${fields.subject}`,
    );
    expect(bare.text).toContain('||r|');
  });
});

describe('hostile input (CodeQL js/polynomial-redos)', () => {
  it('parses long pathological lists and subjects in linear time', () => {
    const started = performance.now();
    expect(parseAddressList(`${'<'.repeat(50_000)}a@b.pl>`).valid[0]?.email).toBe('a@b.pl');
    expect(parseAddressList(`a@${'b.'.repeat(50_000)}`).invalid).toHaveLength(1);
    expect(prefixedSubject(`re${' '.repeat(50_000)}x`, 'Re')).toMatch(/^Re: re/);
    expect(parseAddressList('Jan <>').invalid).toEqual(['Jan <>']);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
