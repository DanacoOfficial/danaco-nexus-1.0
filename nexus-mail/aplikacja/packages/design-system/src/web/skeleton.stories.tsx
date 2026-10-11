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
