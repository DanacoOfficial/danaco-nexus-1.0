import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalDenied, PortalNotFound, PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { memoryDatabase } from './test-support/database.js';
import { type ControlPlaneClient, type HomeClient, UpstreamError, type UserProfile } from './upstream.js';

const ORG_A = 'org-a';
const ORG_B = 'org-b';

const user = (id: string, status: UserProfile['status'] = 'active'): UserProfile => ({
  id,
  email: `${id}@example.com`,
  displayName: id,
  status,
});

let roles: RoleStore;
let audit: AuditStore;
let controlPlane: {
  organizations: ReturnType<typeof vi.fn>;
  members: ReturnType<typeof vi.fn>;
  domains: ReturnType<typeof vi.fn>;
  createDomain: ReturnType<typeof vi.fn>;
  upsertOrganization: ReturnType<typeof vi.fn>;
  trace: ReturnType<typeof vi.fn>;
  mailboxesOf: ReturnType<typeof vi.fn>;
  mailbox: ReturnType<typeof vi.fn>;
  setQuota: ReturnType<typeof vi.fn>;
  setSuspended: ReturnType<typeof vi.fn>;
  setAliases: ReturnType<typeof vi.fn>;
  setLegalHold: ReturnType<typeof vi.fn>;
  domain: ReturnType<typeof vi.fn>;
  lists: ReturnType<typeof vi.fn>;
  createList: ReturnType<typeof vi.fn>;
  setListRecipients: ReturnType<typeof vi.fn>;
  deleteList: ReturnType<typeof vi.fn>;
  retention: ReturnType<typeof vi.fn>;
  setRetention: ReturnType<typeof vi.fn>;
  assistantPolicy: ReturnType<typeof vi.fn>;
  setAssistantPolicy: ReturnType<typeof vi.fn>;
  live: ReturnType<typeof vi.fn>;
  quarantine: ReturnType<typeof vi.fn>;
  releaseQuarantined: ReturnType<typeof vi.fn>;
  deleteQuarantined: ReturnType<typeof vi.fn>;
  sharedMailboxes: ReturnType<typeof vi.fn>;
  createSharedMailbox: ReturnType<typeof vi.fn>;
  grantSharedMailbox: ReturnType<typeof vi.fn>;
  revokeSharedMailbox: ReturnType<typeof vi.fn>;
  deleteSharedMailbox: ReturnType<typeof vi.fn>;
};
const shared = {
  id: 's1',
  address: 'biuro@a.example',
  domain: 'a.example',
  legalHold: false,
  members: [{ mailboxId: 'm1', address: 'alice@a.example', rights: 'read' }],
};
let home: { user: ReturnType<typeof vi.fn>; live: ReturnType<typeof vi.fn> };
let portal: PortalService;

