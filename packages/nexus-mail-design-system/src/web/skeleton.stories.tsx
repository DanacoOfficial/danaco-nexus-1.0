// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/skeleton.stories.tsx
// Responsibility:   Implements skeleton.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Skeleton, SkeletonList } from './skeleton.js';

const meta = {
  title: 'Web/Skeleton',
  component: Skeleton,
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Shapes: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
      <Skeleton width="60%" height={14} />
      <Skeleton />
      <Skeleton shape="circle" />
      <Skeleton shape="block" width={120} height={80} />
    </div>
  ),
};

export const MessageList: Story = { render: () => <SkeletonList label="Wczytywanie wiadomości" rows={5} /> };

export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <SkeletonList label="Wczytywanie wiadomości" rows={3} />
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
