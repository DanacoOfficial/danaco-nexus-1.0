// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/domain-wizard.test.tsx
// Responsibility:   Implements domain-wizard.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { DomainWizard } from './domain-wizard';

const t = messages('pl');

const WIZARD = {
  zoneFile: '@ IN TXT "nexus-verify=abc"',
  records: [
    {
      purpose: 'ownership',
      required: true,
      record: { type: 'TXT', name: 'firma.example.', ttl: 3600, text: 'nexus-verify=abc' },
    },
    {
      purpose: 'mail-routing',
      required: true,
      record: { type: 'MX', name: 'firma.example.', ttl: 3600, priority: 10, exchange: 'mail.example.com.' },
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('domain wizard', () => {
  it('adds a domain, shows grouped DNS records, verifies and deletes it', async () => {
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
                  name: 'firma.example.',
                  type: 'TXT',
                  required: true,
                  status: ready ? 'ok' : 'missing',
                  detail: 'record not published',
                },
              ],
            }),
          );
        }
        if (method === 'DELETE') {
          domains = domains.filter((domain) => !url.includes(domain.name));
          return Promise.resolve(Response.json({ deleted: true }));
        }
        return Promise.resolve(Response.json(WIZARD));
      }),
    );
    const onVerified = vi.fn();
    render(<DomainWizard t={t} locale="pl" onVerified={onVerified} />);
    expect(await screen.findByText('stara.example')).toBeTruthy();
    expect(screen.getByText(t.verified)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: 'firma.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
    expect(await screen.findByText(`${t.dnsIntro} firma.example`)).toBeTruthy();
    expect(screen.getByText(t.purposeOwnership)).toBeTruthy();
    expect(screen.getByText(t.purposeMailRouting)).toBeTruthy();
    expect(screen.getByText('nexus-verify=abc')).toBeTruthy();
    expect(screen.getByText('10 mail.example.com.')).toBeTruthy();
    expect(screen.getByText('@ IN TXT "nexus-verify=abc"')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.verify }));
    expect(await screen.findByText(t.checkMissing)).toBeTruthy();
    expect(screen.getByText(t.verifyNotReady)).toBeTruthy();
    expect(screen.queryByText('record not published')).toBeNull();
    expect(onVerified).not.toHaveBeenCalled();
    checksReady = true;
    fireEvent.click(screen.getByRole('button', { name: t.verify }));
    await waitFor(() => {
      expect(onVerified).toHaveBeenCalled();
    });
    expect(screen.getByText(t.verifyReady)).toBeTruthy();
    expect(screen.getByText(t.checkOk)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: `${t.deleteDomain} stara.example` }));
    expect(screen.getByRole('dialog', { name: t.confirmDomainTitle })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.deleteDomain }));
    await waitFor(() => {
      expect(screen.queryByText('stara.example')).toBeNull();
    });
  });

  it('lets the person back out of deleting a domain', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => Promise.resolve(Response.json([{ name: 'stara.example', verified: true }]))),
    );
    render(<DomainWizard t={t} locale="pl" onVerified={vi.fn()} />);
    await screen.findByText('stara.example');
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteDomain} stara.example` }));
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.getByText('stara.example')).toBeTruthy();
    expect(screen.getByRole('button', { name: `${t.deleteDomain} stara.example` })).toBeTruthy();
  });

  it('shows the empty state, and refusals in the person’s words', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((_input, init) =>
        Promise.resolve(
          init?.method === 'POST'
            ? Response.json({ type: 'https://x/problems/domain-limit', limit: 3 }, { status: 409 })
            : Response.json([]),
        ),
      ),
    );
    render(<DomainWizard t={t} locale="pl" onVerified={vi.fn()} />);
    expect(await screen.findByText(t.domainsEmpty)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: 'firma.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
    expect(await screen.findByText('Osiągnięto limit własnych domen (3).')).toBeTruthy();
  });

  it('shows the loading state until the list arrives and nothing when it cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => Promise.resolve(new Response('x', { status: 500 }))),
    );
    render(<DomainWizard t={t} locale="pl" onVerified={vi.fn()} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText(t.domainsEmpty)).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