beforeEach(async () => {
  const db = await memoryDatabase();
  roles = new RoleStore(db);
  audit = new AuditStore(db);
  controlPlane = {
    organizations: vi.fn().mockResolvedValue([
      { id: ORG_A, name: 'Org A' },
      { id: ORG_B, name: 'Org B' },
    ]),
    members: vi.fn((organizationId: string) =>
      Promise.resolve(
        organizationId === ORG_A
          ? [
              { subject: 'alice', mailboxes: [{ id: 'm-alice', address: 'alice@a.example' }] },
              { subject: 'carol', mailboxes: [{ id: 'm-carol', address: 'biuro.carol@a.example' }] },
            ]
          : [{ subject: 'bob', mailboxes: [{ id: 'm-bob', address: 'bob@b.example' }] }],
      ),
    ),
    domains: vi.fn().mockResolvedValue([
      { name: 'a.example', kind: 'custom', organizationId: ORG_A, verified: true },
      { name: 'b.example', kind: 'custom', organizationId: ORG_B, verified: true },
    ]),
    createDomain: vi.fn((name: string, organizationId: string) =>
      Promise.resolve({ name, kind: 'custom', organizationId, verified: false }),
    ),
    upsertOrganization: vi.fn().mockResolvedValue(undefined),
    domain: vi.fn((name: string) =>
      Promise.resolve({
        name,
        kind: 'custom',
        organizationId: name === 'b.example' ? ORG_B : ORG_A,
        verified: true,
      }),
    ),
    lists: vi
      .fn()
      .mockResolvedValue([{ id: 'l1', address: 'team@a.example', recipients: [], description: null }]),
    createList: vi.fn((domain: string, localPart: string, recipients: string[]) =>
      Promise.resolve({ id: 'l2', address: `${localPart}@${domain}`, recipients, description: null }),
    ),
    setListRecipients: vi.fn((_domain: string, id: string, recipients: string[]) =>
      Promise.resolve({ id, address: 'team@a.example', recipients, description: null }),
    ),
    deleteList: vi.fn().mockResolvedValue(undefined),
    retention: vi.fn().mockResolvedValue({ retentionDays: 90 }),
    setRetention: vi.fn((_id: string, retentionDays: number | null) => Promise.resolve({ retentionDays })),
    assistantPolicy: vi.fn().mockResolvedValue({ localOnly: true }),
    setAssistantPolicy: vi.fn((_id: string, localOnly: boolean) => Promise.resolve({ localOnly })),
    live: vi.fn().mockResolvedValue('up'),
    quarantine: vi.fn().mockResolvedValue({ messages: [], failed: 0 }),
    releaseQuarantined: vi.fn().mockResolvedValue(undefined),
    deleteQuarantined: vi.fn().mockResolvedValue(undefined),
    sharedMailboxes: vi.fn().mockResolvedValue([shared]),
    createSharedMailbox: vi.fn().mockResolvedValue(shared),
    grantSharedMailbox: vi.fn().mockResolvedValue(shared),
    revokeSharedMailbox: vi.fn().mockResolvedValue(undefined),
    deleteSharedMailbox: vi.fn().mockResolvedValue(undefined),
    mailboxesOf: vi.fn((owner: string) =>
      Promise.resolve([mailbox('m1', owner), { ...mailbox('m2', owner), domain: 'b.example' }]),
    ),
    mailbox: vi.fn((id: string) =>
      Promise.resolve(
        id === 'system'
          ? mailbox(id, null)
          : id === 'm-bob'
            ? { ...mailbox(id, 'bob'), domain: 'b.example' }
            : mailbox(id, 'alice'),
      ),
    ),
    setQuota: vi.fn((id: string, quotaBytes: number) =>
      Promise.resolve({ ...mailbox(id, 'alice'), quotaBytes }),
    ),
    setLegalHold: vi.fn((id: string, legalHold: boolean) =>
      Promise.resolve({ ...mailbox(id, 'alice'), legalHold }),
    ),
    setAliases: vi.fn((id: string, aliases: string[]) =>
      Promise.resolve({ ...mailbox(id, 'alice'), aliases }),
    ),
    setSuspended: vi.fn((id: string, enabled: boolean) =>
      Promise.resolve({ ...mailbox(id, 'alice'), suspended: enabled }),
    ),
    trace: vi
      .fn()
      .mockResolvedValue([
        event('delivered', 'ext@other.example', 'Ewa@A.example'),
        event('received', 'x@b.example', 'y@b.example'),
        event('queued', 'anna@a.example', null),
        event('rejected', null, null),
      ]),
  };
  const directory: Record<string, UserProfile> = {
    alice: user('alice'),
    bob: user('bob'),
    carol: user('carol', 'disabled'),
  };
  home = {
    user: vi.fn((id: string) => Promise.resolve(directory[id])),
    live: vi.fn().mockResolvedValue('up'),
  };
  portal = new PortalService(
    roles,
    audit,
    controlPlane as unknown as ControlPlaneClient,
    home as unknown as HomeClient,
    ['root'],
  );
  await roles.grant({ subject: 'owner-a', organizationId: ORG_A, role: 'owner' }, null);
  await roles.grant({ subject: 'admin-a', organizationId: ORG_A, role: 'admin' }, null);
  await roles.grant({ subject: 'helpdesk-a', organizationId: ORG_A, role: 'helpdesk' }, null);
  await roles.grant({ subject: 'auditor-a', organizationId: ORG_A, role: 'auditor' }, null);
  await roles.grant({ subject: 'admin-b', organizationId: ORG_B, role: 'admin' }, null);
});

function mailbox(id: string, ownerSubject: string | null) {
  return {
    id,
    address: `${id}@a.example`,
    domain: 'a.example',
    ownerSubject,
    usedBytes: 0,
    quotaBytes: 1,
    suspended: false,
    legalHold: false,
    aliases: [],
  };
}

