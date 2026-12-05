// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/data-table.stories.tsx
// Responsibility:   Implements data-table.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { DataTable } from './data-table.js';

interface Entry {
  id: string;
  at: string;
  account: string;
  address: string;
}

const rows: Entry[] = [
  { id: '1', at: '2026-10-12 19:02:11', account: 'anna@nexus.mail.pl', address: '192.0.2.41' },
  {
    id: '2',
    at: '2026-10-12 18:55:40',
    account: 'ben@nexus.mail.pl',
    address: '2001:db8:85a3:0000:0000:8a2e:0370:7334',
  },
];

const meta = {
  title: 'Web/DataTable',
  component: DataTable<Entry>,
  args: {
    label: 'Nieudane logowania',
    rows,
    rowKey: (row: Entry) => row.id,
    columns: [
      { id: 'at', header: 'Kiedy', cell: (row: Entry) => row.at },
      { id: 'account', header: 'Konto', cell: (row: Entry) => row.account },
      { id: 'address', header: 'Adres sieciowy', breakAnywhere: true, cell: (row: Entry) => row.address },
      {
        id: 'actions',
        header: 'Działania',
        headerHidden: true,
        cell: () => <Button size="sm">Szczegóły</Button>,
      },
    ],
  },
} satisfies Meta<typeof DataTable<Entry>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getByRole('table', { name: 'Nieudane logowania' });
    await expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <DataTable {...args} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
