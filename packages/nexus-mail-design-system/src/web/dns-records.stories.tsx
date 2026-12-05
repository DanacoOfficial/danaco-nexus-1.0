// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records.stories.tsx
// Responsibility:   Implements dns-records.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { DnsRecords, type ZoneRecord } from './dns-records.js';

const labels = {
  required: 'wymagany',
  recommended: 'zalecany',
  name: 'Nazwa',
  value: 'Wartość',
  copy: 'Kopiuj',
  copied: 'Skopiowano',
  purposes: {
    ownership: 'Potwierdzenie własności',
    'mail-routing': 'Odbieranie poczty (MX)',
    spf: 'Nadawcy poczty (SPF)',
    dmarc: 'Zasady uwierzytelniania (DMARC)',
  },
};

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
  {
    purpose: 'spf',
    required: true,
    record: { type: 'TXT', name: 'firma.pl.', ttl: 3600, text: 'v=spf1 include:_spf.danaco-nexus.pl -all' },
  },
  {
    purpose: 'dmarc',
    required: false,
    record: {
      type: 'TXT',
      name: '_dmarc.firma.pl.',
      ttl: 3600,
      text: 'v=DMARC1; p=none; rua=mailto:dmarc@firma.pl',
    },
  },
];

const meta = {
  title: 'Web/DnsRecords',
  component: DnsRecords,
  args: { labels, records },
} satisfies Meta<typeof DnsRecords>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(view.getByText('Odbieranie poczty (MX)')).toBeInTheDocument();
    await expect(view.getAllByText('wymagany').length).toBeGreaterThan(0);
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <DnsRecords {...args} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
