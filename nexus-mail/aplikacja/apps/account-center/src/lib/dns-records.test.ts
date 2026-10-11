import { describe, expect, it } from 'vitest';
import { groupByPurpose, PURPOSE_ORDER, PURPOSE_KEYS, recordValue, type ZoneRecord } from './dns-records';
import { messages } from '../i18n/messages';

describe('recordValue', () => {
  it.each([
    [{ type: 'A', name: 'a', ttl: 1, address: '192.0.2.1' }, '192.0.2.1'],
    [{ type: 'CNAME', name: 'a', ttl: 1, target: 'x.example.' }, 'x.example.'],
    [{ type: 'MX', name: 'a', ttl: 1, priority: 10, exchange: 'mail.example.' }, '10 mail.example.'],
    [{ type: 'TXT', name: 'a', ttl: 1, text: 'v=spf1 -all' }, 'v=spf1 -all'],
    [
      { type: 'SRV', name: 'a', ttl: 1, priority: 0, weight: 1, port: 993, target: 'mail.example.' },
      '0 1 993 mail.example.',
    ],
    [
      { type: 'CAA', name: 'a', ttl: 1, flags: 0, tag: 'issue', value: 'letsencrypt.org' },
      '0 issue "letsencrypt.org"',
    ],
    [
      { type: 'TLSA', name: 'a', ttl: 1, usage: 3, selector: 1, matchingType: 1, certificateHex: 'ab12' },
      '3 1 1 ab12',
    ],
    [{ type: 'NAPTR', name: 'a', ttl: 1 }, ''],
  ])('writes %o as the value registrars ask for', (record, expected) => {
    expect(recordValue(record)).toBe(expected);
  });
});

describe('groupByPurpose', () => {
  const record = (purpose: string): ZoneRecord => ({
    purpose,
    required: true,
    record: { type: 'TXT', name: purpose, ttl: 1, text: purpose },
  });

  it('puts what blocks mail first and keeps unknown purposes last', () => {
    const groups = groupByPurpose([
      record('dmarc'),
      record('novel'),
      record('mail-routing'),
      record('dmarc'),
      record('spf'),
    ]);
    expect(groups.map((group) => group.purpose)).toEqual(['mail-routing', 'spf', 'dmarc', 'novel']);
    expect(groups[2]?.records).toHaveLength(2);
  });

  it('has a heading in both languages for every known purpose', () => {
    for (const purpose of PURPOSE_ORDER) {
      const key = PURPOSE_KEYS[purpose];
      expect(messages('pl')[key]).toBeTruthy();
      expect(messages('en')[key]).toBeTruthy();
    }
  });
});
