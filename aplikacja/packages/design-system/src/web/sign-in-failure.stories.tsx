import type { Meta, StoryObj } from '@storybook/react-vite';
import { SignInFailure } from './sign-in-failure.js';

const meta = {
  title: 'Web/SignInFailure',
  component: SignInFailure,
  parameters: { layout: 'fullscreen' },
  args: {
    title: 'Nie udało się zalogować',
    message: 'Logowanie zostało przerwane. Spróbuj ponownie.',
    retry: { label: 'Zaloguj ponownie', href: '/ustawienia/auth/login' },
  },
} satisfies Meta<typeof SignInFailure>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithRegistration: Story = {
  args: {
    registration: {
      text: 'Nie masz konta Nexus?',
      linkLabel: 'Załóż konto w Nexus Home',
      href: 'https://danaco-nexus.pl/zaloz-konto',
    },
  },
};
