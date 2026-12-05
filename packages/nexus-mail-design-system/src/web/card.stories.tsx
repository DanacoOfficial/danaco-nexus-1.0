// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/card.stories.tsx
// Responsibility:   Implements card.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { Card } from './card.js';

const meta = {
  title: 'Web/Card',
  component: Card,
  args: { 'aria-label': 'Retencja poczty', children: 'Poczta jest przechowywana bez limitu czasu.' },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Named: Story = {
  render: (args) => (
    <Card {...args}>
      <p style={{ margin: 0 }}>Poczta jest przechowywana bez limitu czasu.</p>
      <Button variant="primary">Zapisz</Button>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: 'Retencja poczty' })).toBeTruthy();
  },
};

export const SubtleInsideCard: Story = {
  render: (args) => (
    <Card {...args}>
      <Card as="div" tone="subtle">
        <p style={{ margin: 0 }}>Adresy spoza własnych domen wymagają potwierdzenia.</p>
      </Card>
    </Card>
  ),
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <Card {...args}>
        <p style={{ margin: 0 }}>Poczta jest przechowywana bez limitu czasu.</p>
      </Card>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
