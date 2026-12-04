// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { SkipLink } from './skip-link.js';

const meta = {
  title: 'Web/SkipLink',
  component: SkipLink,
  args: { href: '#tresc', children: 'Przejdź do treści' },
} satisfies Meta<typeof SkipLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstTabStop: Story = {
  render: (args) => (
    <div>
      <SkipLink {...args} />
      <main id="tresc">Treść strony</main>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('link', { name: 'Przejdź do treści' })).toHaveFocus();
  },
};
