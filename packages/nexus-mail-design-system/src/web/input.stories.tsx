// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/input.stories.tsx
// Responsibility:   Implements input.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Input, Textarea } from './input.js';
import { Select } from './select.js';

const meta = {
  title: 'Web/Input',
  component: Input,
  args: { label: 'Temat', placeholder: 'O czym jest wiadomość' },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { label: 'Adres e-mail', hint: 'Użyjemy go tylko do odzyskania dostępu.', type: 'email' },
};

export const WithError: Story = {
  args: {
    label: 'Adres e-mail',
    defaultValue: 'anna@',
    error: 'Podaj pełny adres, na przykład anna@firma.pl.',
    required: true,
  },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText(/Adres e-mail/);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription('Podaj pełny adres, na przykład anna@firma.pl.');
  },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Zablokowane' } };

export const Typing: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByLabelText('Temat');
    await userEvent.type(field, 'Spotkanie w piątek');
    await expect(field).toHaveValue('Spotkanie w piątek');
  },
};

export const MultilineAndSelect: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16, maxWidth: 420 }}>
      <Textarea label="Notatka" hint="Widoczna tylko dla Ciebie." />
      <Select
        label="Folder"
        placeholder="Wybierz folder"
        options={[
          { value: 'inbox', label: 'Odebrane' },
          { value: 'archive', label: 'Archiwum' },
          { value: 'spam', label: 'Spam', disabled: true },
        ]}
      />
    </div>
  ),
};

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <div style={{ display: 'grid', gap: 12 }}>
        <Input label="Temat" placeholder="O czym jest wiadomość" />
        <Input label="Adres e-mail" defaultValue="anna@" error="Podaj pełny adres." />
        <Select label="Folder" options={[{ value: 'inbox', label: 'Odebrane' }]} />
        <Textarea label="Notatka" rows={2} />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
