// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type AdminApi, AdminClient, AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { AdminApp } from './admin-app';

const t = messages('pl');
const ORG = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';

function client(overrides: Partial<Record<keyof AdminApi, ReturnType<typeof vi.fn>>> = {}) {
  return {
    me: vi.fn().mockResolvedValue([{ subject: 'me', organizationId: ORG, role: 'owner' }]),
    organizations: vi.fn().mockResolvedValue([{ id: ORG, name: 'Acme' }]),
    createOrganization: vi.fn((name: string) => Promise.resolve({ id: 'new-org', name })),
    domains: vi.fn().mockResolvedValue([
      { name: 'a.example', organizationId: ORG, verified: true },
      { name: 'b.example', organizationId: ORG, verified: false },
    ]),
    addDomain: vi.fn().mockResolvedValue({ name: 'c.example', organizationId: ORG, verified: false }),
    users: vi.fn().mockResolvedValue([
      {
        id: 'u1',
        email: 'a@example.com',
        displayName: 'Anna',
        status: 'active',
        mailboxes: [{ id: 'm1', address: 'a@a.example' }],
      },
      { id: 'u2', email: 'b@example.com', displayName: 'Ben', status: 'disabled', mailboxes: [] },
      { id: 'u3', email: null, displayName: null, status: 'deleted', mailboxes: [] },
    ]),
    admins: vi.fn().mockResolvedValue([{ subject: 'helper', organizationId: ORG, role: 'helpdesk' }]),
    grant: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn().mockResolvedValue(undefined),
    audit: vi.fn().mockResolvedValue([
      {
        id: '2',
        at: '2026-09-30T09:00:00.000Z',
        actor: 'helper',
        role: 'helpdesk',
        operation: 'domains.write',
        target: 'x.example',
        outcome: 'denied',
        reason: 'operation',
      },
      {
        id: '1',
        at: '2026-09-30T08:00:00.000Z',
        actor: 'me',
        role: 'owner',
        operation: 'domains.read',
        target: null,
        outcome: 'allowed',
      },
    ]),
    groups: vi.fn().mockResolvedValue([{ id: 'l1', address: 'team@a.example', recipients: ['a@a.example'] }]),
    createGroup: vi.fn().mockResolvedValue({}),
    setGroupMembers: vi.fn().mockResolvedValue({}),
    deleteGroup: vi.fn().mockResolvedValue(undefined),
    mailboxes: vi.fn().mockResolvedValue([
      {
        id: 'm1',
        address: 'a@a.example',
        usedBytes: 1024 ** 3,
        quotaBytes: 15 * 1024 ** 3,
        suspended: false,
        legalHold: false,
        aliases: ['info@a.example'],
      },
      {
        id: 'm2',
        address: 'b@a.example',
        usedBytes: 0,
        quotaBytes: 1024 ** 3,
        suspended: true,
        legalHold: true,
        aliases: [],
      },
    ]),
    setAliases: vi.fn().mockResolvedValue({}),
    setLegalHold: vi.fn().mockResolvedValue({}),
    retention: vi.fn().mockResolvedValue({ retentionDays: null }),
    quarantine: vi.fn().mockResolvedValue({ messages: [], failed: 0 }),
    releaseQuarantined: vi.fn().mockResolvedValue(undefined),
    deleteQuarantined: vi.fn().mockResolvedValue(undefined),
    sharedMailboxes: vi.fn().mockResolvedValue([]),
    createSharedMailbox: vi.fn().mockResolvedValue(undefined),
    grantSharedMailbox: vi.fn().mockResolvedValue(undefined),
    revokeSharedMailbox: vi.fn().mockResolvedValue(undefined),
    deleteSharedMailbox: vi.fn().mockResolvedValue(undefined),
    setRetention: vi.fn((_organization: string, retentionDays: number | null) =>
      Promise.resolve({ retentionDays }),
    ),
    assistantPolicy: vi.fn().mockResolvedValue({ localOnly: false }),
    setAssistantPolicy: vi.fn((_organization: string, localOnly: boolean) => Promise.resolve({ localOnly })),
    setQuota: vi.fn().mockResolvedValue({}),
    setSuspended: vi.fn().mockResolvedValue({}),
    trace: vi.fn().mockResolvedValue([
      {
        at: '2026-09-30T10:00:00.000Z',
        event: 'delivered',
        queueId: 'q1',
        messageId: '<m1@x>',
        sender: 'ext@other.example',
        recipient: 'ewa@a.example',
        status: null,
      },
    ]),
    overview: vi.fn().mockResolvedValue({
      domains: { total: 2, verified: 1 },
      users: { total: 5, disabled: 2 },
      retention: { retentionDays: 90 },
      deniedLast24h: 3,
      services: { controlPlane: 'up', home: 'down' },
    }),
    ...overrides,
  } as Record<keyof AdminApi, ReturnType<typeof vi.fn>> & AdminApi;
}

