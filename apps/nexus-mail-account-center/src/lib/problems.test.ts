// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/lib/problems.test.ts
// Responsibility:   Implements problems.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { messages } from '../i18n/messages';
import { problemMessage, readProblem } from './problems';

const t = messages('pl');
const problem = (type: string, extra: Record<string, unknown> = {}, status = 409) =>
  Response.json(
    { type: `https://docs.danaco-nexus.pl/problems/${type}`, title: 'English text', ...extra },
    { status },
  );

describe('problemMessage', () => {
  it('puts the limit of the problem into the sentence', async () => {
    const aliases = await problemMessage(problem('alias-limit', { limit: 5 }), t);
    expect(aliases).toContain('5');
  });

  it('declines the noun of the member limit by the number', async () => {
    const limit = async (value: number) => await problemMessage(problem('member-limit', { limit: value }), t);
    expect(await limit(1)).toBe('Grupa może mieć najwyżej 1 członka.');
    expect(await limit(3)).toBe('Grupa może mieć najwyżej 3 członków.');
    expect(await limit(500)).toBe('Grupa może mieć najwyżej 500 członków.');
    expect(await problemMessage(problem('member-limit'), t)).toBe(t.genericError);
    const en = messages('en');
    expect(await problemMessage(problem('member-limit', { limit: 1 }), en)).toBe(
      'A group can have at most 1 member.',
    );
  });

  it('says how long to wait after too many attempts, from the header first and the body second', async () => {
    const attempts = (extra: Record<string, unknown>, headers: Record<string, string> = {}) =>
      Response.json(
        { type: 'https://docs.danaco-nexus.pl/problems/too-many-attempts', title: 'x', status: 429, ...extra },
        { status: 429, headers },
      );
    const seconds = (value: number) =>
      new Intl.NumberFormat('pl', { style: 'unit', unit: 'second', unitDisplay: 'short' }).format(value);
    const minutes = (value: number) =>
      new Intl.NumberFormat('pl', { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(value);
    expect(await problemMessage(attempts({ retryAfterSeconds: 99 }, { 'retry-after': '30' }), t)).toBe(
      `Zbyt wiele prób. Spróbuj ponownie za ${seconds(30)}.`,
    );
    expect(await problemMessage(attempts({ retryAfterSeconds: 600 }), t)).toBe(
      `Zbyt wiele prób. Spróbuj ponownie za ${minutes(10)}.`,
    );
    expect(await problemMessage(attempts({}), t)).toBe(`Zbyt wiele prób. Spróbuj ponownie za ${minutes(1)}.`);
    expect(await problemMessage(attempts({}, { 'retry-after': 'abc' }), t)).toBe(
      `Zbyt wiele prób. Spróbuj ponownie za ${minutes(1)}.`,
    );
    const read = await readProblem(attempts({}, { 'retry-after': '12' }), t);
    expect(read.retryAfterSeconds).toBe(12);
    expect((await readProblem(problem('domain-exists'), t)).retryAfterSeconds).toBeNull();
  });

  it('shows the offending address of an invalid group member', async () => {
    expect(await problemMessage(problem('invalid-recipient', { title: 'zly@' }, 400), t)).toContain('zly@');
  });

  it.each([
    ['sign-in-required', 'problemSignIn'],
    ['domain-in-use', 'problemDomainInUse'],
    ['domain-not-verified', 'problemDomainNotVerified'],
    ['legal-hold', 'problemLegalHold'],
    ['mail-server-unavailable', 'problemMailServer'],
  ] as const)('maps %s to a sentence in the person’s words', async (type, key) => {
    expect(await problemMessage(problem(type), t)).toBe(t[key]);
  });

  it('never shows server text or status codes for an unknown problem or a broken answer', async () => {
    expect(await problemMessage(problem('something-new'), t)).toBe(t.genericError);
    // Creating a mailbox no longer happens here, so its refusals have no sentence of their own.
    expect(await problemMessage(problem('captcha-required', {}, 400), t)).toBe(t.genericError);
    expect(await problemMessage(new Response('<html>', { status: 502 }), t)).toBe(t.genericError);
  });

  it('answers in English for the English interface', async () => {
    const en = messages('en');
    expect(await problemMessage(problem('sign-in-required'), en)).toBe(en.problemSignIn);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
