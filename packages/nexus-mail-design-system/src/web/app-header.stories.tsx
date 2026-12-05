// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/app-header.stories.tsx
// Responsibility:   Implements app-header.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { AppHeader } from './app-header.js';

const themeLabels = {
  theme: 'Motyw',
  light: 'Jasny',
  dark: 'Ciemny',
  amoled: 'AMOLED',
  midnight: 'Midnight',
};

const meta = {
  title: 'Web/AppHeader',
  component: AppHeader,
  args: { title: 'Konto Nexus', user: 'ewa@nexus.mail.pl', themeLabels },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('heading', { level: 1, name: 'Konto Nexus' })).toBeTruthy();
  },
};

export const WithLogo: Story = {
  args: { logo: <span aria-hidden="true">NM</span> },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <AppHeader {...args} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
