// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records-view.stories.tsx
// Responsibility:   Implements dns-records-view.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import type { ZoneRecord } from './dns-records.js';
import { DnsRecordsView, PURPOSE_KEYS } from './dns-records-view.js';

const texts = {
  recordRequired: 'wymagany',
  recordRecommended: 'zalecany',
  recordName: 'Nazwa',
  recordValue: 'Wartość',
  copy: 'Kopiuj',
  copied: 'Skopiowano',
  ...Object.fromEntries(Object.values(PURPOSE_KEYS).map((key) => [key, `Nagłówek: ${key}`])),
} as Parameters<typeof DnsRecordsView>[0]['t'];

const records: ZoneRecord[] = [
  {
    purpose: 'ownership',
    required: true,
    record: { type: 'TXT', name: '_nexus-verify.firma.pl.', ttl: 3600, text: 'nexus-mail-verify=abc123' },
  },
  {
    purpose: 'mail-routing',
    required: true,
    record: { type: 'MX', name: 'firma.pl.', ttl: 3600, priority: 10, exchange: 'mail.danaco-nexus.pl.' },
  },
];

const meta = {
  title: 'Web/DnsRecordsView',
  component: DnsRecordsView,
  args: { t: texts, records },
} satisfies Meta<typeof DnsRecordsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Nagłówek: purposeOwnership')).toBeTruthy();
  },
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