afterEach(cleanup);

describe('AdminApp', () => {
  it('explains the lack of a role and a failed role lookup', async () => {
    render(
      <AdminApp email="x@example.com" locale="pl" client={client({ me: vi.fn().mockResolvedValue([]) })} />,
    );
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).toBe(t.noAccess);
    cleanup();
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        client={client({ me: vi.fn().mockRejectedValue(new Error('down')) })}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.noAccess);
  });

  it('opens on the overview of the organization', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    const domains = await screen.findByRole('region', { name: t.domains });
    expect(screen.getByRole('tab', { name: t.overview }).getAttribute('aria-selected')).toBe('true');
    expect(domains.textContent).toBe(`${t.domains}2 (1 ${t.overviewVerified})`);
    expect(screen.getByRole('region', { name: t.users }).textContent).toBe(
      `${t.users}5 (2 ${t.overviewDisabled})`,
    );
    const policy = screen.getByRole('region', { name: t.policy }).textContent;
    expect(policy).toBe(`${t.policy}retencja 90 dni`);
    expect(screen.getByRole('region', { name: t.overviewDenied }).textContent).toBe(`${t.overviewDenied}3`);
    const services = screen.getByRole('region', { name: t.services }).textContent;
    expect(services).toContain(`${t.serviceControlPlane}: ${t.serviceUp}`);
    expect(services).toContain(`${t.serviceHome}: ${t.serviceDown}`);
    expect(api.overview).toHaveBeenCalledWith(ORG);
    expect(api.domains).not.toHaveBeenCalled();
  });

  it('shows missing overview sections and a failed overview', async () => {
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        client={client({
          overview: vi.fn().mockResolvedValue({
            domains: null,
            users: null,
            retention: null,
            deniedLast24h: 0,
            services: { controlPlane: 'down', home: 'up' },
          }),
        })}
      />,
    );
    const domains = await screen.findByRole('region', { name: t.domains });
    expect(domains.textContent).toBe(`${t.domains}${t.unavailable}`);
    expect(screen.getByRole('region', { name: t.users }).textContent).toBe(`${t.users}${t.unavailable}`);
    expect(screen.getByRole('region', { name: t.policy }).textContent).toBe(`${t.policy}${t.unavailable}`);
    cleanup();
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        client={client({
          overview: vi.fn().mockResolvedValue({
            domains: { total: 0, verified: 0 },
            users: { total: 0, disabled: 0 },
            retention: { retentionDays: null },
            deniedLast24h: 0,
            services: { controlPlane: 'up', home: 'up' },
          }),
        })}
      />,
    );
    const policy = (await screen.findByRole('region', { name: t.policy })).textContent;
    expect(policy).toContain(t.overviewNoRetention);
    cleanup();
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        client={client({ overview: vi.fn().mockRejectedValue(new AdminError(403)) })}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.forbidden);
  });

  it('lists and adds domains of the organization', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.domains }));
    expect(await screen.findByText(`a.example — ${t.verified}`)).toBeTruthy();
    expect(screen.getByText(`b.example — ${t.unverified}`)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.domainName), { target: { value: ' c.example ' } });
    fireEvent.click(screen.getByText(t.addDomain));
    await waitFor(() => {
      expect(api.addDomain).toHaveBeenCalledWith(ORG, 'c.example');
    });
    await waitFor(() => {
      expect(api.domains).toHaveBeenCalledTimes(2);
    });
  });

  it('manages the groups of a domain', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.domains }));
    fireEvent.click(await screen.findByRole('button', { name: `${t.groups} a.example` }));
    // The unverified domain offers no groups: the mail server does not serve it yet.
    expect(screen.queryByRole('button', { name: `${t.groups} b.example` })).toBeNull();
    expect(await screen.findByText('team@a.example')).toBeTruthy();
    fireEvent.click(screen.getByText(t.saveMembers));
    await waitFor(() => {
      expect(api.setGroupMembers).toHaveBeenCalledWith(ORG, 'a.example', 'l1', ['a@a.example']);
    });
    fireEvent.change(screen.getByLabelText(`${t.members} team@a.example`), {
      target: { value: 'a@a.example, b@a.example' },
    });
    fireEvent.click(screen.getByText(t.saveMembers));
    await waitFor(() => {
      expect(api.setGroupMembers).toHaveBeenLastCalledWith(ORG, 'a.example', 'l1', [
        'a@a.example',
        'b@a.example',
      ]);
    });
    fireEvent.submit(screen.getByLabelText(t.groupName).closest('form')!);
    expect(api.createGroup).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: ' Sales ' } });
    fireEvent.change(screen.getByLabelText(t.members), { target: { value: 'x@a.example;y@a.example' } });
    fireEvent.click(screen.getByText(t.createGroup));
    await waitFor(() => {
      expect(api.createGroup).toHaveBeenCalledWith(ORG, 'a.example', 'sales', ['x@a.example', 'y@a.example']);
    });
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteGroup} team@a.example` }));
    await waitFor(() => {
      expect(api.deleteGroup).toHaveBeenCalledWith(ORG, 'a.example', 'l1');
    });
  });

  it('searches users and shows the state of their Nexus Home account and their mailboxes', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.users }));
    fireEvent.change(screen.getByLabelText(t.searchUsers), { target: { value: 'a' } });
    fireEvent.click(screen.getByText(t.search));
    expect(await screen.findByText(t.disabled)).toBeTruthy();
    expect(screen.getByText(t.deleted)).toBeTruthy();
    expect(screen.getByText('a@a.example')).toBeTruthy();
    expect(screen.getByRole('button', { name: `${t.mailboxes} u3` })).toBeTruthy();
    expect(api.users).toHaveBeenCalledWith(ORG, 'a');
  });

  it('shows a user’s mailboxes, sets a quota and stops or allows sending', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.users }));
    fireEvent.click(screen.getByText(t.search));
    fireEvent.click(await screen.findByRole('button', { name: `${t.mailboxes} a@example.com` }));
    expect(await screen.findByText('a@a.example — 1.00 / 15.0 GB')).toBeTruthy();
    expect(api.mailboxes).toHaveBeenCalledWith(ORG, 'u1');
    const field = screen.getByLabelText(`${t.quota} a@a.example`);
    fireEvent.submit(field.closest('form')!);
    expect(api.setQuota).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '20' } });
    fireEvent.submit(field.closest('form')!);
    await waitFor(() => {
      expect(api.setQuota).toHaveBeenCalledWith('m1', 20 * 1024 ** 3);
    });
    const aliasField = screen.getByLabelText(`${t.aliases} a@a.example`);
    fireEvent.submit(aliasField.closest('form')!);
    await waitFor(() => {
      expect(api.setAliases).toHaveBeenCalledWith('m1', ['info@a.example']);
    });
    fireEvent.change(aliasField, { target: { value: 'info@a.example, biuro@a.example' } });
    fireEvent.submit(aliasField.closest('form')!);
    await waitFor(() => {
      expect(api.setAliases).toHaveBeenLastCalledWith('m1', ['info@a.example', 'biuro@a.example']);
    });
    fireEvent.click(screen.getByText(t.legalHold));
    fireEvent.click(screen.getByText(t.releaseHold));
    await waitFor(() => {
      expect(api.setLegalHold).toHaveBeenCalledWith('m1', true);
      expect(api.setLegalHold).toHaveBeenCalledWith('m2', false);
    });
    fireEvent.click(screen.getByText(t.suspendSending));
    fireEvent.click(screen.getByText(t.resumeSending));
    await waitFor(() => {
      expect(api.setSuspended).toHaveBeenCalledWith('m1', true);
      expect(api.setSuspended).toHaveBeenCalledWith('m2', false);
    });
    cleanup();
    render(
      <AdminApp
        email="x@example.com"
        locale="pl"
        client={client({ mailboxes: vi.fn().mockResolvedValue([]) })}
      />,
    );
    fireEvent.click(await screen.findByRole('tab', { name: t.users }));
    fireEvent.click(screen.getByText(t.search));
    fireEvent.click(await screen.findByRole('button', { name: `${t.mailboxes} a@example.com` }));
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('grants and revokes roles', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.admins }));
    expect(await screen.findByText(`helper — ${t.roleHelpdesk}`)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: ' carol ' } });
    fireEvent.change(screen.getByLabelText(t.role), { target: { value: 'admin' } });
    fireEvent.click(screen.getByText(t.grant));
    await waitFor(() => {
      expect(api.grant).toHaveBeenCalledWith(ORG, 'carol', 'admin');
    });
    expect(await screen.findByText(t.saved)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${t.revoke} helper` }));
    await waitFor(() => {
      expect(api.revoke).toHaveBeenCalledWith(ORG, 'helper');
    });
  });

  it('shows the audit with refusals and their reasons', async () => {
    render(<AdminApp email="x@example.com" locale="pl" client={client()} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.audit }));
    expect(await screen.findByText(`${t.denied} — operation`)).toBeTruthy();
    expect(screen.getByText('domains.write (x.example)')).toBeTruthy();
    expect(screen.getByText('2026-09-30 09:00:00')).toBeTruthy();
  });

  it('searches the message trace and shows an empty result', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.trace }));
    fireEvent.click(screen.getByText(t.search));
    expect(api.trace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.traceSearch), { target: { value: 'ewa@a.example' } });
    fireEvent.click(screen.getByText(t.search));
    expect(await screen.findByText('ext@other.example')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
    expect(api.trace).toHaveBeenCalledWith(ORG, 'ewa@a.example');
    api.trace.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByText(t.search));
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('lists organizations by name and lets a platform owner create one', async () => {
    const api = client({
      me: vi.fn().mockResolvedValue([{ subject: 'me', organizationId: null, role: 'owner' }]),
    });
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    const name = await screen.findByLabelText(t.organizationName);
    const option = document.querySelector('#nm-organizations option');
    expect(option?.getAttribute('value')).toBe(ORG);
    expect(option?.getAttribute('label')).toBe('Acme');
    const create = screen.getByRole('button', { name: t.createOrganization });
    expect((create as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(name, { target: { value: ' Nowa ' } });
    fireEvent.click(create);
    expect((await screen.findByRole('alert')).textContent).toBe(t.saved);
    expect(api.createOrganization).toHaveBeenCalledWith('Nowa');
    expect((screen.getByLabelText(t.organization) as HTMLInputElement).value).toBe('new-org');
    api.createOrganization.mockRejectedValueOnce(new AdminError(403));
    fireEvent.change(name, { target: { value: 'Druga' } });
    fireEvent.click(create);
    expect((await screen.findByRole('alert')).textContent).toBe(t.forbidden);
  });

  it('offers no organization form to organization roles', async () => {
    render(<AdminApp email="x@example.com" locale="pl" client={client()} />);
    await screen.findByRole('region', { name: t.domains });
    expect(screen.queryByLabelText(t.organizationName)).toBeNull();
  });

  it('requires the local assistant model for the whole organization', async () => {
    const api = client();
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.policy }));
    const box = (await screen.findByLabelText(t.assistantLocalOnly)) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    fireEvent.click(screen.getByText(t.saveAssistantPolicy));
    await waitFor(() => {
      expect(api.setAssistantPolicy).toHaveBeenLastCalledWith(ORG, true);
    });
    expect(box.checked).toBe(true);
  });

  it('sets and clears the mail retention of the organization', async () => {
    const api = client({ retention: vi.fn().mockResolvedValue({ retentionDays: 90 }) });
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.policy }));
    const field = await screen.findByLabelText(t.retentionDays);
    expect((field as HTMLInputElement).value).toBe('90');
    fireEvent.change(field, { target: { value: '30' } });
    fireEvent.click(screen.getByText(t.saveRetention));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saved);
    expect(api.setRetention).toHaveBeenLastCalledWith(ORG, 30);
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.click(screen.getByText(t.saveRetention));
    await waitFor(() => {
      expect(api.setRetention).toHaveBeenLastCalledWith(ORG, null);
    });
    expect((field as HTMLInputElement).value).toBe('');
  });

  it('shows quarantined headers and releases or deletes a message', async () => {
    const message = {
      id: 'e1',
      mailboxId: 'm1',
      mailbox: 'a@a.example',
      from: 'spam@bad.example',
      subject: 'Win',
      receivedAt: '2026-09-30T10:00:00Z',
      spamScore: 8.5,
    };
    const api = client({
      quarantine: vi
        .fn()
        .mockResolvedValueOnce({
          messages: [message, { ...message, id: 'e2', from: '', subject: '', spamScore: null }],
          failed: 1,
        })
        .mockResolvedValue({ messages: [], failed: 0 }),
      releaseQuarantined: vi.fn().mockResolvedValue(undefined),
      deleteQuarantined: vi.fn().mockRejectedValue(new AdminError(409)),
    });
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.quarantine }));
    expect(await screen.findByText('spam@bad.example')).toBeTruthy();
    expect(screen.getByText('8.5')).toBeTruthy();
    expect(screen.getByText(t.quarantinePartial.replace('{n}', '1'))).toBeTruthy();
    fireEvent.click(screen.getAllByText(t.quarantineDelete)[1]!);
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    expect(api.deleteQuarantined).toHaveBeenCalledWith(ORG, 'm1', 'e2');
    fireEvent.click(screen.getAllByText(t.quarantineRelease)[0]!);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.saved);
    });
    expect(api.releaseQuarantined).toHaveBeenCalledWith(ORG, 'm1', 'e1');
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('creates shared mailboxes, gives and removes access and deletes them', async () => {
    const mailbox = {
      id: 's1',
      address: 'biuro@a.example',
      domain: 'a.example',
      legalHold: false,
      members: [{ mailboxId: 'm1', address: 'ann@a.example', rights: 'read-send' as const }],
    };
    const api = client({
      sharedMailboxes: vi
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValue([mailbox, { ...mailbox, id: 's2', address: 'kontakt@a.example', members: [] }]),
      grantSharedMailbox: vi.fn().mockRejectedValueOnce(new AdminError(403)).mockResolvedValue(mailbox),
    });
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.shared }));
    expect(await screen.findByText(t.empty)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.sharedLocalPart), { target: { value: ' Biuro ' } });
    fireEvent.change(screen.getByLabelText(t.sharedDomain), { target: { value: 'A.example' } });
    fireEvent.click(screen.getByText(t.sharedCreate));
    await waitFor(() => {
      expect(api.createSharedMailbox).toHaveBeenCalledWith(ORG, { localPart: 'biuro', domain: 'a.example' });
    });
    const section = await screen.findByRole('region', { name: 'biuro@a.example' });
    expect((screen.getByLabelText(t.sharedLocalPart) as HTMLInputElement).value).toBe('');
    expect(within(section).getByText(t.sharedReadSend, { selector: 'span' })).toBeTruthy();
    expect(screen.getByText(t.sharedNoMembers)).toBeTruthy();
    fireEvent.change(within(section).getByLabelText(t.sharedMember), { target: { value: 'Bob@a.example' } });
    fireEvent.change(within(section).getByLabelText(t.sharedRights), { target: { value: 'read-send' } });
    fireEvent.click(within(section).getByText(t.sharedGrant));
    expect((await screen.findByRole('alert')).textContent).toBe(t.forbidden);
    expect(api.grantSharedMailbox).toHaveBeenCalledWith(ORG, 's1', 'bob@a.example', 'read-send');
    fireEvent.click(within(section).getByText(t.sharedGrant));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.saved);
    });
    expect((within(section).getByLabelText(t.sharedMember) as HTMLInputElement).value).toBe('');
    fireEvent.click(within(section).getByRole('button', { name: `${t.sharedRevoke} ann@a.example` }));
    await waitFor(() => {
      expect(api.revokeSharedMailbox).toHaveBeenCalledWith(ORG, 's1', 'm1');
    });
    fireEvent.click(within(section).getByText(t.sharedDelete));
    await waitFor(() => {
      expect(api.deleteSharedMailbox).toHaveBeenCalledWith(ORG, 's1');
    });
  });

  it('explains refused and failed operations', async () => {
    const api = client({
      addDomain: vi.fn().mockRejectedValue(new AdminError(403)),
      audit: vi.fn().mockRejectedValue(new AdminError(502)),
    });
    render(<AdminApp email="x@example.com" locale="pl" client={api} />);
    fireEvent.click(await screen.findByRole('tab', { name: t.domains }));
    fireEvent.change(await screen.findByLabelText(t.domainName), { target: { value: 'x.example' } });
    fireEvent.click(screen.getByText(t.addDomain));
    expect((await screen.findByRole('alert')).textContent).toBe(t.forbidden);
    fireEvent.click(screen.getByRole('tab', { name: t.audit }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
  });

  it('lets a platform operator choose the organization', async () => {
    const api = client({
      me: vi.fn().mockResolvedValue([{ subject: 'op', organizationId: null, role: 'auditor' }]),
    });
    render(<AdminApp email="op@example.com" locale="en" client={api} />);
    const field = await screen.findByLabelText(messages('en').organization);
    expect(screen.queryByRole('tabpanel')).toBeNull();
    fireEvent.change(field, { target: { value: ORG } });
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalledWith(ORG);
    });
    fireEvent.change(field, { target: { value: ' ' } });
    expect(screen.queryByRole('tabpanel')).toBeNull();
  });
});

