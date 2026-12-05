// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records-edges.test.tsx
// Responsibility:   Implements dns-records-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DnsRecords, recordValue, type ZoneRecord } from './dns-records.js';

const labels = {
  required: 'wymagany',
  recommended: 'zalecany',
  name: 'Nazwa',
  value: 'Wartość',
  copy: 'Kopiuj',
  copied: 'Skopiowano',
  purposes: {},
};

const zone: ZoneRecord = {
  purpose: 'spf',
  required: true,
  record: { type: 'TXT', name: 'firma.pl.', ttl: 1, text: 'v=spf1 -all' },
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('recordValue of records that miss their fields', () => {
  it.each([
    ['A', ''],
    ['AAAA', ''],
    ['CNAME', ''],
    ['MX', '0 '],
    ['TXT', ''],
    ['SRV', '0 0 0 '],
    ['CAA', '0  ""'],
    ['TLSA', '0 0 0 '],
  ])('writes a %s record without data as %j', (type, expected) => {
    expect(recordValue({ type, name: 'a', ttl: 1 })).toBe(expected);
  });
});

describe('the copy button', () => {
  async function copyTwice(unmountBeforeTheEnd: boolean) {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.resolve() } });
    const view = render(<DnsRecords labels={labels} records={[zone]} />);
    const copy = screen.getAllByRole('button')[1] as HTMLElement;
    await act(async () => {
      fireEvent.click(copy);
      await Promise.resolve();
    });
    expect(screen.getByText('Skopiowano')).toBeTruthy();
    if (unmountBeforeTheEnd) {
      view.unmount();
      return;
    }
    await act(async () => {
      vi.advanceTimersByTime(1500);
      fireEvent.click(copy);
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
  }

  it('starts the confirmation again when copied again before it ended', async () => {
    await copyTwice(false);
    expect(screen.getByText('Skopiowano')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.queryByText('Skopiowano')).toBeNull();
  });

  it('leaves no timer behind when the list goes away during the confirmation', async () => {
    await copyTwice(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
