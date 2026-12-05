// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/page-parts.test.tsx
// Responsibility:   Implements page-parts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LinkButton } from './button.js';
import { Card } from './card.js';
import { DataTable } from './data-table.js';
import { SignInFailure } from './sign-in-failure.js';
import { SkipLink } from './skip-link.js';

afterEach(cleanup);

describe('Card', () => {
  it('is a named region by default and keeps the tone class', () => {
    render(
      <Card aria-label="Retencja" tone="subtle">
        treść
      </Card>,
    );
    const card = screen.getByRole('region', { name: 'Retencja' });
    expect(card.className).toContain('nm-card-subtle');
    expect(card.textContent).toBe('treść');
  });

  it('can be a list item', () => {
    render(
      <ul>
        <Card as="li">wiersz</Card>
      </ul>,
    );
    expect(screen.getByRole('listitem').className).toContain('nm-card-surface');
  });
});

describe('DataTable', () => {
  const rows = [
    { id: 'a', name: 'Anna', address: 'anna@nexus.mail.pl' },
    { id: 'b', name: 'Ben', address: 'ben@nexus.mail.pl' },
  ];
  const columns = [
    { id: 'name', header: 'Imię', cell: (row: (typeof rows)[number]) => row.name },
    {
      id: 'address',
      header: 'Adres',
      breakAnywhere: true,
      cell: (row: (typeof rows)[number]) => row.address,
    },
    {
      id: 'actions',
      header: 'Działania',
      headerHidden: true,
      cell: () => <button type="button">Usuń</button>,
    },
  ];

  it('binds the headers to the columns and names the table', () => {
    render(<DataTable label="Osoby" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    const table = screen.getByRole('table', { name: 'Osoby' });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.getAttribute('scope'))).toEqual(['col', 'col', 'col']);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
  });

  it('makes the scrolling area a tab stop so that a keyboard reaches the columns off screen', () => {
    render(<DataTable label="Osoby" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getByRole('table', { name: 'Osoby' }).parentElement?.getAttribute('tabindex')).toBe('0');
  });

  it('hides only the look of a hidden header', () => {
    render(<DataTable label="Osoby" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getAllByText('Działania')[0]?.className).toContain('nm-sr-only');
    expect(screen.getByText('Imię').className).toBe('');
  });

  it('marks cells that may break anywhere', () => {
    render(<DataTable label="Osoby" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getByText('anna@nexus.mail.pl').className).toContain('nm-data-table-break');
  });
});

describe('LinkButton', () => {
  it('is a link that carries the button classes', () => {
    render(
      <LinkButton href="/auth/login" variant="primary">
        Zaloguj
      </LinkButton>,
    );
    const link = screen.getByRole('link', { name: 'Zaloguj' });
    expect(link.getAttribute('href')).toBe('/auth/login');
    expect(link.className).toContain('nm-button-primary');
  });
});

describe('SignInFailure', () => {
  const retry = { label: 'Zaloguj ponownie', href: '/auth/login' };

  it('shows the heading, the message and the way to try again', () => {
    render(<SignInFailure title="Nie udało się zalogować" message="Spróbuj ponownie." retry={retry} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Nie udało się zalogować' })).toBeTruthy();
    expect(screen.getByText('Spróbuj ponownie.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zaloguj ponownie' }).getAttribute('href')).toBe('/auth/login');
    expect(screen.queryByText('Załóż konto')).toBeNull();
  });

  it('offers registration and the mark when it is given them', () => {
    render(
      <SignInFailure
        logo={<span data-testid="znak" />}
        title="t"
        message="m"
        retry={retry}
        registration={{
          text: 'Nie masz konta?',
          linkLabel: 'Załóż konto',
          href: 'https://home.example/create-account',
        }}
      />,
    );
    expect(screen.getByTestId('znak')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Załóż konto' }).getAttribute('href')).toBe(
      'https://home.example/create-account',
    );
  });
});

describe('SkipLink', () => {
  it('points at the content', () => {
    render(<SkipLink href="#nm-content">Przejdź do treści</SkipLink>);
    expect(screen.getByRole('link', { name: 'Przejdź do treści' }).getAttribute('href')).toBe('#nm-content');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
