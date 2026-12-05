// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/select.stories.tsx
// Responsibility:   Implements select.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Select } from './select.js';

const options = [
  { value: 'inbox', label: 'Odebrane' },
  { value: 'sent', label: 'Wysłane' },
  { value: 'archive', label: 'Archiwum' },
  { value: 'spam', label: 'Spam', disabled: true },
];

const meta = {
  title: 'Web/Select',
  component: Select,
  args: { label: 'Przenieś do folderu', options, placeholder: 'Wybierz folder' },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByLabelText('Przenieś do folderu');
    await userEvent.selectOptions(select, 'archive');
    await expect(select).toHaveValue('archive');
  },
};

export const WithError: Story = { args: { error: 'Wybierz folder docelowy.', required: true } };

export const Disabled: Story = { args: { disabled: true, value: 'inbox', onChange: () => undefined } };

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ display: 'grid', gap: 12 }}>
        <Select {...args} />
        <Select {...args} error="Wybierz folder docelowy." />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
