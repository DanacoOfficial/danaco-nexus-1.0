// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/app-header.test.tsx
// Responsibility:   Implements app-header.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppHeader } from './app-header.js';
import { DnsRecordsView, PURPOSE_KEYS } from './dns-records-view.js';

afterEach(cleanup);

const themeLabels = { theme: 'Motyw', light: 'Jasny', dark: 'Ciemny', amoled: 'AMOLED', midnight: 'Midnight' };

describe('AppHeader', () => {
  it('shows the title as the page heading, the signed-in person and the theme choice', () => {
    render(<AppHeader title="Konto Nexus" user="ewa@example.com" themeLabels={themeLabels} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Konto Nexus' })).toBeTruthy();
    expect(screen.getByText('ewa@example.com')).toBeTruthy();
    expect(screen.getByLabelText('Motyw')).toBeTruthy();
    expect(screen.queryByTestId('logo')).toBeNull();
  });

  it('shows the logo it is given next to the title', () => {
    render(<AppHeader title="Panel" user="x" logo={<span data-testid="logo" />} themeLabels={themeLabels} />);
    expect(screen.getByTestId('logo')).toBeTruthy();
  });
});

describe('DnsRecordsView', () => {
  const texts = {
    recordRequired: 'wymagany',
    recordRecommended: 'zalecany',
    recordName: 'Nazwa',
    recordValue: 'Wartość',
    copy: 'Kopiuj',
    copied: 'Skopiowano',
    ...Object.fromEntries(Object.values(PURPOSE_KEYS).map((key) => [key, `nagłówek ${key}`])),
  } as Parameters<typeof DnsRecordsView>[0]['t'];

  it('reads the group headings from the catalog', () => {
    render(
      <DnsRecordsView
        t={texts}
        records={[
          { purpose: 'spf', required: true, record: { type: 'TXT', name: 'firma.pl.', ttl: 1, text: 'v=spf1 -all' } },
        ]}
      />,
    );
    expect(screen.getByText('nagłówek purposeSpf')).toBeTruthy();
    expect(screen.getByText('wymagany')).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
