// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/domains-panel.test.tsx
// Responsibility:   Implements domains-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { confirmIn } from '../test-support/confirm';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import { DomainsPanel } from './domains-panel';

const t = messages('pl');

afterEach(cleanup);

function open(overrides: Overrides = {}) {
  const api = fakeClient(overrides);
  const onError = vi.fn();
  const onSaved = vi.fn();
  render(<DomainsPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
  return { api, onError, onSaved };
}

describe('domains', () => {
  it('lists the domains and says when there are none', async () => {
    open();
    expect(await screen.findByText('a.example')).toBeTruthy();
    expect(screen.getByText(t.verified)).toBeTruthy();
    expect(screen.getByText(t.unverified)).toBeTruthy();
    cleanup();
    open({ domains: vi.fn().mockResolvedValue([]) });
    expect(await screen.findByText(t.domainsEmpty)).toBeTruthy();
  });

  it('adds a domain and opens its DNS wizard', async () => {
    const { api } = open();
    await screen.findByText('a.example');
    expect((screen.getByRole('button', { name: t.addDomain }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: ' C.example ' } });
    fireEvent.click(screen.getByRole('button', { name: t.addDomain }));
    await waitFor(() => {
      expect(api.addDomain).toHaveBeenCalledWith(ORG, 'c.example');
    });
    await waitFor(() => {
      expect(api.domainDns).toHaveBeenCalledWith(ORG, 'c.example');
    });
  });

  it('retries a failed list', async () => {
    const domains = vi
      .fn()
      .mockRejectedValueOnce(new AdminError(502))
      .mockResolvedValue([{ name: 'a.example', organizationId: ORG, verified: true }]);
    const { onError } = open({ domains });
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    expect(await screen.findByText('a.example')).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('opens the groups of a verified domain only', async () => {
    const { api } = open();
    await screen.findByText('b.example');
    expect(screen.queryByRole('button', { name: `${t.groups} b.example` })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `${t.groups} a.example` }));
    expect(await screen.findByText('team@a.example')).toBeTruthy();
    expect(api.groups).toHaveBeenCalledWith(ORG, 'a.example');
  });
});

describe('DNS wizard', () => {
  async function wizard(overrides: Overrides = {}) {
    const opened = open(overrides);
    await screen.findByText('b.example');
    fireEvent.click(screen.getByRole('button', { name: `${t.dnsRecords} b.example` }));
    const section = await screen.findByRole('region', { name: `${t.dnsRecords} b.example` });
    await within(section).findByText(t.purposeOwnership);
    return { ...opened, section };
  }

  it('shows the records grouped by purpose with the record values and the zone file', async () => {
    const { section } = await wizard();
    expect(within(section).getByText(t.purposeMailRouting)).toBeTruthy();
    expect(within(section).getByText(t.purposeDmarc)).toBeTruthy();
    expect(within(section).getByText('10 mail.example.com.')).toBeTruthy();
    expect(within(section).getByText('v=DMARC1; p=none')).toBeTruthy();
    expect(within(section).getAllByText(t.recordRequired)).toHaveLength(2);
    expect(within(section).getByText(t.recordRecommended)).toBeTruthy();
    expect(within(section).getByText('@ IN TXT "nexus-mail-verification=abc"')).toBeTruthy();
  });

  it('copies a value to the clipboard', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    try {
      const { section } = await wizard();
      fireEvent.click(
        within(section).getAllByRole('button', { name: new RegExp(`${t.copy} ${t.recordValue}`) })[0]!,
      );
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('nexus-mail-verification=abc');
      });
      expect(await within(section).findByText(t.copied)).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('checks the records and explains what is missing, then reports a ready domain', async () => {
    const verifyDomain = vi
      .fn()
      .mockResolvedValueOnce({
        domain: 'b.example',
        ready: false,
        checks: [
          {
            name: 'b.example.',
            type: 'TXT',
            purpose: 'ownership',
            required: true,
            status: 'missing',
            detail: 'x',
          },
          {
            name: 'b.example.',
            type: 'MX',
            purpose: 'mail-routing',
            required: true,
            status: 'mismatch',
            detail: 'x',
          },
        ],
      })
      .mockResolvedValue({
        domain: 'b.example',
        ready: true,
        checks: [
          { name: 'b.example.', type: 'TXT', purpose: 'ownership', required: true, status: 'ok', detail: '' },
        ],
      });
    const { section, onSaved } = await wizard({ verifyDomain });
    fireEvent.click(within(section).getByRole('button', { name: t.domainCheck }));
    expect(await within(section).findByText(t.domainNotReady)).toBeTruthy();
    expect(within(section).getByText(t.checkMissing)).toBeTruthy();
    expect(within(section).getByText(t.checkMismatch)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    fireEvent.click(within(section).getByRole('button', { name: t.domainCheck }));
    expect(await within(section).findByText(t.domainReady)).toBeTruthy();
    expect(within(section).getByText(t.checkOk)).toBeTruthy();
    expect(onSaved).toHaveBeenCalled();
  });

  it('reports a failed check', async () => {
    const { section, onError } = await wizard({
      verifyDomain: vi.fn().mockRejectedValue(new AdminError(502)),
    });
    fireEvent.click(within(section).getByRole('button', { name: t.domainCheck }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect((within(section).getByRole('button', { name: t.domainCheck }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('starts a DKIM rotation and reloads the records', async () => {
    const { api, section } = await wizard();
    fireEvent.click(within(section).getByRole('button', { name: t.domainRotateDkim }));
    expect(await within(section).findByText(t.domainRotated)).toBeTruthy();
    expect(api.rotateDkim).toHaveBeenCalledWith(ORG, 'b.example');
    await waitFor(() => {
      expect(api.domainDns).toHaveBeenCalledTimes(2);
    });
  });

  it('reports a failed rotation', async () => {
    const { section, onError } = await wizard({ rotateDkim: vi.fn().mockRejectedValue(new AdminError(409)) });
    fireEvent.click(within(section).getByRole('button', { name: t.domainRotateDkim }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
  });

  it('asks to confirm before deleting a domain and closes the wizard afterwards', async () => {
    const { api, onSaved } = await wizard();
    fireEvent.click(screen.getByRole('button', { name: `${t.domainDelete} b.example` }));
    expect(screen.getByRole('dialog', { name: t.confirmDomainTitle })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(api.removeDomain).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `${t.domainDelete} b.example` }));
    confirmIn(t.domainDelete);
    await waitFor(() => {
      expect(api.removeDomain).toHaveBeenCalledWith(ORG, 'b.example');
    });
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: `${t.dnsRecords} b.example` })).toBeNull();
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('explains that a domain with mailboxes cannot be deleted, and reports other failures', async () => {
    const removeDomain = vi
      .fn()
      .mockRejectedValueOnce(new AdminError(409))
      .mockRejectedValue(new AdminError(502));
    const { onError } = await wizard({ removeDomain });
    fireEvent.click(screen.getByRole('button', { name: `${t.domainDelete} b.example` }));
    confirmIn(t.domainDelete);
    expect(await screen.findByText(t.domainInUse)).toBeTruthy();
    expect(onError).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `${t.domainDelete} b.example` }));
    confirmIn(t.domainDelete);
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
  });

  it('offers to retry when the records cannot be read', async () => {
    const domainDns = vi
      .fn()
      .mockRejectedValueOnce(new AdminError(502))
      .mockResolvedValue({ records: [], zoneFile: '' });
    open({ domainDns });
    await screen.findByText('b.example');
    fireEvent.click(screen.getByRole('button', { name: `${t.dnsRecords} b.example` }));
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(domainDns).toHaveBeenCalledTimes(2);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
