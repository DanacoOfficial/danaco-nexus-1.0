// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/admin-app.test.tsx
// Responsibility:   Implements admin-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { fakeClient, ORG } from '../test-support/fake-client';
import { AdminApp } from './admin-app';
import { accessibilityViolations } from '../../../../tests/nexus-mail-client/setup/accessibility';

const t = messages('pl');
const HOME = 'https://home.example.com/account';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function open(api = fakeClient(), locale: 'pl' | 'en' = 'pl') {
  render(<AdminApp email="x@example.com" locale={locale} homeAccountUrl={HOME} client={api} />);
  return api;
}

describe('AdminApp shell', () => {
  it('has no axe violations (WCAG 2.2 AA) in any section', async () => {
    open();
    await screen.findByText(t.overviewDenied);
    for (const tab of screen.getAllByRole('tab')) {
      fireEvent.click(tab);
      await waitFor(() => {
        expect(tab.getAttribute('aria-selected')).toBe('true');
      });
      expect([tab.textContent, ...(await accessibilityViolations(document.body))]).toEqual([tab.textContent]);
    }
  }, 60_000);

  it('explains the lack of a role and a failed role lookup, and offers to try again', async () => {
    open(fakeClient({ me: vi.fn().mockResolvedValue([]) }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.noAccess);
    cleanup();
    const failing = fakeClient({
      me: vi
        .fn()
        .mockRejectedValueOnce(new Error('down'))
        .mockResolvedValue([{ subject: 'me', organizationId: ORG, role: 'owner' }]),
    });
    open(failing);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(await screen.findByRole('tab', { name: t.overview })).toBeTruthy();
  });

  it('shows the header with the theme switch and a place for the logo, but no logo', async () => {
    open();
    expect(await screen.findByRole('heading', { level: 1, name: t.title })).toBeTruthy();
    expect(screen.getByText('x@example.com')).toBeTruthy();
    expect(screen.getByLabelText(t.theme)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('renders the logo it is given next to the title', async () => {
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        homeAccountUrl={HOME}
        client={fakeClient()}
        logo={<span data-testid="logo" />}
      />,
    );
    expect(await screen.findByTestId('logo')).toBeTruthy();
  });

  it('lists every section as a tab and opens on the overview of the organization', async () => {
    const api = open();
    expect(await screen.findByText(t.overviewDenied)).toBeTruthy();
    expect(api.overview).toHaveBeenCalledWith(ORG);
    const names = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(names).toEqual([
      t.overview,
      t.domains,
      t.users,
      t.shared,
      t.admins,
      t.audit,
      t.trace,
      t.quarantine,
      t.policy,
      t.monitoring,
      t.platformRoles,
    ]);
    expect(screen.getByRole('tab', { name: t.overview }).getAttribute('aria-selected')).toBe('true');
  });

  it('links the active section to its panel and moves between sections with the arrow keys', async () => {
    open();
    await screen.findByText(t.overviewDenied);
    const overview = screen.getByRole('tab', { name: t.overview });
    expect(overview.getAttribute('aria-controls')).toBe(screen.getByRole('tabpanel').id);
    expect(screen.getByRole('tab', { name: t.domains }).tabIndex).toBe(-1);
    fireEvent.keyDown(overview, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: t.domains }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: t.domains }), { key: 'End' });
    expect(screen.getByRole('tab', { name: t.platformRoles }).getAttribute('aria-selected')).toBe('true');
  });

  it('lists organizations by name and lets a platform owner create one', async () => {
    const api = open(
      fakeClient({ me: vi.fn().mockResolvedValue([{ subject: 'me', organizationId: null, role: 'owner' }]) }),
    );
    await screen.findByRole('option', { name: 'Acme' });
    fireEvent.change(screen.getByLabelText(t.organization), { target: { value: ORG } });
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalledWith(ORG);
    });
    fireEvent.change(screen.getByLabelText(t.organizationName), { target: { value: ' Nowa ' } });
    fireEvent.click(screen.getByRole('button', { name: t.createOrganization }));
    await waitFor(() => {
      expect(api.createOrganization).toHaveBeenCalledWith('Nowa');
    });
    expect(await screen.findByText(t.saved)).toBeTruthy();
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalledWith('new-org');
    });
  });

  it('offers no organization form to organization roles', async () => {
    open();
    await screen.findByRole('tab', { name: t.overview });
    expect(screen.queryByLabelText(t.organizationName)).toBeNull();
  });

  it('asks for an organization before showing its data, but shows platform roles without one', async () => {
    const api = open(
      fakeClient({
        me: vi.fn().mockResolvedValue([{ subject: 'op', organizationId: null, role: 'auditor' }]),
      }),
      'en',
    );
    const en = messages('en');
    expect(await screen.findByText(en.chooseOrganization)).toBeTruthy();
    expect(api.overview).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: en.platformRoles }));
    expect(await screen.findByText('ops — administrator')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(en.organization), { target: { value: ORG } });
    fireEvent.click(screen.getByRole('tab', { name: en.overview }));
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalledWith(ORG);
    });
    fireEvent.change(screen.getByLabelText(en.organization), { target: { value: '' } });
    expect(await screen.findByText(en.chooseOrganization)).toBeTruthy();
  });

  it('falls back to typing the organization when the list cannot be read', async () => {
    const api = open(fakeClient({ organizations: vi.fn().mockRejectedValue(new AdminError(502)) }));
    const field = await screen.findByLabelText(t.organization);
    expect(field.tagName).toBe('INPUT');
    fireEvent.change(field, { target: { value: ` ${ORG} ` } });
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalledWith(ORG);
    });
    fireEvent.change(field, { target: { value: ' ' } });
    expect(await screen.findByText(t.chooseOrganization)).toBeTruthy();
  });

  it('explains refused, conflicting and failed operations', async () => {
    const api = fakeClient({
      addDomain: vi
        .fn()
        .mockRejectedValueOnce(new AdminError(403))
        .mockRejectedValueOnce(new AdminError(409))
        .mockRejectedValue(new AdminError(502)),
    });
    open(api);
    fireEvent.click(await screen.findByRole('tab', { name: t.domains }));
    await screen.findByText('a.example');
    const add = async (expected: string) => {
      fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: 'x.example' } });
      fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
      await waitFor(() => {
        expect(screen.getByRole('alert').textContent).toBe(expected);
      });
    };
    await add(t.forbidden);
    await add(t.conflict);
    await add(t.error);
    fireEvent.click(screen.getByRole('tab', { name: t.users }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('uses the language it is given', async () => {
    open(fakeClient(), 'en');
    expect(await screen.findByRole('heading', { level: 1, name: messages('en').title })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