describe('AdminClient', () => {
  it('calls the portal BFF with the CSRF marker and reports failures', async () => {
    const fetchImpl = vi.fn((url: string, init: RequestInit) => {
      if (url.includes('forbidden')) return Promise.resolve(new Response(null, { status: 403 }));
      return Promise.resolve(Response.json(init.method === 'GET' ? { roles: [], url } : { ok: true }));
    });
    const api = new AdminClient(fetchImpl as unknown as typeof fetch);
    expect(await api.me()).toEqual([]);
    await api.organizations();
    await api.createOrganization('Acme');
    await api.domains(ORG);
    await api.addDomain(ORG, 'a.example');
    await api.users(ORG, 'a b');
    await api.admins(ORG);
    await api.grant(ORG, 'x/y', 'auditor');
    await api.revoke(ORG, 'x');
    await api.audit(ORG);
    await api.groups(ORG, 'a.example');
    await api.createGroup(ORG, 'a.example', 'sales', []);
    await api.setGroupMembers(ORG, 'a.example', 'l 1', []);
    await api.deleteGroup(ORG, 'a.example', 'l1');
    await api.mailboxes(ORG, 'u1');
    await api.setQuota('m 1', 5);
    await api.setSuspended('m1', true);
    await api.setAliases('m1', []);
    await api.setLegalHold('m1', true);
    await api.retention(ORG);
    await api.setRetention(ORG, 30);
    await api.assistantPolicy(ORG);
    await api.setAssistantPolicy(ORG, true);
    await api.overview(ORG);
    await api.quarantine(ORG);
    await api.releaseQuarantined(ORG, 'm 1', 'e1');
    await api.deleteQuarantined(ORG, 'm1', 'e/1');
    await api.sharedMailboxes(ORG);
    await api.createSharedMailbox(ORG, { localPart: 'biuro', domain: 'a.example' });
    await api.grantSharedMailbox(ORG, 's 1', 'ann@a.example', 'read');
    await api.revokeSharedMailbox(ORG, 's1', 'm/1');
    await api.deleteSharedMailbox(ORG, 's1');
    await api.trace(ORG, ' ewa@a.example ');
    await api.trace(ORG, '<m1@x>');
    const calls = fetchImpl.mock.calls.map(([url, init]) => `${init.method} ${url}`);
    expect(calls).toEqual([
      'GET /admin/api/admin/me',
      'GET /admin/api/admin/organizations',
      'POST /admin/api/admin/organizations',
      `GET /admin/api/admin/organizations/${ORG}/domains`,
      `POST /admin/api/admin/organizations/${ORG}/domains`,
      `GET /admin/api/admin/organizations/${ORG}/users?query=a%20b`,
      `GET /admin/api/admin/organizations/${ORG}/admins`,
      `PUT /admin/api/admin/organizations/${ORG}/admins/x%2Fy`,
      `DELETE /admin/api/admin/organizations/${ORG}/admins/x`,
      `GET /admin/api/admin/organizations/${ORG}/audit?limit=100`,
      `GET /admin/api/admin/organizations/${ORG}/domains/a.example/lists`,
      `POST /admin/api/admin/organizations/${ORG}/domains/a.example/lists`,
      `PUT /admin/api/admin/organizations/${ORG}/domains/a.example/lists/l%201/recipients`,
      `DELETE /admin/api/admin/organizations/${ORG}/domains/a.example/lists/l1`,
      `GET /admin/api/admin/organizations/${ORG}/users/u1/mailboxes`,
      'PUT /admin/api/admin/mailboxes/m%201/quota',
      'PUT /admin/api/admin/mailboxes/m1/suspended',
      'PUT /admin/api/admin/mailboxes/m1/aliases',
      'PUT /admin/api/admin/mailboxes/m1/legal-hold',
      `GET /admin/api/admin/organizations/${ORG}/retention`,
      `PUT /admin/api/admin/organizations/${ORG}/retention`,
      `GET /admin/api/admin/organizations/${ORG}/assistant-policy`,
      `PUT /admin/api/admin/organizations/${ORG}/assistant-policy`,
      `GET /admin/api/admin/organizations/${ORG}/overview`,
      `GET /admin/api/admin/organizations/${ORG}/quarantine?limit=100`,
      `POST /admin/api/admin/organizations/${ORG}/quarantine/m%201/e1/release`,
      `DELETE /admin/api/admin/organizations/${ORG}/quarantine/m1/e%2F1`,
      `GET /admin/api/admin/organizations/${ORG}/shared-mailboxes`,
      `POST /admin/api/admin/organizations/${ORG}/shared-mailboxes`,
      `PUT /admin/api/admin/organizations/${ORG}/shared-mailboxes/s%201/members`,
      `DELETE /admin/api/admin/organizations/${ORG}/shared-mailboxes/s1/members/m%2F1`,
      `DELETE /admin/api/admin/organizations/${ORG}/shared-mailboxes/s1`,
      `GET /admin/api/admin/organizations/${ORG}/trace?address=ewa%40a.example`,
      `GET /admin/api/admin/organizations/${ORG}/trace?messageId=%3Cm1%40x%3E`,
    ]);
    expect(new Headers(fetchImpl.mock.calls[4]?.[1].headers).get('x-requested-with')).toBe('nexus');
    const error: unknown = await api.domains('forbidden').catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(AdminError);
    expect((error as AdminError).forbidden).toBe(true);
    expect(new AdminError(500).forbidden).toBe(false);
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(Response.json({ roles: [] }));
    try {
      expect(await new AdminClient().me()).toEqual([]);
    } finally {
      globalThis.fetch = original;
    }
  });
});
