// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/avatar.stories.tsx
// Responsibility:   Implements avatar.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from './avatar.js';

const meta = {
  title: 'Web/Avatar',
  component: Avatar,
  args: { name: 'Anna Kowalska', email: 'anna.kowalska@example.com', size: 32 },
  argTypes: { size: { control: { type: 'range', min: 16, max: 96, step: 4 } } },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleName: Story = { args: { name: 'Marek', email: 'marek@example.com' } };

export const AddressOnly: Story = { args: { name: null, email: 'noreply@example.com' } };

export const Large: Story = { args: { size: 72 } };

const PEOPLE = [
  ['Anna Kowalska', 'anna@example.com'],
  ['Jan Nowak', 'jan@example.com'],
  ['Zofia Wiśniewska', 'zofia@example.com'],
  ['Piotr Wójcik', 'piotr@example.com'],
  ['Ewa Kamińska', 'ewa@example.com'],
  ['Tomasz Lewandowski', 'tomasz@example.com'],
  ['Łukasz Zieliński', 'lukasz@example.com'],
  ['Maria Szymańska', 'maria@example.com'],
] as const;

export const Palette: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {PEOPLE.map(([name, email]) => (
        <Avatar key={email} name={name} email={email} size={args.size ?? 32} />
      ))}
    </div>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
