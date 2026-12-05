// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/toast.stories.tsx
// Responsibility:   Implements toast.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { ToastProvider, useToast } from './toast.js';

const meta = {
  title: 'Web/Toast',
  component: ToastProvider,
  args: { regionLabel: 'Powiadomienia', dismissLabel: 'Zamknij powiadomienie', children: null },
} satisfies Meta<typeof ToastProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

function Trigger({ onUndo }: { onUndo?: () => void }) {
  const toast = useToast();
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <Button
        onClick={() => {
          toast.show({
            title: 'Wiadomość przeniesiona do Archiwum',
            ...(onUndo ? { action: { label: 'Cofnij', onAction: onUndo } } : {}),
            durationMs: null,
          });
        }}
      >
        Archiwizuj
      </Button>
      <Button
        onClick={() => {
          toast.show({
            title: 'Wysłano',
            description: 'Wiadomość do Anny Kowalskiej.',
            tone: 'success',
            durationMs: null,
          });
        }}
      >
        Sukces
      </Button>
      <Button
        onClick={() => {
          toast.show({
            title: 'Skrzynka prawie pełna',
            description: 'Zostało 4% miejsca.',
            tone: 'warning',
            durationMs: null,
          });
        }}
      >
        Ostrzeżenie
      </Button>
      <Button
        onClick={() => {
          toast.show({
            title: 'Nie udało się wysłać',
            description: 'Sprawdź połączenie i spróbuj ponownie.',
            tone: 'danger',
            durationMs: null,
          });
        }}
      >
        Błąd
      </Button>
    </div>
  );
}

export const Default: Story = {
  render: (args) => (
    <ToastProvider {...args}>
      <Trigger />
    </ToastProvider>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Błąd' }));
    const alert = await within(canvasElement).findByRole('alert');
    await expect(alert).toHaveTextContent('Nie udało się wysłać');
    await userEvent.click(within(alert).getByRole('button', { name: 'Zamknij powiadomienie' }));
    await expect(within(canvasElement).queryByRole('alert')).toBeNull();
  },
};

export const WithUndo: Story = {
  render: (args) => {
    const onUndo = fn();
    return (
      <ToastProvider {...args}>
        <Trigger onUndo={onUndo} />
      </ToastProvider>
    );
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid contained={360}>
      <ToastProvider {...args}>
        <Seeded />
      </ToastProvider>
    </ThemeGrid>
  ),
};

function Seeded() {
  const toast = useToast();
  return (
    <Button
      onClick={() => {
        toast.show({
          title: 'Wiadomość przeniesiona do Archiwum',
          action: { label: 'Cofnij', onAction: () => undefined },
          durationMs: null,
        });
        toast.show({ title: 'Wysłano', tone: 'success', durationMs: null });
        toast.show({ title: 'Nie udało się wysłać', tone: 'danger', durationMs: null });
      }}
    >
      Pokaż powiadomienia
    </Button>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
