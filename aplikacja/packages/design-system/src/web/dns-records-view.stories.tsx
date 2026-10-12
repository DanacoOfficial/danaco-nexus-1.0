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
