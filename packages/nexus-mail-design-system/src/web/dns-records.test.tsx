// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records.test.tsx
// Responsibility:   Implements dns-records.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DnsRecords, groupByPurpose, recordValue, type ZoneRecord } from './dns-records.js';

const labels = {
  required: 'wymagany',
  recommended: 'zalecany',
  name: 'Nazwa',
  value: 'Wartość',
  copy: 'Kopiuj',
  copied: 'Skopiowano',
  purposes: { spf: 'Nadawcy poczty (SPF)' },
};

const record = (purpose: string, required = true): ZoneRecord => ({
  purpose,
  required,
  record: { type: 'TXT', name: `${purpose}.firma.pl.`, ttl: 1, text: `tekst-${purpose}` },
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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
  ])('writes %o as the value registrars ask for', (entry, expected) => {
    expect(recordValue(entry)).toBe(expected);
  });
});

describe('groupByPurpose', () => {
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
});

describe('DnsRecords', () => {
  it('shows every record with its name and value and marks required ones', () => {
    render(<DnsRecords labels={labels} records={[record('spf'), record('bimi', false)]} />);
    expect(screen.getByText('Nadawcy poczty (SPF)')).toBeTruthy();
    expect(screen.getByText('bimi')).toBeTruthy();
    expect(screen.getByText('tekst-spf')).toBeTruthy();
    expect(screen.getByText('wymagany')).toBeTruthy();
    expect(screen.getByText('zalecany')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Kopiuj/ })).toHaveLength(4);
  });

  it('copies the value and confirms it for a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<DnsRecords labels={labels} records={[record('spf')]} />);
    fireEvent.click(screen.getAllByRole('button')[1] as HTMLElement);
    expect(await screen.findByText('Skopiowano')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('tekst-spf');
    await waitFor(
      () => {
        expect(screen.queryByText('Skopiowano')).toBeNull();
      },
      { timeout: 3000 },
    );
    vi.useRealTimers();
  });

  it('stays quiet when the clipboard is refused', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    render(<DnsRecords labels={labels} records={[record('spf')]} />);
    fireEvent.click(screen.getAllByRole('button')[1] as HTMLElement);
    await waitFor(() => {
      expect(screen.getAllByText('Kopiuj')).toHaveLength(2);
    });
    expect(screen.queryByText('Skopiowano')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
