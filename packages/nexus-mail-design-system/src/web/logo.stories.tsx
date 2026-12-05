// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import type { Meta, StoryObj } from '@storybook/react-vite';
import adres from '../../../nexus-mail-brand/dokumentacja/kierunki-2026-10/1-adres/logo-mark.json' with { type: 'json' };
import odebrane from '../../../nexus-mail-brand/dokumentacja/kierunki-2026-10/2-odebrane/logo-mark.json' with { type: 'json' };
import golab from '../../../nexus-mail-brand/dokumentacja/kierunki-2026-10/3-golab/logo-mark.json' with { type: 'json' };
import znaczek from '../../../nexus-mail-brand/dokumentacja/kierunki-2026-10/4-znaczek/logo-mark.json' with { type: 'json' };
import dwaKafle from '../../../nexus-mail-brand/dokumentacja/kierunki-2026-10/5-dwa-kafle/logo-mark.json' with { type: 'json' };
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
