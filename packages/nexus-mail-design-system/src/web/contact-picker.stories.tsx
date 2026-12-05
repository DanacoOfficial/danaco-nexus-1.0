// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/contact-picker.stories.tsx
// Responsibility:   Implements contact-picker.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { type Contact, ContactPicker } from './contact-picker.js';

const directory: Contact[] = [
  { id: 'c1', name: 'Anna Kowalska', email: 'anna.kowalska@firma.pl' },
  { id: 'c2', name: 'Andrzej Nowak', email: 'andrzej.nowak@firma.pl' },
  { id: 'c3', name: 'Zofia Wiśniewska', email: 'zofia@partner.pl' },
  { id: 'c4', name: null, email: 'biuro@partner.pl' },
];

const labels = {
  field: 'Do',
  remove: (display: string) => `Usuń odbiorcę ${display}`,
  noResults: 'Nie znaleziono kontaktu. Wciśnij Enter, aby dodać wpisany adres.',
  resultCount: (count: number) => `Podpowiedzi: ${count}`,
  invalid: (value: string) => `„${value}” nie jest poprawnym adresem e-mail.`,
};

const meta = {
  title: 'Web/ContactPicker',
  component: ContactPicker,
  args: {
    selected: [],
    suggestions: [],
    query: '',
    labels,
    onQueryChange: () => undefined,
    onChange: () => undefined,
  },
} satisfies Meta<typeof ContactPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

function Stateful({ initial = [] }: { initial?: Contact[] }) {
  const [selected, setSelected] = useState<readonly Contact[]>(initial);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const suggestions = needle
    ? directory.filter((contact) => `${contact.name ?? ''} ${contact.email}`.toLowerCase().includes(needle))
    : [];
  return (
    <ContactPicker
      selected={selected}
      suggestions={suggestions}
      query={query}
      labels={labels}
      onQueryChange={setQuery}
      onChange={setSelected}
    />
  );
}

export const Default: Story = {
  render: () => <Stateful />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('combobox', { name: 'Do' });
    await userEvent.type(field, 'an');
    await expect(await canvas.findByRole('option', { name: /Anna Kowalska/ })).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(canvas.getByRole('button', { name: 'Usuń odbiorcę Anna Kowalska' })).toBeVisible();
    await userEvent.type(field, 'nie-adres{Enter}');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
  },
};

export const WithRecipients: Story = { render: () => <Stateful initial={directory.slice(0, 2)} /> };

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Stateful initial={directory.slice(0, 2)} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
