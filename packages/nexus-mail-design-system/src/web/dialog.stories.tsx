// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dialog.stories.tsx
// Responsibility:   Implements dialog.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { Dialog, type DialogPlacement, Sheet } from './dialog.js';
import { Input } from './input.js';

const meta = {
  title: 'Web/Dialog',
  component: Dialog,
  parameters: { layout: 'centered' },
  args: {
    open: false,
    onClose: () => undefined,
    title: 'Usunąć folder Faktury?',
    closeLabel: 'Zamknij',
    children: null,
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const shared = {
  title: 'Usunąć folder Faktury?',
  description: 'Wiadomości z folderu trafią do Kosza i znikną po 30 dniach.',
  closeLabel: 'Zamknij',
};

function Demo({ placement }: { placement: DialogPlacement }) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  const footer = (
    <>
      <Button variant="ghost" onClick={close}>
        Anuluj
      </Button>
      <Button variant="danger">Usuń folder</Button>
    </>
  );
  const body = <Input label="Wpisz nazwę folderu, aby potwierdzić" />;
  return (
    <>
      <Button
        variant="primary"
        onClick={() => {
          setOpen(true);
        }}
      >
        Usuń folder
      </Button>
      {placement === 'center' ? (
        <Dialog {...shared} open={open} onClose={close} footer={footer}>
          {body}
        </Dialog>
      ) : (
        <Sheet {...shared} open={open} onClose={close} footer={footer} side={placement}>
          {body}
        </Sheet>
      )}
    </>
  );
}

export const Centered: Story = {
  render: () => <Demo placement="center" />,
  play: async ({ canvasElement }) => {
    const opener = within(canvasElement).getByRole('button', { name: 'Usuń folder' });
    await userEvent.click(opener);
    const dialog = await within(document.body).findByRole('dialog', { name: 'Usunąć folder Faktury?' });
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Wpisz nazwę folderu, aby potwierdzić')).toHaveFocus(),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(document.body).queryByRole('dialog')).toBeNull());
    await expect(opener).toHaveFocus();
  },
};

export const SideSheet: Story = { render: () => <Demo placement="end" /> };

export const BottomSheet: Story = { render: () => <Demo placement="bottom" /> };

function ContainedDialog() {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setHost} style={{ position: 'absolute', inset: 0 }}>
      {host ? (
        <Dialog
          {...shared}
          open
          container={host}
          onClose={() => undefined}
          footer={<Button variant="danger">Usuń folder</Button>}
        >
          <Input label="Nazwa folderu" />
        </Dialog>
      ) : null}
    </div>
  );
}

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid contained={420}>
      <ContainedDialog />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
