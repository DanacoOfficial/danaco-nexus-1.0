import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { externalNavigation } from '../src/navigation';
import { eventLabel } from '../src/pages/Activity';
import { ssoBody } from '../src/pages/Organizations';
import { FakeApi, json, problem, renderApp } from './support';

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const limits = (gb: number, sso = false) => ({
  cloudQuotaBytes: gb * 1024 ** 3,
  maxUploadBytes: 1024 ** 3,
  fileVersions: 10,
  trashRetentionDays: 30,
  assistantMonthlyTokens: 100000,
  assistantRequestsPerMinute: 10,
  devices: 5,
  sso,
});
const PLANS = {
  provider: 'stripe',
  plans: [
    { id: 'free', name: 'Free', monthlyPriceEurCents: 0, limits: limits(5) },
    { id: 'plus', name: 'Plus', monthlyPriceEurCents: 399, limits: limits(100) },
    { id: 'business', name: 'Business', monthlyPriceEurCents: 1499, limits: limits(1024, true) },
  ],
};

describe('subscription', () => {
  it('shows the plan and starts checkout or the provider portal', async () => {
    const assign = vi.spyOn(externalNavigation, 'assign').mockImplementation(() => undefined);
    fake.on('GET /v1/plans', () => json(PLANS));
    fake.on('GET /v1/me/subscription', () =>
      json({
        plan: 'plus',
        status: 'past_due',
        currentPeriodEnd: '2030-01-01T00:00:00.000Z',
        manageable: true,
        limits: limits(100),
      }),
    );
    fake.on('POST /v1/me/subscription/checkout', () =>
      json({ url: 'https://checkout.stripe.test/cs_1' }, 201),
    );
    fake.on('POST /v1/me/subscription/portal', () =>
      json({ url: 'https://billing.stripe.test/p' }, 201),
    );
    renderApp(fake, '/subscription?checkout=success');
    expect(await screen.findByText('Payment overdue')).toBeTruthy();
    expect(screen.getByText(/Payment received/)).toBeTruthy();
    expect(screen.getByText('Organisation single sign-on')).toBeTruthy();
    expect(screen.getByText('1 TB Cloud storage')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Choose Plus' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Choose Business' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.test/cs_1'));
    expect(fake.last('POST /v1/me/subscription/checkout')!.body).toEqual({ plan: 'business' });
    await userEvent.click(screen.getByRole('button', { name: 'Manage payment' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://billing.stripe.test/p'));
  });

  it('hides purchases without a payment provider and reports canceled checkouts', async () => {
    fake.on('GET /v1/plans', () => json({ ...PLANS, provider: 'none' }));
    fake.on('GET /v1/me/subscription', () =>
      json({
        plan: 'free',
        status: 'active',
        currentPeriodEnd: null,
        manageable: false,
        limits: limits(5),
      }),
    );
    renderApp(fake, '/subscription?checkout=canceled');
    expect(await screen.findByText('Active')).toBeTruthy();
    expect(screen.getByText(/Checkout canceled/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Choose/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Manage payment' })).toBeNull();
  });

  it('reports checkout failures', async () => {
    fake.on('GET /v1/plans', () => json(PLANS));
    fake.on('GET /v1/me/subscription', () =>
      json({
        plan: 'free',
        status: 'canceled',
        currentPeriodEnd: null,
        manageable: false,
        limits: limits(5),
      }),
    );
    fake.on('POST /v1/me/subscription/checkout', () => problem('payment_unavailable', 503));
    renderApp(fake, '/subscription');
    expect(await screen.findByText('Canceled')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Choose Plus' }));
    expect(await screen.findByText('Payments are not available right now.')).toBeTruthy();
  });
});

describe('privacy', () => {
  it('prepares and downloads the data export', async () => {
    const created: string[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      created.push('blob');
      return 'blob:export';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    fake.on('POST /v1/me/export', () =>
      json(
        {
          id: '01890000-0000-7000-8000-0000000000e1',
          status: 'ready',
          expiresAt: '2026-10-07T10:00:00.000Z',
        },
        201,
      ),
    );
    fake.on('GET /v1/me/export/{id}', () => json({ format: 'nexus-account-export/1' }));
    renderApp(fake, '/privacy');
    await userEvent.click(await screen.findByRole('button', { name: 'Prepare download' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Download' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(created).toHaveLength(1);
  });

  it('schedules deletion with the password and cancels it', async () => {
    fake.on('POST /v1/me/deletion', async (request) => {
      const body = (await request.json()) as { password?: string };
      if (body.password !== 'correct horse battery staple')
        return problem('invalid_credentials', 401);
      Object.assign(fake.me, {
        status: 'pending_deletion',
        deletionScheduledAt: '2026-10-14T10:00:00.000Z',
      });
      return json(
        { status: 'pending_deletion', deletionScheduledAt: '2026-10-14T10:00:00.000Z' },
        201,
      );
    });
    fake.on('DELETE /v1/me/deletion', () => {
      Object.assign(fake.me, { status: 'active', deletionScheduledAt: null });
      return json({ status: 'active' });
    });
    renderApp(fake, '/privacy');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Confirm with your password/), 'wrong');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
    expect(await within(dialog).findByText('E-mail or password is incorrect.')).toBeTruthy();
    await userEvent.clear(within(dialog).getByLabelText(/Confirm with your password/));
    await userEvent.type(
      within(dialog).getByLabelText(/Confirm with your password/),
      'correct horse battery staple',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
    expect(await screen.findByText(/Your account will be deleted on/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Keep my account' }));
    await screen.findByRole('button', { name: 'Delete account' });
  });

  it('shows synchronized data by category and clears it', async () => {
    let types = [
      { dataType: 32904, items: 12 },
      { dataType: 37702, items: 3 },
      { dataType: 163425, items: 2 },
      { dataType: 999999, items: 1 },
    ];
    fake.on('GET /v1/me/sync', () => json({ types }));
    fake.on('DELETE /v1/me/sync', () => {
      types = [];
      return new Response(null, { status: 204 });
    });
    renderApp(fake, '/privacy');
    expect(await screen.findByText('Bookmarks')).toBeTruthy();
    expect(screen.getByText('Settings').nextElementSibling?.textContent).toBe('5');
    expect(screen.getByText('Other')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Clear sync data' }));
    expect(await screen.findByText(/Sync data cleared/)).toBeTruthy();
    expect(await screen.findByText('Nothing synchronized yet')).toBeTruthy();
  });

  it('deletes a password-less account without asking for a password', async () => {
    fake.me.hasPassword = false;
    fake.on('POST /v1/me/deletion', () => problem('step_up_required', 403));
    renderApp(fake, '/privacy');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/Confirm with your password/)).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
    expect(await within(dialog).findByText(/second factor/)).toBeTruthy();
    expect(fake.last('POST /v1/me/deletion')!.body).toEqual({});
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  });
});

describe('organisations', () => {
  const org = (overrides: Record<string, unknown> = {}) => ({
    id: '01890000-0000-7000-8000-0000000000a1',
    name: 'Acme',
    domain: 'acme.test',
    domainVerified: false,
    verificationRecord: 'nexus-verification=tok',
    ssoProtocol: null,
    role: 'owner',
    ...overrides,
  });

  it('creates an organisation, verifies the domain and configures OIDC and SAML', async () => {
    let orgs: ReturnType<typeof org>[] = [];
    fake.on('GET /v1/organizations', () => json({ items: orgs }));
    fake.on('POST /v1/organizations', async (request) => {
      const body = (await request.json()) as { name: string; domain: string };
      if (body.domain === 'taken.test') return problem('domain_taken', 409);
      orgs = [org(body)];
      return json(orgs[0], 201);
    });
    let verifyAttempts = 0;
    fake.on('POST /v1/organizations/{id}/verify-domain', () => {
      verifyAttempts += 1;
      if (verifyAttempts === 1) return problem('domain_not_verified', 422);
      orgs = [org({ domainVerified: true })];
      return json(orgs[0], 201);
    });
    fake.on('PUT /v1/organizations/{id}/sso', async (request) => {
      const body = (await request.json()) as { protocol: 'oidc' | 'saml' };
      orgs = [org({ domainVerified: true, ssoProtocol: body.protocol })];
      return json(orgs[0]);
    });
    renderApp(fake, '/organizations');
    expect(await screen.findByText('No organisations')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Create organisation' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Organisation name/), 'Acme');
    await userEvent.type(within(dialog).getByLabelText(/E-mail domain/), 'taken.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create organisation' }));
    expect(
      await within(dialog).findByText('Another organisation already uses this domain.'),
    ).toBeTruthy();
    await userEvent.clear(within(dialog).getByLabelText(/E-mail domain/));
    await userEvent.type(within(dialog).getByLabelText(/E-mail domain/), 'acme.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create organisation' }));
    expect(await screen.findByText('nexus-verification=tok')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Verify domain' }));
    expect(await screen.findByText(/verification record was not found yet/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Verify domain' }));
    expect(await screen.findByText('Domain verified')).toBeTruthy();

    await userEvent.type(screen.getByLabelText(/Issuer URL/), 'https://idp.acme.test');
    await userEvent.type(screen.getByLabelText(/Client ID/), 'client');
    await userEvent.type(screen.getByLabelText(/Client secret/), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Single sign-on saved')).toBeTruthy();
    expect(fake.last('PUT /v1/organizations/{id}/sso'.replace('{id}', org().id))!.body).toEqual({
      protocol: 'oidc',
      issuer: 'https://idp.acme.test',
      clientId: 'client',
      clientSecret: 'secret',
    });
    await userEvent.selectOptions(screen.getByLabelText(/Protocol/), 'saml');
    await userEvent.type(screen.getByLabelText(/Sign-in URL/), 'https://idp.acme.test/saml');
    await userEvent.type(screen.getByLabelText(/Identity provider entity ID/), 'acme-idp');
    await userEvent.type(screen.getByLabelText(/Signing certificate/), 'MIIC');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByText('SAML')).toBeTruthy());
  });

  it('shows members the organisation without admin actions', async () => {
    fake.on('GET /v1/organizations', () =>
      json({
        items: [
          org({ role: 'member' }),
          org({
            id: 'o2',
            name: 'Beta',
            role: 'member',
            domainVerified: true,
            ssoProtocol: 'saml',
          }),
        ],
      }),
    );
    renderApp(fake, '/organizations');
    expect(await screen.findByText('Beta')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Verify domain' })).toBeNull();
    expect(screen.queryByLabelText(/Protocol/)).toBeNull();
  });

  it('builds the SSO body for the chosen protocol only', () => {
    const form = {
      protocol: 'saml' as const,
      issuer: 'i',
      clientId: 'c',
      clientSecret: 's',
      entryPoint: 'e',
      idpIssuer: 'p',
      idpCert: 'x',
    };
    expect(ssoBody(form)).toEqual({
      protocol: 'saml',
      entryPoint: 'e',
      idpIssuer: 'p',
      idpCert: 'x',
    });
  });

  it('closes the create dialog', async () => {
    fake.on('GET /v1/organizations', () => json({ items: [] }));
    fake.on('POST /v1/organizations', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/domain', detail: 'Invalid domain' }],
      }),
    );
    renderApp(fake, '/organizations');
    await userEvent.click(await screen.findByRole('button', { name: 'Create organisation' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create organisation' }));
    expect(await within(dialog).findByText('Invalid domain')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('activity', () => {
  const event = (id: number, type = 'login_succeeded') => ({
    id,
    type,
    ip: '10.0.0.1',
    userAgent: 'Firefox/130.0',
    details: {},
    createdAt: '2026-09-01T10:00:00Z',
  });

  it('pages through security events', async () => {
    fake.on('GET /v1/me/audit', (_r, url) =>
      url.searchParams.get('before')
        ? json({ items: [event(1, 'account_registered')], nextCursor: null })
        : json({ items: [event(3), event(2, 'email_verified')], nextCursor: '2' }),
    );
    renderApp(fake, '/activity');
    expect(await screen.findByText('Email verified')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Show older' }));
    expect(await screen.findByText('Account registered')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show older' })).toBeNull();
    expect(fake.requests.at(-1)!.path).toBe('/v1/me/audit');
  });

  it('shows the empty state and failures when paging', async () => {
    fake.on('GET /v1/me/audit', () => json({ items: [], nextCursor: null }));
    renderApp(fake, '/activity');
    expect(await screen.findByText('No activity yet')).toBeTruthy();
    cleanup();
    let first = true;
    fake.on('GET /v1/me/audit', () => {
      if (first) {
        first = false;
        return json({ items: [event(5)], nextCursor: '5' });
      }
      return problem('rate_limited', 429);
    });
    renderApp(fake, '/activity');
    await userEvent.click(await screen.findByRole('button', { name: 'Show older' }));
    expect(await screen.findByText(/Too many requests/)).toBeTruthy();
  });

  it('labels event types', () => {
    expect(eventLabel('deletion_scheduled')).toBe('Deletion scheduled');
  });
});
