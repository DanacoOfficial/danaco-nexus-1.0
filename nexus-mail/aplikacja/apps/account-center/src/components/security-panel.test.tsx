// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { SecurityPanel } from './security-panel';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface Server {
  totp: boolean;
  calls: string[];
  refuse?: string;
}

/** A stand-in for the BFF: keeps the second-factor state and answers like `/api/security`. */
function stubServer(server: Server) {
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    server.calls.push(`${method} ${url}`);
    if (server.refuse && url.includes(server.refuse))
      return Promise.resolve(Response.json({ title: 'Kod jest niepoprawny.' }, { status: 401 }));
    if (url === '/api/security/devices')
      return Promise.resolve(
        Response.json([
          {
            id: 'd1',
            userAgent: 'Firefox',
            ipAddress: '203.0.113.1',
            lastSeenAt: '2026-09-30T10:00:00Z',
            current: true,
          },
          {
            id: 'd 2',
            userAgent: 'Android',
            ipAddress: '203.0.113.2',
            lastSeenAt: '2026-09-29T10:00:00Z',
            current: false,
          },
        ]),
      );
    if (url === '/api/security')
      return Promise.resolve(
        Response.json({ totp: server.totp, passkeys: 1, backupCodesRemaining: 10, required: !server.totp }),
      );
    if (url.endsWith('step=begin-totp')) return Promise.resolve(Response.json({ secret: 'JBSWY3DP' }));
    if (url.endsWith('step=confirm-totp') || url.endsWith('step=backup-codes')) {
      server.totp = true;
      return Promise.resolve(Response.json({ backupCodes: ['aaaa-bbbb', 'cccc-dddd'] }));
    }
    if (url.endsWith('step=disable-totp')) {
      server.totp = false;
      return Promise.resolve(Response.json({ ok: true }));
    }
    if (method === 'DELETE') return Promise.resolve(Response.json({ ok: true }));
    return Promise.resolve(new Response('x', { status: 500 }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('security panel', () => {
  it('turns the authenticator on with a code, shows backup codes once and turns it off again', async () => {
    const server: Server = { totp: false, calls: [] };
    stubServer(server);
    render(<SecurityPanel t={t} locale="pl-PL" />);

    expect(await screen.findByText(`${t.twoFactorOff} ${t.twoFactorRequired}`)).toBeTruthy();
    expect(await screen.findByText(/Android · 203\.0\.113\.2/)).toBeTruthy();
    expect(screen.getByText(/\(to urządzenie\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.enableTotp }));
    expect((await screen.findByTestId('totp-secret')).textContent).toBe('JBSWY3DP');
    fireEvent.change(screen.getByLabelText(t.code), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: t.confirm }));
    expect(await screen.findByText('aaaa-bbbb')).toBeTruthy();
    expect(await screen.findByText(t.twoFactorOn)).toBeTruthy();
    expect(screen.getByText(`${t.backupCodesLeft}: 10 · ${t.passkeys}: 1`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.newBackupCodes }));
    await waitFor(() => {
      expect(server.calls).toContain('POST /api/security?step=backup-codes');
    });

    fireEvent.change(screen.getByLabelText(t.disableCode), { target: { value: 'aaaa-bbbb' } });
    fireEvent.click(screen.getByRole('button', { name: t.disableTotp }));
    expect(await screen.findByRole('button', { name: t.enableTotp })).toBeTruthy();
    expect(screen.queryByText('aaaa-bbbb')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: t.signOutDevice }));
    await waitFor(() => {
      expect(server.calls).toContain('DELETE /api/security/devices/d%202');
    });
  });

  it('shows the refusal of Nexus Accounts and a failed load', async () => {
    const server: Server = { totp: false, calls: [], refuse: 'confirm-totp' };
    stubServer(server);
    render(<SecurityPanel t={t} locale="pl-PL" />);
    fireEvent.click(await screen.findByRole('button', { name: t.enableTotp }));
    fireEvent.change(await screen.findByLabelText(t.code), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: t.confirm }));
    expect(await screen.findByText('Kod jest niepoprawny.')).toBeTruthy();
    cleanup();

    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => Promise.resolve(new Response('x', { status: 503 }))),
    );
    render(<SecurityPanel t={t} locale="pl-PL" />);
    expect(await screen.findByText('HTTP 503')).toBeTruthy();
  });
});
