// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/toolbar.stories.tsx
// Responsibility:   Implements toolbar.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Toolbar, ToolbarButton, ToolbarSeparator } from './toolbar.js';

const meta = {
  title: 'Web/Toolbar',
  component: Toolbar,
  args: { label: 'Formatowanie', children: null },
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

function Formatting() {
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  return (
    <Toolbar label="Formatowanie">
      <ToolbarButton
        label="Pogrubienie"
        pressed={bold}
        onClick={() => {
          setBold(!bold);
        }}
      >
        <strong>B</strong>
      </ToolbarButton>
      <ToolbarButton
        label="Kursywa"
        pressed={italic}
        onClick={() => {
          setItalic(!italic);
        }}
      >
        <em>I</em>
      </ToolbarButton>
      <ToolbarSeparator />
      <ToolbarButton>Lista</ToolbarButton>
      <ToolbarButton>Link</ToolbarButton>
      <ToolbarButton disabled>Obraz</ToolbarButton>
    </Toolbar>
  );
}

export const Horizontal: Story = {
  render: () => <Formatting />,
  play: async ({ canvasElement }) => {
    const bold = within(canvasElement).getByRole('button', { name: 'Pogrubienie' });
    bold.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(within(canvasElement).getByRole('button', { name: 'Kursywa' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(within(canvasElement).getByRole('button', { name: 'Link' })).toHaveFocus();
  },
};

export const Vertical: Story = {
  render: () => (
    <Toolbar label="Widok" orientation="vertical" style={{ width: 200 }}>
      <ToolbarButton>Lista</ToolbarButton>
      <ToolbarButton>Siatka</ToolbarButton>
    </Toolbar>
  ),
};

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Formatting />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