describe('PortalService overview', () => {
  it('summarizes domains, users, retention, refusals and services of the organization', async () => {
    controlPlane.domains.mockResolvedValueOnce([
      { name: 'a.example', kind: 'custom', organizationId: ORG_A, verified: true },
      { name: 'a2.example', kind: 'custom', organizationId: ORG_A, verified: false },
      { name: 'b.example', kind: 'custom', organizationId: ORG_B, verified: true },
    ]);
    await expect(portal.setRetention('helpdesk-a', ORG_A, 30)).rejects.toThrow('denied');
    await expect(portal.setRetention('helpdesk-a', ORG_B, 30)).rejects.toThrow('denied');
    expect(await portal.overview('auditor-a', ORG_A)).toEqual({
      domains: { total: 2, verified: 1 },
      users: { total: 2, disabled: 1 },
      retention: { retentionDays: 90 },
      deniedLast24h: 1,
      services: { controlPlane: 'up', home: 'up' },
    });
  });

  it('keeps the summary when a service fails and reports the service down', async () => {
    controlPlane.domains.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    controlPlane.retention.mockRejectedValueOnce(new UpstreamError('control-plane', 404));
    controlPlane.live.mockResolvedValueOnce('down');
    home.user.mockRejectedValueOnce(new UpstreamError('home', 502));
    home.live.mockResolvedValueOnce('down');
    expect(await portal.overview('helpdesk-a', ORG_A)).toEqual({
      domains: null,
      users: null,
      retention: { retentionDays: null },
      deniedLast24h: 0,
      services: { controlPlane: 'down', home: 'down' },
    });
    controlPlane.retention.mockRejectedValueOnce(new Error('connection refused'));
    controlPlane.members.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    expect(await portal.overview('admin-a', ORG_A)).toMatchObject({ retention: null, users: null });
  });

  it('refuses a stranger to the organization', async () => {
    await expect(portal.overview('admin-b', ORG_A)).rejects.toThrow('denied');
    expect(controlPlane.live).not.toHaveBeenCalled();
  });
});

describe('PortalService assistant policy', () => {
  it('reads and changes the local-model requirement of the organization', async () => {
    expect(await portal.assistantPolicy('auditor-a', ORG_A)).toEqual({ localOnly: true });
    expect(await portal.setAssistantPolicy('owner-a', ORG_A, false)).toEqual({ localOnly: false });
    expect(controlPlane.setAssistantPolicy).toHaveBeenCalledWith(ORG_A, false);
  });

  it('treats an organization unknown to the control plane as unrestricted and passes other failures on', async () => {
    controlPlane.assistantPolicy.mockRejectedValueOnce(new UpstreamError('control-plane', 404));
    expect(await portal.assistantPolicy('admin-a', ORG_A)).toEqual({ localOnly: false });
    controlPlane.assistantPolicy.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    await expect(portal.assistantPolicy('admin-a', ORG_A)).rejects.toThrow('502');
  });

  it('refuses helpdesk changes, other organizations and unknown organizations', async () => {
    await expect(portal.setAssistantPolicy('helpdesk-a', ORG_A, true)).rejects.toThrow('denied');
    await expect(portal.assistantPolicy('admin-b', ORG_A)).rejects.toThrow('denied');
    controlPlane.organizations.mockResolvedValueOnce([]);
    await expect(portal.setAssistantPolicy('admin-a', ORG_A, true)).rejects.toThrow('not found');
    expect(controlPlane.setAssistantPolicy).not.toHaveBeenCalled();
  });
});

describe('PortalService retention', () => {
  it('reads and changes the mail retention of the organization', async () => {
    expect(await portal.retention('auditor-a', ORG_A)).toEqual({ retentionDays: 90 });
    expect(controlPlane.retention).toHaveBeenCalledWith(ORG_A);
    expect(await portal.setRetention('owner-a', ORG_A, 30)).toEqual({ retentionDays: 30 });
    expect(controlPlane.upsertOrganization).not.toHaveBeenCalled();
    expect(controlPlane.setRetention).toHaveBeenCalledWith(ORG_A, 30);
    expect(await portal.setRetention('admin-a', ORG_A, null)).toEqual({ retentionDays: null });
  });

  it('treats an organization unknown to the control plane as without a limit', async () => {
    controlPlane.retention.mockRejectedValueOnce(new UpstreamError('control-plane', 404));
    expect(await portal.retention('admin-a', ORG_A)).toEqual({ retentionDays: null });
    controlPlane.retention.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    await expect(portal.retention('admin-a', ORG_A)).rejects.toThrow('502');
  });

  it('refuses helpdesk changes, other organizations and unknown organizations', async () => {
    await expect(portal.setRetention('helpdesk-a', ORG_A, 30)).rejects.toThrow('denied');
    await expect(portal.retention('admin-b', ORG_A)).rejects.toThrow('denied');
    controlPlane.organizations.mockResolvedValueOnce([]);
    await expect(portal.setRetention('admin-a', ORG_A, 30)).rejects.toThrow('not found');
    expect(controlPlane.setRetention).not.toHaveBeenCalled();
  });
});

