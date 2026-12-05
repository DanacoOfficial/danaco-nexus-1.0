// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/confirm-action.stories.tsx
// Responsibility:   Implements confirm-action.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { ConfirmAction } from './confirm-action.js';

const meta = {
  title: 'Web/ConfirmAction',
  component: ConfirmAction,
  parameters: { layout: 'centered' },
  args: {
    label: 'Usuń grupę',
    accessibleName: 'Usuń grupę rodzina@firma.pl',
    title: 'Usunąć grupę rodzina@firma.pl?',
    description: 'Adres grupy przestanie działać, a wiadomości na niego nie dotrą. Tej operacji nie można cofnąć.',
    target: 'rodzina@firma.pl',
    confirmLabel: 'Usuń grupę',
    cancelLabel: 'Anuluj',
    closeLabel: 'Zamknij',
    onConfirm: fn(),
  },
} satisfies Meta<typeof ConfirmAction>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Confirms: Story = {
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Usuń grupę rodzina@firma.pl' }));
    const dialog = await page.findByRole('dialog', { name: 'Usunąć grupę rodzina@firma.pl?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Usuń grupę' }));
    await waitFor(() => expect(args.onConfirm).toHaveBeenCalledTimes(1));
  },
};

export const CancelsWithEscape: Story = {
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const opener = page.getByRole('button', { name: 'Usuń grupę rodzina@firma.pl' });
    await userEvent.click(opener);
    await page.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull());
    await expect(opener).toHaveFocus();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <ConfirmAction {...args} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
