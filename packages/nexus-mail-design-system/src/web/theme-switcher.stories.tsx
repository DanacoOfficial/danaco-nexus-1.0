// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/theme-switcher.stories.tsx
// Responsibility:   Implements theme-switcher.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { ThemeSwitcher } from './theme-switcher.js';

const labels = { theme: 'Motyw', light: 'Jasny', dark: 'Ciemny', amoled: 'AMOLED', midnight: 'Midnight' };

const meta = {
  title: 'Web/ThemeSwitcher',
  component: ThemeSwitcher,
  args: { labels },
} satisfies Meta<typeof ThemeSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OffersFourThemes: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByLabelText('Motyw');
    await expect(within(select).getAllByRole('option')).toHaveLength(4);
    await userEvent.selectOptions(select, 'amoled');
    await expect(canvasElement.ownerDocument.documentElement.dataset['theme']).toBe('amoled');
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <ThemeSwitcher {...args} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
