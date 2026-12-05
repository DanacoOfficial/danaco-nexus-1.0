// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/reader.stories.tsx
// Responsibility:   Implements reader.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { Reader } from './reader.js';
import { Toolbar, ToolbarButton } from './toolbar.js';

const meta = {
  title: 'Web/Reader',
  component: Reader,
  parameters: { layout: 'fullscreen' },
  args: {
    subject: 'Harmonogram prac na październik',
    from: { name: 'Anna Kowalska', email: 'anna.kowalska@firma.pl' },
    recipients: [
      { name: 'Jan Nowak', email: 'jan.nowak@firma.pl' },
      { name: null, email: 'zespol@firma.pl' },
    ],
    dateLabel: '11 października 2026, 09:12',
    dateTime: '2026-10-11T09:12:00+02:00',
    labels: { noSubject: '(bez tematu)', to: 'Do', attachments: 'Załączniki' },
    actions: (
      <Toolbar label="Działania na wiadomości">
        <ToolbarButton>Odpowiedz</ToolbarButton>
        <ToolbarButton>Przekaż dalej</ToolbarButton>
        <ToolbarButton>Archiwizuj</ToolbarButton>
      </Toolbar>
    ),
    attachments: [
      { id: 'a1', name: 'harmonogram-pazdziernik.pdf', sizeLabel: '1,2 MB' },
      { id: 'a2', name: 'lista-zadan.xlsx', sizeLabel: '48 KB' },
    ],
    onOpenAttachment: fn(),
    children: (
      <>
        <p>Cześć Jan,</p>
        <p>
          w załączeniu harmonogram prac na październik. Proszę o uwagi do piątku; po tym terminie przekażę go
          do akceptacji.
        </p>
        <p>
          Pozdrawiam,
          <br />
          Anna
        </p>
      </>
    ),
  },
} satisfies Meta<typeof Reader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Harmonogram prac na październik',
    );
    await userEvent.click(canvas.getByRole('button', { name: /harmonogram-pazdziernik.pdf/ }));
    await expect(args.onOpenAttachment).toHaveBeenCalledWith('a1');
  },
};

export const WithRemoteContentNotice: Story = {
  args: {
    notice: (
      <span>
        Zdalne obrazy są zablokowane. <Button size="sm">Pokaż obrazy</Button>
      </span>
    ),
  },
};

export const NoSubjectNoAttachments: Story = { args: { subject: null, attachments: [] } };

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ height: 520 }}>
        <Reader {...args} />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
