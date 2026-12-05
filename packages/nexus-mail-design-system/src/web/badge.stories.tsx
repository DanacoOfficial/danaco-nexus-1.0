// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/badge.stories.tsx
// Responsibility:   Implements badge.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Badge, CountBadge } from './badge.js';

const meta = {
  title: 'Web/Badge',
  component: Badge,
  args: { children: 'Nowe', tone: 'accent' },
  argTypes: {
    tone: { control: 'inline-radio', options: ['neutral', 'accent', 'success', 'warning', 'danger'] },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function Tones() {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <Badge>Szkic</Badge>
      <Badge tone="accent">Nowe</Badge>
      <Badge tone="success">Dostarczono</Badge>
      <Badge tone="warning">Opóźnione</Badge>
      <Badge tone="danger">Odrzucono</Badge>
      <CountBadge count={3} label="nieprzeczytane wiadomości" />
      <CountBadge count={240} label="nieprzeczytanych wiadomości" />
      <CountBadge count={0} label="nieprzeczytanych wiadomości" />
    </div>
  );
}

export const Tone: Story = { render: () => <Tones /> };

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Tones />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
