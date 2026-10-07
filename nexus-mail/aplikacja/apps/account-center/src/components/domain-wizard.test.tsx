// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { DomainWizard } from './domain-wizard';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('domain wizard', () => {
  it('adds a domain, shows its DNS records, verifies and deletes it', async () => {
    let domains = [{ name: 'stara.example', verified: true }];
    let checksReady = false;
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url === '/ustawienia/api/domains' && method === 'POST') {
          domains = [...domains, { name: 'firma.example', verified: false }];
          return Promise.resolve(Response.json({ name: 'firma.example', verified: false }));
        }
        if (url === '/ustawienia/api/domains') return Promise.resolve(Response.json(domains));
        if (url.endsWith('/verify')) {
          const ready = checksReady;
          if (ready) domains = domains.map((domain) => ({ ...domain, verified: true }));
          return Promise.resolve(
            Response.json({
              ready,
              checks: [
                {
                  name: 'ownership',
                  status: ready ? 'ok' : 'missing',
                  detail: ready ? null : 'TXT not found',
                },
              ],
            }),
          );
        }
        if (method === 'DELETE') {
          domains = domains.filter((domain) => !url.includes(domain.name));
          return Promise.resolve(Response.json({ deleted: true }));
        }
        return Promise.resolve(Response.json({ zoneFile: '@ IN TXT "nexus-verify=abc"' }));
      }),
    );
    const onVerified = vi.fn();
    render(<DomainWizard t={t} onVerified={onVerified} />);
    expect(await screen.findByText('stara.example')).toBeTruthy();
    expect(screen.getByText(t.verified)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: 'firma.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
    expect(await screen.findByText('@ IN TXT "nexus-verify=abc"')).toBeTruthy();
    expect(screen.getByText(`${t.dnsIntro} firma.example`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.verify }));
    expect(await screen.findByText('✗ ownership — TXT not found')).toBeTruthy();
    expect(onVerified).not.toHaveBeenCalled();
    checksReady = true;
    fireEvent.click(screen.getByRole('button', { name: t.verify }));
    await waitFor(() => {
      expect(onVerified).toHaveBeenCalled();
    });
    expect(screen.getByText('✓ ownership')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: t.dnsRecords })[0]!);
    expect(await screen.findByText(`${t.dnsIntro} stara.example`)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: t.deleteDomain })[0]!);
    await waitFor(() => {
      expect(screen.queryByText('stara.example')).toBeNull();
    });
  });

  it('reports refusals and shows nothing when the list cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((_input, init) =>
        Promise.resolve(
          init?.method === 'POST'
            ? Response.json({ title: 'Domain limit reached' }, { status: 409 })
            : new Response('x', { status: 500 }),
        ),
      ),
    );
    render(<DomainWizard t={t} onVerified={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
    expect(await screen.findByText('Domain limit reached')).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});