describe('PortalService quarantine', () => {
  it('lets auditors read, helpdesk release and only admins delete', async () => {
    expect(await portal.quarantine('auditor-a', ORG_A, 50)).toEqual({ messages: [], failed: 0 });
    expect(controlPlane.quarantine).toHaveBeenCalledWith(ORG_A, 50);
    await portal.releaseQuarantined('helpdesk-a', ORG_A, 'm1', 'e1');
    expect(controlPlane.releaseQuarantined).toHaveBeenCalledWith(ORG_A, 'm1', 'e1');
    await expect(portal.releaseQuarantined('auditor-a', ORG_A, 'm1', 'e1')).rejects.toThrow('denied');
    await expect(portal.deleteQuarantined('helpdesk-a', ORG_A, 'm1', 'e1')).rejects.toThrow('denied');
    expect(controlPlane.deleteQuarantined).not.toHaveBeenCalled();
    await portal.deleteQuarantined('admin-a', ORG_A, 'm1', 'e1');
    expect(controlPlane.deleteQuarantined).toHaveBeenCalledWith(ORG_A, 'm1', 'e1');
    await expect(portal.quarantine('admin-b', ORG_A, 50)).rejects.toThrow('denied');
  });

  it('treats an organization unknown to the control plane as having an empty quarantine', async () => {
    controlPlane.quarantine.mockRejectedValueOnce(new UpstreamError('control-plane', 404));
    expect(await portal.quarantine('admin-a', ORG_A, 10)).toEqual({ messages: [], failed: 0 });
    controlPlane.quarantine.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    await expect(portal.quarantine('admin-a', ORG_A, 10)).rejects.toThrow('502');
  });
});

