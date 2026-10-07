// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { localeFromLanguage, messages } from '../i18n/messages';
import { MailboxManager } from './mailbox-manager';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubServer(
  options: { mailboxes?: unknown[]; available?: boolean; create?: Response; overview?: Response } = {},
) {
  let mailboxes = options.mailboxes ?? [];
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('/ustawienia/api/availability'))
      return Promise.resolve(
        options.available === undefined
          ? new Response(null, { status: 500 })
          : Response.json({
              address: 'ewa@example.com',
              available: options.available,
              reason: options.available ? null : 'Ten adres jest niedostępny.',
            }),
      );
    if (url === '/ustawienia/api/mailboxes' && init?.method === 'POST') {
      mailboxes = [{ id: 'm1', address: 'ewa@example.com', usedBytes: 0, quotaBytes: 16 * 1024 ** 3 }];
      return Promise.resolve(options.create ?? Response.json(mailboxes[0]));
    }
    if (url === '/ustawienia/auth/logout') return Promise.resolve(Response.json({ location: '/bye' }));
    return Promise.resolve(
      options.overview ??
        Response.json({
          mailboxes,
          domains: ['example.com', 'example.net'],
          webmailUrl: 'https://mail.example.com',
          homeAccountUrl: 'https://home.example.com/konto',
        }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return { assign, fetchMock };
}

describe('mailbox manager', () => {
  it('checks the address while typing, creates the mailbox and links to mail', async () => {
    stubServer({ available: true });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(await screen.findByText(t.none)).toBeTruthy();
    const nameField = screen.getByLabelText(t.name);
    fireEvent.change(nameField, { target: { value: 'ewa' } });
    expect(screen.getByText(t.checking)).toBeTruthy();
    expect(await screen.findByText(`${t.available}: ewa@example.com`)).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(t.domain)[0]!, { target: { value: 'example.net' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    expect(await screen.findByRole('link', { name: t.openMail })).toBeTruthy();
    expect(screen.getByText('ewa@example.com', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText(/0\.00 GB \/ 16\.0 GB/)).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(t.newAlias), { target: { value: 'biuro' } });
    fireEvent.click(screen.getByRole('button', { name: t.addAlias }));
    expect(await screen.findByText('biuro')).toBeTruthy();
  });

  it('links account security to the Nexus account settings', async () => {
    stubServer({ available: true });
    render(<MailboxManager name="Ewa" locale="pl" />);
    const link = await screen.findByRole('link', { name: t.accountSettings });
    expect(link.getAttribute('href')).toBe('https://home.example.com/konto');
    expect(screen.getByRole('heading', { name: t.security })).toBeTruthy();
  });

  it('explains an unavailable address and keeps the button disabled', async () => {
    stubServer({ available: false });
    render(<MailboxManager name="Ewa" locale="en" />);
    await screen.findByText(messages('en').none);
    fireEvent.change(screen.getByLabelText(messages('en').name), { target: { value: 'admin' } });
    expect(await screen.findByText('Ten adres jest niedostępny.')).toBeTruthy();
    expect((screen.getByRole('button', { name: messages('en').create }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.change(screen.getByLabelText(messages('en').name), { target: { value: ' ' } });
    await waitFor(() => {
      expect(screen.queryByText('Ten adres jest niedostępny.')).toBeNull();
    });
  });

  it('shows failures, redirects without a session and signs out', async () => {
    const failing = stubServer({
      available: true,
      create: Response.json({ title: 'Mailbox limit reached' }, { status: 409 }),
      mailboxes: [
        { id: 'm0', address: 'old@example.com', usedBytes: 2 * 1024 ** 3, quotaBytes: 16 * 1024 ** 3 },
      ],
    });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@example.com');
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.submit(screen.getByRole('button', { name: t.create }).closest('form')!);
    expect(await screen.findByText(`${t.error}: Mailbox limit reached`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.signOut }));
    await waitFor(() => {
      expect(failing.assign).toHaveBeenCalledWith('/bye');
    });
    cleanup();

    const signedOut = stubServer({ overview: new Response(null, { status: 401 }) });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await waitFor(() => {
      expect(signedOut.assign).toHaveBeenCalledWith('/ustawienia/auth/login');
    });
    cleanup();

    stubServer({ overview: new Response('x', { status: 500 }) });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(await screen.findByText(`${t.error}: HTTP 500`)).toBeTruthy();
    cleanup();

    stubServer({});
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText(t.none);
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'x' } });
    await waitFor(() => {
      expect(screen.queryByText(t.checking)).toBeNull();
    });
  });

  it('picks the language from Accept-Language', () => {
    expect(localeFromLanguage('en-US')).toBe('en');
    expect(localeFromLanguage(undefined)).toBe('pl');
  });
});
