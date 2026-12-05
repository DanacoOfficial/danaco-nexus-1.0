// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/mailbox-manager.test.tsx
// Responsibility:   Implements mailbox-manager.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import { messages } from '../i18n/messages';
import { MailboxManager } from './mailbox-manager';
import { accessibilityViolations } from '../../../../tests/nexus-mail-client/setup/accessibility';

const t = messages('pl');
const REGISTRATION = 'https://home.example.com/create-account';

const EXISTING = {
  id: 'm0',
  address: 'old@nexus.mail.pl',
  usedBytes: 2 * 1024 ** 3,
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubServer(options: { mailboxes?: unknown[]; overview?: Response } = {}) {
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url === '/ustawienia/auth/logout') return Promise.resolve(Response.json({ location: '/bye' }));
    if (url === '/ustawienia/api/groups' || url === '/ustawienia/api/domains')
      return Promise.resolve(Response.json([]));
    return Promise.resolve(
      options.overview ??
        Response.json({
          mailboxes: options.mailboxes ?? [],
          domains: ['example.com', 'example.net'],
          webmailUrl: 'https://mail.example.com',
          homeSecurityUrl: 'https://home.example.com/account#bezpieczenstwo',
          homeRegistrationUrl: REGISTRATION,
        }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return { assign, fetchMock };
}

describe('a person without a mailbox', () => {
  it('is sent to the registration in Nexus Home instead of a form that creates a mailbox', async () => {
    stubServer();
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByRole('heading', { name: t.noMailboxTitle })).toBeTruthy();
    const register = screen.getByRole('link', { name: new RegExp(t.registerAccount) });
    expect(register.getAttribute('href')).toBe(REGISTRATION);
    // No address form, no captcha, no sections that need a mailbox.
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByText(t.groups)).toBeNull();
    expect(screen.queryByText(t.domains)).toBeNull();
  });

  it('loads the overview again on a refresh, for a mailbox that was only being prepared', async () => {
    const { fetchMock } = stubServer();
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByRole('heading', { name: t.noMailboxTitle });
    const before = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: t.refresh }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(before);
    });
  });
});

describe('mailbox manager', () => {
  it('has no axe violations (WCAG 2.2 AA) with and without a mailbox', async () => {
    stubServer({ mailboxes: [EXISTING] });
    const view = render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@nexus.mail.pl');
    expect(await accessibilityViolations(view.container)).toEqual([]);
    cleanup();
    stubServer();
    const empty = render(<MailboxManager name="Ewa" locale="en" />);
    await waitFor(() => {
      expect(empty.container.querySelector('a[href]')).toBeTruthy();
    });
    expect(await accessibilityViolations(empty.container)).toEqual([]);
  }, 30_000);

  it('shows the mailbox with the space used, a link to mail and aliases, and offers no way to add a mailbox', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(await screen.findByText('old@nexus.mail.pl')).toBeTruthy();
    // `formatSize` of the language; the size of the mailbox follows from the plan, so no quota is shown.
    expect(screen.getByText(/^2,0 GB zajęte$/)).toBeTruthy();
    expect(screen.queryByText(/\/ 16/)).toBeNull();
    expect(screen.getByRole('link', { name: t.openMail }).getAttribute('href')).toBe(
      'https://mail.example.com',
    );
    // The name field of the removed new-mailbox form (ADR-0105); the group and domain forms have names of their own.
    expect(screen.queryByRole('textbox', { name: /^(Nazwa|Name)$/ })).toBeNull();
    fireEvent.change(screen.getAllByLabelText(t.newAlias)[0]!, { target: { value: 'biuro' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.addAlias })[0]!);
    expect(await screen.findByText('biuro')).toBeTruthy();
  });

  it('links account security to the security section of the Nexus account settings', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" />);
    const link = await screen.findByRole('link', { name: new RegExp(t.accountSettings) });
    expect(link.getAttribute('href')).toBe('https://home.example.com/account#bezpieczenstwo');
    expect(screen.getByRole('heading', { name: t.security })).toBeTruthy();
  });

  it('signs out, and redirects to the sign-in without a session', async () => {
    const signingOut = stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@nexus.mail.pl');
    fireEvent.click(screen.getByRole('button', { name: t.signOut }));
    await waitFor(() => {
      expect(signingOut.assign).toHaveBeenCalledWith('/bye');
    });
    cleanup();

    const signedOut = stubServer({ overview: new Response(null, { status: 401 }) });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await waitFor(() => {
      expect(signedOut.assign).toHaveBeenCalledWith('/ustawienia/auth/login');
    });
  });

  it('offers to try again when the overview cannot be loaded', async () => {
    stubServer({ overview: new Response('x', { status: 500 }) });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(await screen.findByText(`${t.error}: ${t.genericError}`)).toBeTruthy();
    expect(screen.queryByText(/HTTP 500/)).toBeNull();
    expect(screen.getByRole('button', { name: t.retry })).toBeTruthy();
  });

  it('shows the product header with the theme switch and no logo', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@nexus.mail.pl');
    expect(screen.getByRole('heading', { level: 1, name: t.title })).toBeTruthy();
    expect(screen.getByText('Ewa')).toBeTruthy();
    expect(screen.getByLabelText(t.theme)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows the logo it is given next to the title', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" logo={<span data-testid="logo" />} />);
    await screen.findByText('old@nexus.mail.pl');
    expect(screen.getByTestId('logo')).toBeTruthy();
  });

  it('picks the language from Accept-Language', () => {
    expect(localeFromAcceptLanguage('en-US')).toBe('en');
    expect(localeFromAcceptLanguage(undefined)).toBe('pl');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
