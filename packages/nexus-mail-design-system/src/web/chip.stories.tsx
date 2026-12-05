// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/chip.stories.tsx
// Responsibility:   Implements chip.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Chip } from './chip.js';

const meta = {
  title: 'Web/Chip',
  component: Chip,
  args: { children: 'Z załącznikiem' },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

function Filters() {
  const [unread, setUnread] = useState(true);
  const [attachment, setAttachment] = useState(false);
  const [tags, setTags] = useState(['Faktury', 'Projekt Alfa']);
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <Chip selected={unread} onSelectedChange={setUnread}>
        Nieprzeczytane
      </Chip>
      <Chip selected={attachment} onSelectedChange={setAttachment}>
        Z załącznikiem
      </Chip>
      {tags.map((tag) => (
        <Chip
          key={tag}
          removeLabel={`Usuń etykietę ${tag}`}
          onRemove={() => {
            setTags(tags.filter((item) => item !== tag));
          }}
        >
          {tag}
        </Chip>
      ))}
    </div>
  );
}

export const Default: Story = {
  render: () => <Filters />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Z załącznikiem' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Usuń etykietę Faktury' }));
    await expect(canvas.queryByRole('button', { name: 'Faktury' })).toBeNull();
  },
};

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <Filters />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
