// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/field.stories.tsx
// Responsibility:   Implements field.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Field, fieldControlProps } from './field.js';

const meta = {
  title: 'Web/Field',
  component: Field,
  args: { id: 'pole-adres', label: 'Adres e-mail', children: null },
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

function Control({ id, hint, error }: { id: string; hint?: string | undefined; error?: string | undefined }) {
  return <input className="nm-input" {...fieldControlProps(id, { hint, error })} />;
}

export const Default: Story = {
  render: (args) => (
    <Field {...args}>
      <Control id={args.id} />
    </Field>
  ),
};

export const WithHint: Story = {
  args: { hint: 'Użyjemy go tylko do odzyskania dostępu.' },
  render: (args) => (
    <Field {...args}>
      <Control id={args.id} hint={args.hint} />
    </Field>
  ),
};

export const WithError: Story = {
  args: { required: true, error: 'Podaj pełny adres, na przykład anna@firma.pl.' },
  render: (args) => (
    <Field {...args}>
      <Control id={args.id} error={args.error} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const control = within(canvasElement).getByLabelText(/Adres e-mail/);
    await expect(control).toHaveAttribute('aria-invalid', 'true');
    await expect(control).toHaveAccessibleDescription('Podaj pełny adres, na przykład anna@firma.pl.');
  },
};

export const AllThemes: Story = {
  args: { hint: 'Podpowiedź pod polem.', required: true },
  render: (args) => (
    <ThemeGrid>
      <Field {...args}>
        <Control id={args.id} hint={args.hint} />
      </Field>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
