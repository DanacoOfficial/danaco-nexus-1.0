import { describe, expect, it, vi } from 'vitest';
import { AdminClient, AdminError } from './admin-client';

const ORG = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';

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
    await api.users(ORG, '', { limit: 50, offset: 100 });
    await api.admins(ORG);
    await api.grant(ORG, 'x/y', 'auditor');
    await api.revoke(ORG, 'x');
    await api.audit(ORG);
    await api.audit(ORG, 500);
    await api.groups(ORG, 'a.example');
    await api.createGroup(ORG, 'a.example', 'sales', []);
    await api.setGroupMembers(ORG, 'a.example', 'l 1', []);
    await api.deleteGroup(ORG, 'a.example', 'l1');
    await api.lookupAccount(ORG, 'ewa+x@example.com');
    await api.mailboxes(ORG, 'u1');
    await api.createMailbox(ORG, 'u1', { localPart: 'ewa', domain: 'a.example' });
    await api.deleteMailbox('m 1');
    await api.setQuota('m 1', 5);
    await api.setSuspended('m1', true);
    await api.setAliases('m1', []);
    await api.setLegalHold('m1', true);
    await api.limits(ORG);
    await api.setLimits(ORG, { dailyRecipients: 5, maxMessageBytes: null, maxRecipients: null });
    await api.mailboxLimits('m 1');
    await api.setMailboxLimits('m 1', { dailyRecipients: null, maxMessageBytes: 2048, maxRecipients: 3 });
    await api.retention(ORG);
    await api.setRetention(ORG, 30);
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
    await api.domainDns(ORG, 'a.example');
    await api.verifyDomain(ORG, 'a.example');
    await api.rotateDkim(ORG, 'a.example');
    await api.removeDomain(ORG, 'a.example');
    await api.dmarcReport(ORG, 'a.example');
    await api.dmarcReport(ORG, 'a.example', {
      from: '2026-09-01T00:00:00.000Z',
      to: '2026-09-30T00:00:00.000Z',
    });
    await api.tlsReport(ORG, 'a.example', { from: '2026-09-01T00:00:00.000Z' });
    await api.platformMonitoring();
    await api.platformAudit();
    await api.platformAudit(500);
    await api.queue();
    await api.cancelQueued('q/1');
    await api.platformAdmins();
    await api.grantPlatform('ops/1', 'admin');
    await api.revokePlatform('ops/1');
    const calls = fetchImpl.mock.calls.map(([url, init]) => `${init.method} ${url}`);
    const org = `/admin/api/admin/organizations/${ORG}`;
    expect(calls).toEqual([
      'GET /admin/api/admin/me',
      'GET /admin/api/admin/organizations',
      'POST /admin/api/admin/organizations',
      `GET ${org}/domains`,
      `POST ${org}/domains`,
      `GET ${org}/users?query=a+b&limit=50&offset=0`,
      `GET ${org}/users?query=&limit=50&offset=100`,
      `GET ${org}/admins`,
      `PUT ${org}/admins/x%2Fy`,
      `DELETE ${org}/admins/x`,
      `GET ${org}/audit?limit=100`,
      `GET ${org}/audit?limit=500`,
      `GET ${org}/domains/a.example/lists`,
      `POST ${org}/domains/a.example/lists`,
      `PUT ${org}/domains/a.example/lists/l%201/recipients`,
      `DELETE ${org}/domains/a.example/lists/l1`,
      `GET ${org}/accounts/lookup?email=ewa%2Bx%40example.com`,
      `GET ${org}/users/u1/mailboxes`,
      `POST ${org}/users/u1/mailboxes`,
      'DELETE /admin/api/admin/mailboxes/m%201',
      'PUT /admin/api/admin/mailboxes/m%201/quota',
      'PUT /admin/api/admin/mailboxes/m1/suspended',
      'PUT /admin/api/admin/mailboxes/m1/aliases',
      'PUT /admin/api/admin/mailboxes/m1/legal-hold',
      `GET ${org}/limits`,
      `PUT ${org}/limits`,
      'GET /admin/api/admin/mailboxes/m%201/limits',
      'PUT /admin/api/admin/mailboxes/m%201/limits',
      `GET ${org}/retention`,
      `PUT ${org}/retention`,
      `GET ${org}/overview`,
      `GET ${org}/quarantine?limit=100`,
      `POST ${org}/quarantine/m%201/e1/release`,
      `DELETE ${org}/quarantine/m1/e%2F1`,
      `GET ${org}/shared-mailboxes`,
      `POST ${org}/shared-mailboxes`,
      `PUT ${org}/shared-mailboxes/s%201/members`,
      `DELETE ${org}/shared-mailboxes/s1/members/m%2F1`,
      `DELETE ${org}/shared-mailboxes/s1`,
      `GET ${org}/trace?address=ewa%40a.example`,
      `GET ${org}/trace?messageId=%3Cm1%40x%3E`,
      `GET ${org}/domains/a.example/dns`,
      `POST ${org}/domains/a.example/verify`,
      `POST ${org}/domains/a.example/dkim/rotate`,
      `DELETE ${org}/domains/a.example`,
      `GET ${org}/domains/a.example/reports/dmarc`,
      `GET ${org}/domains/a.example/reports/dmarc?from=2026-09-01T00%3A00%3A00.000Z&to=2026-09-30T00%3A00%3A00.000Z`,
      `GET ${org}/domains/a.example/reports/tls?from=2026-09-01T00%3A00%3A00.000Z`,
      'GET /admin/api/admin/platform/monitoring',
      'GET /admin/api/admin/platform/audit?limit=100',
      'GET /admin/api/admin/platform/audit?limit=500',
      'GET /admin/api/admin/platform/queue?limit=100',
      'DELETE /admin/api/admin/platform/queue/q%2F1',
      'GET /admin/api/admin/platform/admins',
      'PUT /admin/api/admin/platform/admins/ops%2F1',
      'DELETE /admin/api/admin/platform/admins/ops%2F1',
    ]);
    expect(new Headers(fetchImpl.mock.calls[4]?.[1].headers).get('x-requested-with')).toBe('nexus');
    const error: unknown = await api.domains('forbidden').catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(AdminError);
    expect((error as AdminError).forbidden).toBe(true);
    expect(new AdminError(500).forbidden).toBe(false);
    expect(new AdminError(409).conflict).toBe(true);
    expect(new AdminError(403).conflict).toBe(false);
  });

  it('sends the limits as the body of the request', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(Response.json({})));
    const api = new AdminClient(fetchImpl as unknown as typeof fetch);
    await api.setLimits(ORG, { dailyRecipients: 5, maxMessageBytes: null, maxRecipients: 2 });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      dailyRecipients: 5,
      maxMessageBytes: null,
      maxRecipients: 2,
    });
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
  });

  it('answers an empty result for 204', async () => {
    const api = new AdminClient((() => Promise.resolve(new Response(null, { status: 204 }))) as typeof fetch);
    await expect(api.deleteMailbox('m1')).resolves.toBeUndefined();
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
