// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import { format, messages } from '../i18n/messages';
import { MailboxManager } from './mailbox-manager';
import { REDIRECT_DELAY_MS } from './redirect-notice';

const t = messages('pl');

const EXISTING = {
  id: 'm0',
  address: 'old@example.com',
  usedBytes: 2 * 1024 ** 3,
  quotaBytes: 16 * 1024 ** 3,
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function stubServer(
  options: {
    mailboxes?: unknown[];
    availability?: { available: boolean; reasonCode?: string | null } | 'failing';
    create?: Response;
    overview?: Response;
  } = {},
) {
  let mailboxes = options.mailboxes ?? [];
  const assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign });
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('/ustawienia/api/availability')) {
      const result = options.availability;
      if (result === undefined || result === 'failing')
        return Promise.resolve(new Response(null, { status: 500 }));
      return Promise.resolve(Response.json({ address: 'ewa@example.com', reasonCode: null, ...result }));
    }
    if (url === '/ustawienia/api/mailboxes' && init?.method === 'POST') {
      const created = { id: 'm1', address: 'ewa@example.com', usedBytes: 0, quotaBytes: 16 * 1024 ** 3 };
      mailboxes = [...mailboxes, created];
      return Promise.resolve(options.create ?? Response.json(created));
    }
    if (url === '/ustawienia/auth/logout') return Promise.resolve(Response.json({ location: '/bye' }));
    if (url === '/ustawienia/api/groups' || url === '/ustawienia/api/domains')
      return Promise.resolve(Response.json([]));
    return Promise.resolve(
      options.overview ??
        Response.json({
          mailboxes,
          domains: ['example.com', 'example.net'],
          webmailUrl: 'https://mail.example.com',
          homeSecurityUrl: 'https://home.example.com/konto#bezpieczenstwo',
        }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return { assign, fetchMock };
}

describe('first start', () => {
  it('welcomes a person without a mailbox, checks the address and goes to mail on its own', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { assign } = stubServer({ availability: { available: true } });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByRole('heading', { name: t.welcomeTitle })).toBeTruthy();
    expect(screen.queryByText(t.groups)).toBeNull();
    expect(screen.queryByText(t.domains)).toBeNull();

    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    expect(screen.getByText(t.checking)).toBeTruthy();
    expect(await screen.findByText(`${t.available}: ewa@example.com`)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.domain), { target: { value: 'example.net' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.click(screen.getByRole('button', { name: t.create }));

    expect(await screen.findByText(format(t, 'createdRedirect', { address: 'ewa@example.com' }))).toBeTruthy();
    expect(screen.getByRole('link', { name: t.openNow }).getAttribute('href')).toBe(
      'https://mail.example.com',
    );
    expect(assign).not.toHaveBeenCalled();
    // The notice mounted outside `act`: let its effect (the redirect timer) run before moving the clock.
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(REDIRECT_DELAY_MS);
    });
    expect(assign).toHaveBeenCalledWith('https://mail.example.com');
  });

  it('stays on the page when the person declines the automatic redirect', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { assign } = stubServer({ availability: { available: true } });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByRole('heading', { name: t.welcomeTitle });
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    fireEvent.click(await screen.findByRole('button', { name: t.stayHere }));
    expect(screen.getByRole('link', { name: t.openMail })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(REDIRECT_DELAY_MS * 2);
    });
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('mailbox manager', () => {
  it('lists mailboxes, creates another one without redirecting and edits aliases', async () => {
    const { assign } = stubServer({ mailboxes: [EXISTING], availability: { available: true } });
    render(<MailboxManager name="Ewa" locale="pl" />);
    expect(await screen.findByText('old@example.com')).toBeTruthy();
    expect(screen.getByText(/2,0 GB \/ 16 GB/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    expect(await screen.findByRole('link', { name: t.openMail })).toBeTruthy();
    expect(screen.getByText(`${t.created} ewa@example.com`)).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
    fireEvent.change(screen.getAllByLabelText(t.newAlias)[0]!, { target: { value: 'biuro' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.addAlias })[0]!);
    expect(await screen.findByText('biuro')).toBeTruthy();
  });

  it('links account security to the security section of the Nexus account settings', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" />);
    const link = await screen.findByRole('link', { name: new RegExp(t.accountSettings) });
    expect(link.getAttribute('href')).toBe('https://home.example.com/konto#bezpieczenstwo');
    expect(screen.getByRole('heading', { name: t.security })).toBeTruthy();
  });

  it.each([
    ['too-short', 'reasonTooShort'],
    ['too-long', 'reasonTooLong'],
    ['invalid-characters', 'reasonInvalidCharacters'],
    ['invalid-dots', 'reasonInvalidDots'],
    ['reserved', 'reasonReserved'],
    ['confusable', 'reasonConfusable'],
    ['numeric-only', 'reasonNumericOnly'],
    ['taken', 'reasonTaken'],
  ] as const)(
    'explains the refusal “%s” in the person’s words and keeps the button disabled',
    async (code, key) => {
      stubServer({ mailboxes: [EXISTING], availability: { available: false, reasonCode: code } });
      render(<MailboxManager name="Ewa" locale="pl" />);
      await screen.findByText('old@example.com');
      fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'admin' } });
      expect(await screen.findByText(t[key])).toBeTruthy();
      expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(true);
    },
  );

  it('explains an unknown refusal generally and clears the message when the field is emptied', async () => {
    stubServer({ mailboxes: [EXISTING], availability: { available: false, reasonCode: 'something-new' } });
    render(<MailboxManager name="Ewa" locale="en" />);
    await screen.findByText('old@example.com');
    fireEvent.change(screen.getByLabelText(messages('en').name), { target: { value: 'abc' } });
    expect(await screen.findByText(messages('en').problemAddressUnavailable)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(messages('en').name), { target: { value: ' ' } });
    await waitFor(() => {
      expect(screen.queryByText(messages('en').problemAddressUnavailable)).toBeNull();
    });
  });

  it('says so when the address cannot be checked', async () => {
    stubServer({ mailboxes: [EXISTING], availability: 'failing' });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@example.com');
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    expect(await screen.findByText(t.genericError)).toBeTruthy();
  });

  it('shows creation failures in plain words, redirects without a session and signs out', async () => {
    const failing = stubServer({
      availability: { available: true },
      create: Response.json({ type: 'https://x/problems/rate-limited', title: 'x' }, { status: 429 }),
      mailboxes: [EXISTING],
    });
    render(<MailboxManager name="Ewa" locale="pl" />);
    await screen.findByText('old@example.com');
    fireEvent.change(screen.getByLabelText(t.name), { target: { value: 'ewa' } });
    await screen.findByText(`${t.available}: ewa@example.com`);
    fireEvent.submit(screen.getByRole('button', { name: t.create }).closest('form')!);
    expect(await screen.findByText(t.problemRateLimited)).toBeTruthy();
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
    await screen.findByText('old@example.com');
    expect(screen.getByRole('heading', { level: 1, name: t.title })).toBeTruthy();
    expect(screen.getByText('Ewa')).toBeTruthy();
    expect(screen.getByLabelText(t.theme)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows the logo it is given next to the title', async () => {
    stubServer({ mailboxes: [EXISTING] });
    render(<MailboxManager name="Ewa" locale="pl" logo={<span data-testid="logo" />} />);
    await screen.findByText('old@example.com');
    expect(screen.getByTestId('logo')).toBeTruthy();
  });

  it('picks the language from Accept-Language', () => {
    expect(localeFromAcceptLanguage('en-US')).toBe('en');
    expect(localeFromAcceptLanguage(undefined)).toBe('pl');
  });
});
