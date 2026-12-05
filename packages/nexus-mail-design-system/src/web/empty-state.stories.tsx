// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/empty-state.stories.tsx
// Responsibility:   Implements empty-state.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Button } from './button.js';
import { EmptyState } from './empty-state.js';

const meta = {
  title: 'Web/EmptyState',
  component: EmptyState,
  args: {
    title: 'Skrzynka jest pusta',
    description: 'Nowe wiadomości pojawią się tutaj, gdy tylko nadejdą.',
    icon: '✉',
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithAction: Story = {
  args: {
    title: 'Brak wyników',
    description: 'Nic nie pasuje do wyszukiwania „faktura marzec”. Spróbuj innych słów albo zdejmij filtry.',
    icon: '⌕',
    action: <Button variant="secondary">Wyczyść filtry</Button>,
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <EmptyState {...args} action={<Button variant="primary">Napisz wiadomość</Button>} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
