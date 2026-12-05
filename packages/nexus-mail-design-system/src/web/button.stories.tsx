// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/button.stories.tsx
// Responsibility:   Implements button.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button, IconButton } from './button.js';

const meta = {
  title: 'Web/Button',
  component: Button,
  args: { children: 'Wyślij', variant: 'primary', size: 'md', onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost', 'danger'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <Button {...args} variant="primary">
        Wyślij
      </Button>
      <Button {...args} variant="secondary">
        Zapisz szkic
      </Button>
      <Button {...args} variant="ghost">
        Anuluj
      </Button>
      <Button {...args} variant="danger">
        Usuń wiadomość
      </Button>
      <Button {...args} variant="secondary" disabled>
        Niedostępny
      </Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <Button {...args} size="sm">
        Mały
      </Button>
      <Button {...args} size="md">
        Średni
      </Button>
      <Button {...args} size="lg">
        Duży (cel dotyku 44 px)
      </Button>
    </div>
  ),
};

export const Loading: Story = {
  args: { loading: true, children: 'Wysyłanie' },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Wysyłanie' });
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
  },
};

export const Activates: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Wyślij' }));
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const WithIconButton: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      <IconButton label="Archiwizuj">▭</IconButton>
      <IconButton label="Usuń" variant="secondary" size="lg">
        ✕
      </IconButton>
    </div>
  ),
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button {...args} variant="primary">
          Wyślij
        </Button>
        <Button {...args} variant="secondary">
          Zapisz szkic
        </Button>
        <Button {...args} variant="ghost">
          Anuluj
        </Button>
        <Button {...args} variant="danger">
          Usuń
        </Button>
        <Button {...args} loading>
          Wysyłanie
        </Button>
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
