import { describe, expect, it } from 'vitest';
import { format, messages } from '../i18n/messages';
import { problemMessage, reasonText } from './problems';

const t = messages('pl');
const problem = (type: string, extra: Record<string, unknown> = {}, status = 409) =>
  Response.json(
    { type: `https://docs.danaco-nexus.pl/problems/${type}`, title: 'English text', ...extra },
    { status },
  );

describe('reasonText', () => {
  it('has a sentence for every reason of the control plane', () => {
    const codes = [
      'too-short',
      'too-long',
      'invalid-characters',
      'invalid-dots',
      'reserved',
      'confusable',
      'numeric-only',
      'taken',
    ];
    const texts = codes.map((code) => reasonText(t, code));
    expect(new Set(texts).size).toBe(codes.length);
    for (const text of texts) expect(text).not.toBe(t.problemAddressUnavailable);
  });

  it('falls back to a general refusal for an unknown or missing reason', () => {
    expect(reasonText(t, 'new-reason')).toBe(t.problemAddressUnavailable);
    expect(reasonText(t, null)).toBe(t.problemAddressUnavailable);
  });

  it('does not tell a taken address from one in its grace period', () => {
    expect(reasonText(t, 'taken')).toBe(t.reasonTaken);
  });
});

describe('problemMessage', () => {
  it('turns an unavailable address into the sentence of its reason', async () => {
    expect(await problemMessage(problem('address-unavailable', { reasonCode: 'reserved' }), t)).toBe(
      t.reasonReserved,
    );
  });

  it('puts the limit of the problem into the sentence', async () => {
    expect(await problemMessage(problem('mailbox-limit', { limit: 5 }), t)).toBe(
      format(t, 'problemMailboxLimit', { limit: 5 }),
    );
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

  it('shows the offending address of an invalid group member', async () => {
    expect(await problemMessage(problem('invalid-recipient', { title: 'zly@' }, 400), t)).toContain('zly@');
  });

  it.each([
    ['rate-limited', 'problemRateLimited'],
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
    expect(await problemMessage(new Response('<html>', { status: 502 }), t)).toBe(t.genericError);
  });

  it('answers in English for the English interface', async () => {
    const en = messages('en');
    expect(await problemMessage(problem('rate-limited'), en)).toBe(en.problemRateLimited);
  });
});