describe('PortalService shared mailboxes', () => {
  it('lets auditors and helpdesk read, and only admins and owners change them', async () => {
    expect(await portal.sharedMailboxes('auditor-a', ORG_A)).toEqual([shared]);
    expect(await portal.sharedMailboxes('helpdesk-a', ORG_A)).toEqual([shared]);
    expect(controlPlane.sharedMailboxes).toHaveBeenCalledWith(ORG_A);
    expect(
      await portal.createSharedMailbox('admin-a', ORG_A, { localPart: 'biuro', domain: 'a.example' }),
    ).toEqual(shared);
    expect(controlPlane.createSharedMailbox).toHaveBeenCalledWith(ORG_A, {
      localPart: 'biuro',
      domain: 'a.example',
    });
    await portal.grantSharedMailbox('owner-a', ORG_A, 's1', 'alice@a.example', 'read-send');
    expect(controlPlane.grantSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1', 'alice@a.example', 'read-send');
    await portal.revokeSharedMailbox('admin-a', ORG_A, 's1', 'm1');
    expect(controlPlane.revokeSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1', 'm1');
    await portal.deleteSharedMailbox('admin-a', ORG_A, 's1');
    expect(controlPlane.deleteSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1');
  });

  it('refuses escalation: helpdesk, auditors and other organizations change nothing', async () => {
    for (const subject of ['helpdesk-a', 'auditor-a', 'admin-b', 'nobody']) {
      await expect(
        portal.createSharedMailbox(subject, ORG_A, { localPart: 'biuro', domain: 'a.example' }),
      ).rejects.toBeInstanceOf(PortalDenied);
      await expect(
        portal.grantSharedMailbox(subject, ORG_A, 's1', 'x@a.example', 'read'),
      ).rejects.toBeInstanceOf(PortalDenied);
      await expect(portal.revokeSharedMailbox(subject, ORG_A, 's1', 'm1')).rejects.toBeInstanceOf(
        PortalDenied,
      );
      await expect(portal.deleteSharedMailbox(subject, ORG_A, 's1')).rejects.toBeInstanceOf(PortalDenied);
    }
    await expect(portal.sharedMailboxes('admin-b', ORG_A)).rejects.toBeInstanceOf(PortalDenied);
    expect(controlPlane.createSharedMailbox).not.toHaveBeenCalled();
    expect(controlPlane.grantSharedMailbox).not.toHaveBeenCalled();
    expect(controlPlane.revokeSharedMailbox).not.toHaveBeenCalled();
    expect(controlPlane.deleteSharedMailbox).not.toHaveBeenCalled();
    const denied = (await audit.list(ORG_A, 100)).filter(
      (entry) => entry.operation === 'shared.write' && entry.outcome === 'denied',
    );
    expect(denied).toHaveLength(16);
  });

  it('treats an organization unknown to the control plane as without shared mailboxes', async () => {
    controlPlane.sharedMailboxes.mockRejectedValueOnce(new UpstreamError('control-plane', 404));
    expect(await portal.sharedMailboxes('admin-a', ORG_A)).toEqual([]);
    controlPlane.sharedMailboxes.mockRejectedValueOnce(new UpstreamError('control-plane', 502));
    await expect(portal.sharedMailboxes('admin-a', ORG_A)).rejects.toThrow('502');
    controlPlane.organizations.mockResolvedValueOnce([]);
    await expect(
      portal.createSharedMailbox('admin-a', ORG_A, { localPart: 'biuro', domain: 'a.example' }),
    ).rejects.toBeInstanceOf(PortalNotFound);
  });
});

describe('PortalService groups', () => {
  it('reads and manages groups of the organization’s own domains', async () => {
    expect((await portal.lists('auditor-a', ORG_A, 'a.example')).map((list) => list.id)).toEqual(['l1']);
    expect(await portal.createList('admin-a', ORG_A, 'a.example', 'sales', ['x@a.example'])).toMatchObject({
      address: 'sales@a.example',
    });
    expect(
      await portal.setListRecipients('admin-a', ORG_A, 'a.example', 'l1', ['y@a.example']),
    ).toMatchObject({
      recipients: ['y@a.example'],
    });
    await portal.deleteList('owner-a', ORG_A, 'a.example', 'l1');
    expect(controlPlane.deleteList).toHaveBeenCalledWith('a.example', 'l1');
  });

  it('hides domains of other organizations and refuses roles without groups.write', async () => {
    await expect(portal.lists('admin-a', ORG_A, 'b.example')).rejects.toThrow('not found');
    expect((await audit.list(ORG_A, 10))[0]).toMatchObject({
      actor: 'admin-a',
      role: 'admin',
      target: 'b.example',
      outcome: 'denied',
      reason: 'organization',
    });
    await expect(portal.createList('auditor-a', ORG_A, 'a.example', 'x', [])).rejects.toThrow('denied');
    expect(controlPlane.createList).not.toHaveBeenCalled();
  });
});

describe('PortalService mailboxes', () => {
  it('lists, sets quotas and suspends mailboxes of the organization’s users', async () => {
    // Only mailboxes in the organization's domains: m2 of the same account is in b.example.
    expect((await portal.mailboxes('helpdesk-a', ORG_A, 'alice')).map((entry) => entry.id)).toEqual(['m1']);
    expect(await portal.setQuota('admin-a', 'm-alice', 5)).toMatchObject({ quotaBytes: 5 });
    expect(await portal.setSuspended('helpdesk-a', 'm-alice', true)).toMatchObject({ suspended: true });
    expect(controlPlane.setQuota).toHaveBeenCalledWith('m-alice', 5);
    expect(await portal.setAliases('admin-a', 'm-alice', ['info@a.example'])).toMatchObject({
      aliases: ['info@a.example'],
    });
    await expect(portal.setAliases('helpdesk-a', 'm-alice', [])).rejects.toThrow('denied');
    expect(await portal.setLegalHold('owner-a', 'm-alice', true)).toMatchObject({ legalHold: true });
    await expect(portal.setLegalHold('helpdesk-a', 'm-alice', true)).rejects.toThrow('denied');
  });

  it('refuses mailboxes of another organization and unowned mailboxes', async () => {
    await expect(portal.mailboxes('admin-a', ORG_B, 'bob')).rejects.toThrow('denied');
    await expect(portal.setQuota('admin-a', 'm-bob', 5)).rejects.toThrow('denied');
    await expect(portal.setSuspended('admin-a', 'system', true)).rejects.toThrow('not found');
    await expect(portal.setQuota('auditor-a', 'm-alice', 5)).rejects.toThrow('denied');
    expect(controlPlane.setQuota).not.toHaveBeenCalled();
    expect(controlPlane.setSuspended).not.toHaveBeenCalled();
  });
});

function event(name: string, sender: string | null, recipient: string | null) {
  return {
    at: '2026-09-30T10:00:00.000Z',
    event: name,
    queueId: 'q1',
    messageId: '<m1@example>',
    sender,
    recipient,
    remoteHost: null,
    status: '250',
    details: { internal: 'not passed on' },
  };
}

describe('PortalService.trace', () => {
  const query = {
    address: 'ewa@a.example',
    from: '2026-09-29T10:00:00Z',
    to: '2026-09-30T10:00:00Z',
    limit: 200,
  };

  it('returns only events of the organization’s domains, without internal details', async () => {
    const found = await portal.trace('helpdesk-a', ORG_A, query);
    expect(found.map((entry) => entry.event)).toEqual(['delivered', 'queued']);
    expect(found[0]).not.toHaveProperty('details');
    expect(controlPlane.trace).toHaveBeenCalledWith(query);
    const records = await audit.list(ORG_A, 10);
    expect(records[0]).toMatchObject({
      operation: 'trace.read',
      target: 'ewa@a.example',
      outcome: 'allowed',
    });
  });

  it('refuses a person without a role in the organization', async () => {
    await expect(
      portal.trace('admin-b', ORG_A, {
        from: query.from,
        to: query.to,
        limit: 10,
        messageId: '<m1@example>',
      }),
    ).rejects.toThrow('denied');
    expect(controlPlane.trace).not.toHaveBeenCalled();
  });
});

describe('PortalService.me', () => {
  it('returns existing roles, bootstraps a configured platform owner and nothing for others', async () => {
    expect(await portal.me('admin-a')).toEqual([
      { subject: 'admin-a', organizationId: ORG_A, role: 'admin' },
    ]);
    expect(await portal.me('root')).toEqual([{ subject: 'root', organizationId: null, role: 'owner' }]);
    expect(await portal.me('plain')).toEqual([]);
  });
});

describe('PortalService — operations within the role', () => {
  it('lets an organization administrator manage its domains and users', async () => {
    expect((await portal.domains('admin-a', ORG_A)).map((domain) => domain.name)).toEqual(['a.example']);
    expect(await portal.addDomain('admin-a', ORG_A, 'new.example')).toMatchObject({ organizationId: ORG_A });
    expect(await portal.users('admin-a', ORG_A, '')).toEqual([
      { ...user('alice'), mailboxes: [{ id: 'm-alice', address: 'alice@a.example' }] },
      { ...user('carol', 'disabled'), mailboxes: [{ id: 'm-carol', address: 'biuro.carol@a.example' }] },
    ]);
    expect((await portal.users('helpdesk-a', ORG_A, ' BIURO ')).map((entry) => entry.id)).toEqual(['carol']);
    expect((await portal.users('helpdesk-a', ORG_A, 'alice@EXAMPLE')).map((entry) => entry.id)).toEqual([
      'alice',
    ]);
    expect(await portal.users('helpdesk-a', ORG_A, 'nikt')).toEqual([]);
    expect(controlPlane.members).toHaveBeenCalledWith(ORG_A);
    expect((await portal.admins('auditor-a', ORG_A)).map((entry) => entry.subject)).toContain('owner-a');
    expect((await portal.auditLog('auditor-a', ORG_A, 50)).length).toBeGreaterThan(0);
  });

  it('lets the owner grant and revoke roles up to its own', async () => {
    await portal.grant('owner-a', ORG_A, 'carol', 'owner');
    await portal.revoke('owner-a', ORG_A, 'carol');
    expect((await portal.admins('owner-a', ORG_A)).map((entry) => entry.subject)).not.toContain('carol');
  });
});

describe('PortalService — no privilege escalation', () => {
  const denied = async (work: Promise<unknown>, reason: string) => {
    await expect(work).rejects.toEqual(new PortalDenied(reason));
  };

  it('refuses operations outside the role and records the refusal', async () => {
    await denied(portal.addDomain('helpdesk-a', ORG_A, 'x.example'), 'operation');
    await denied(portal.addDomain('auditor-a', ORG_A, 'x.example'), 'operation');
    await denied(portal.auditLog('helpdesk-a', ORG_A, 10), 'operation');
    expect(controlPlane.createDomain).not.toHaveBeenCalled();
    const log = await audit.list(ORG_A, 10);
    expect(
      log.filter((entry) => entry.outcome === 'denied').map((entry) => `${entry.actor}:${entry.operation}`),
    ).toEqual(['helpdesk-a:audit.read', 'auditor-a:domains.write', 'helpdesk-a:domains.write']);
  });

  it('refuses every role change by admins, helpdesk and auditors, self-changes and grants to strangers', async () => {
    for (const subject of ['admin-a', 'helpdesk-a', 'auditor-a'])
      await denied(portal.grant(subject, ORG_A, subject, 'owner'), 'operation');
    await denied(portal.grant('owner-a', ORG_A, 'owner-a', 'auditor'), 'self');
    await denied(portal.revoke('admin-a', ORG_A, 'owner-a'), 'operation');
    await denied(portal.grant('nobody', ORG_A, 'x', 'auditor'), 'no-role');
    expect((await roles.rolesOf('admin-a'))[0]?.role).toBe('admin');
  });

  it('keeps administrators inside their organization, even through their own organization path', async () => {
    await denied(portal.domains('admin-a', ORG_B), 'no-role');
    await denied(portal.grant('owner-a', ORG_B, 'x', 'auditor'), 'no-role');
    // m-bob is in a domain of org-b: asking as an org-a administrator is decided for org-b.
    await denied(portal.setSuspended('admin-a', 'm-bob', true), 'no-role');
    expect(controlPlane.setSuspended).not.toHaveBeenCalled();
    const log = await audit.list(ORG_B, 10);
    expect(log.map((entry) => `${entry.actor}:${entry.operation}:${entry.reason ?? ''}`)).toContain(
      'admin-a:users.lock:no-role',
    );
  });

  it('decides for platform operators by their role across organizations', async () => {
    await roles.grant({ subject: 'op', organizationId: null, role: 'auditor' }, null);
    expect((await portal.domains('op', ORG_B)).map((domain) => domain.name)).toEqual(['b.example']);
    await denied(portal.addDomain('op', ORG_B, 'z.example'), 'operation');
  });

  it('adds domains only to organizations the control plane knows', async () => {
    await portal.addDomain('admin-a', ORG_A, 'new.example');
    expect(controlPlane.upsertOrganization).not.toHaveBeenCalled();
    await roles.grant({ subject: 'admin-c', organizationId: 'org-c', role: 'admin' }, null);
    await expect(portal.addDomain('admin-c', 'org-c', 'c.example')).rejects.toBeInstanceOf(PortalNotFound);
    expect(controlPlane.createDomain).toHaveBeenCalledTimes(1);
  });

  it('reports removing a role nobody holds as not found', async () => {
    await expect(portal.revoke('owner-a', ORG_A, 'ghost')).rejects.toBeInstanceOf(PortalNotFound);
  });
});

describe('PortalService organizations', () => {
  it('lists every organization for platform roles and the own ones for organization roles', async () => {
    await roles.grant({ subject: 'op', organizationId: null, role: 'auditor' }, null);
    expect(await portal.organizations('op')).toEqual([
      { id: ORG_A, name: 'Org A' },
      { id: ORG_B, name: 'Org B' },
    ]);
    expect(await portal.organizations('admin-b')).toEqual([{ id: ORG_B, name: 'Org B' }]);
    expect(await portal.organizations('nobody')).toEqual([]);
    expect(controlPlane.organizations).toHaveBeenCalledTimes(2);
  });

  it('lets only platform owners create organizations', async () => {
    await roles.grant({ subject: 'root', organizationId: null, role: 'owner' }, null);
    await roles.grant({ subject: 'op', organizationId: null, role: 'admin' }, null);
    const created = await portal.createOrganization('root', 'Nowa firma');
    expect(created).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), name: 'Nowa firma' });
    expect(controlPlane.upsertOrganization).toHaveBeenCalledWith(created.id, 'Nowa firma');
    await expect(portal.createOrganization('op', 'X')).rejects.toEqual(new PortalDenied('operation'));
    await expect(portal.createOrganization('owner-a', 'X')).rejects.toEqual(new PortalDenied('no-role'));
    expect(controlPlane.upsertOrganization).toHaveBeenCalledTimes(1);
  });
});
