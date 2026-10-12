import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ThemeGrid } from '../test-support/theme-grid.js';
import { ThemeSwitcher } from './theme-switcher.js';

const labels = { theme: 'Motyw', light: 'Jasny', dark: 'Ciemny', amoled: 'AMOLED', midnight: 'Midnight' };

const meta = {
  title: 'Web/ThemeSwitcher',
  component: ThemeSwitcher,
  args: { labels },
} satisfies Meta<typeof ThemeSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OffersFourThemes: Story = {
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByLabelText('Motyw');
    await expect(within(select).getAllByRole('option')).toHaveLength(4);
    await userEvent.selectOptions(select, 'amoled');
    await expect(canvasElement.ownerDocument.documentElement.dataset['theme']).toBe('amoled');
  },
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <ThemeSwitcher {...args} />
    </ThemeGrid>
  ),
};
