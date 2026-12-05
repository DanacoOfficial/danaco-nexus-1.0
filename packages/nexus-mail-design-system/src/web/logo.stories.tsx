// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/logo.stories.tsx
// Responsibility:   Implements logo.stories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import adres from '../../../../design/brand/nexus-mail/directions/round-1/1-address/logo-mark.json' with { type: 'json' };
import odebrane from '../../../../design/brand/nexus-mail/directions/round-1/2-received/logo-mark.json' with { type: 'json' };
import golab from '../../../../design/brand/nexus-mail/directions/round-1/3-pigeon/logo-mark.json' with { type: 'json' };
import znaczek from '../../../../design/brand/nexus-mail/directions/round-1/4-stamp/logo-mark.json' with { type: 'json' };
import dwaKafle from '../../../../design/brand/nexus-mail/directions/round-1/5-two-tiles/logo-mark.json' with { type: 'json' };
import { ThemeGrid } from '../test-support/theme-grid.js';
import { Logo, type LogoMark } from './logo.js';

const candidates: Record<string, LogoMark> = {
  Adres: adres,
  Odebrane: odebrane,
  'Gołąb powrotny': golab,
  Znaczek: znaczek,
  'Dwa kafle': dwaKafle,
};

const meta = {
  title: 'Web/Logo',
  component: Logo,
  args: { mark: adres, variant: 'signet', height: 48 },
  argTypes: {
    mark: { control: 'select', options: Object.keys(candidates), mapping: candidates },
    variant: { control: 'inline-radio', options: ['signet', 'horizontal'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Znak jest parametrem komponentu. Kierunki do wyboru pochodzą z pakietu brand; żaden nie jest zatwierdzony.',
      },
    },
  },
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Signet: Story = {};

export const Horizontal: Story = { args: { variant: 'horizontal' } };

export const AllCandidates: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {Object.entries(candidates).map(([name, mark]) => (
        <div key={name} style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          <span style={{ width: 120 }}>{name}</span>
          <Logo mark={mark} variant="signet" height={48} label={name} />
          <Logo mark={mark} variant="horizontal" height={40} label={name} />
        </div>
      ))}
    </div>
  ),
};

export const AllThemes: Story = {
  render: (args) => (
    <ThemeGrid>
      <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
        <Logo {...args} variant="signet" />
        <Logo {...args} variant="horizontal" />
      </div>
    </ThemeGrid>
  ),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
