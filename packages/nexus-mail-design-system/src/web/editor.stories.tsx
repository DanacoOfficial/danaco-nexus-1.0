// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/editor.stories.tsx
// Responsibility:   Implements editor.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { Editor, EditorRow } from './editor.js';
import { Toolbar, ToolbarButton } from './toolbar.js';

const meta = {
  title: 'Web/Editor',
  component: Editor,
  parameters: { layout: 'fullscreen' },
  args: {
    label: 'Nowa wiadomość',
    onSubmit: fn(),
    fields: null,
    footer: null,
    children: null,
  },
} satisfies Meta<typeof Editor>;

export default meta;
type Story = StoryObj<typeof meta>;

function Compose({ onSubmit }: { onSubmit: () => void }) {
  const [saved, setSaved] = useState('Zapisano szkic o 09:12');
  return (
    <Editor
      label="Nowa wiadomość"
      status={saved}
      onSubmit={onSubmit}
      fields={
        <>
          <EditorRow label="Do" htmlFor="compose-to">
            <input
              id="compose-to"
              className="nm-input"
              defaultValue="jan.nowak@firma.pl"
              style={{ border: 0 }}
            />
          </EditorRow>
          <EditorRow label="Temat" htmlFor="compose-subject">
            <input
              id="compose-subject"
              className="nm-input"
              defaultValue="Harmonogram prac"
              style={{ border: 0 }}
            />
          </EditorRow>
        </>
      }
      toolbar={
        <Toolbar label="Formatowanie">
          <ToolbarButton label="Pogrubienie">
            <strong>B</strong>
          </ToolbarButton>
          <ToolbarButton label="Kursywa">
            <em>I</em>
          </ToolbarButton>
          <ToolbarButton>Lista</ToolbarButton>
        </Toolbar>
      }
      footer={
        <>
          <Button type="submit" variant="primary">
            Wyślij
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSaved('Zapisano szkic o 09:13');
            }}
          >
            Zapisz szkic
          </Button>
          <Button variant="ghost">Odrzuć</Button>
        </>
      }
    >
      <div
        role="textbox"
        aria-multiline="true"
        aria-label="Treść wiadomości"
        contentEditable
        suppressContentEditableWarning
        tabIndex={0}
        style={{ minHeight: 200, outline: 'none' }}
      >
        Cześć Jan,
      </div>
    </Editor>
  );
}

export const Default: Story = {
  render: (args) => <Compose onSubmit={args.onSubmit} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Wyślij' }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    await expect(canvas.getByRole('status')).toHaveTextContent('Zapisano szkic o 09:12');
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ height: 460 }}>
        <Compose onSubmit={args.onSubmit} />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
