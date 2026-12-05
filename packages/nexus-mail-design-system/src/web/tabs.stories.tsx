// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/tabs.stories.tsx
// Responsibility:   Implements tabs.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Tabs, type TabItem } from './tabs.js';

const tabs: TabItem[] = [
  { id: 'mail', label: 'Poczta', panel: <p style={{ margin: 0 }}>Wiadomości z wszystkich kont.</p> },
  { id: 'calendar', label: 'Kalendarz', panel: <p style={{ margin: 0 }}>Spotkania na ten tydzień.</p> },
  { id: 'tasks', label: 'Zadania', panel: <p style={{ margin: 0 }}>Do zrobienia: 4.</p> },
  { id: 'notes', label: 'Notatki', panel: <p style={{ margin: 0 }}>Brak notatek.</p>, disabled: true },
];

const meta = {
  title: 'Web/Tabs',
  component: Tabs,
  args: { label: 'Moduły', tabs, value: 'mail', onChange: () => undefined },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

function Controlled({ initial = 'mail' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <Tabs label="Moduły" tabs={tabs} value={value} onChange={setValue} />;
}

export const Default: Story = {
  render: () => <Controlled />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('tab', { name: 'Poczta' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Kalendarz' })).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tabpanel')).toHaveTextContent('Spotkania na ten tydzień.');
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('tab', { name: 'Zadania' })).toHaveFocus();
  },
};

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Controlled initial="tasks" />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
