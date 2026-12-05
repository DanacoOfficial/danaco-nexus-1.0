// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/sign-in-failure.stories.tsx
// Responsibility:   Implements sign-in-failure.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
      href: 'https://danaco-nexus.pl/create-account',
    },
  },
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
