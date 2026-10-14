import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { AppHeader } from './app-header.js';

const themeLabels = {
  theme: 'Motyw',
  light: 'Jasny',
  dark: 'Ciemny',
  amoled: 'AMOLED',
  midnight: 'Midnight',
};

const meta = {
  title: 'Web/AppHeader',
  component: AppHeader,
  args: { title: 'Konto Nexus', user: 'ewa@nexus.mail.pl', themeLabels },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('heading', { level: 1, name: 'Konto Nexus' })).toBeTruthy();
  },
};

export const WithLogo: Story = {
  args: { logo: <span aria-hidden="true">NM</span> },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <AppHeader {...args} />
    </ThemeGrid>
  ),
};
