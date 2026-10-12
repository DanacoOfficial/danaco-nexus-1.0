// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { confirmIn } from '../test-support/confirm';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import { AdminsPanel } from './admins-panel';
import { OverviewPanel } from './overview-panel';
import { PlatformPanel } from './platform-panel';
import { PolicyPanel } from './policy-panel';
import { QuarantinePanel } from './quarantine-panel';
import { SharedMailboxesPanel } from './shared-mailboxes-panel';

const t = messages('pl');
const HOME = 'https://home.example.com/konto';

/** A required field's label ends with a mark, so such fields are found by the start of their label. */
const startsWith = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

afterEach(cleanup);

function setup(overrides: Overrides = {}) {
  return { api: fakeClient(overrides), onError: vi.fn(), onSaved: vi.fn() };
}

describe('overview', () => {
  it('shows the figures and the state of the services, and says which section has no data', async () => {
    const { api, onError } = setup();
    render(<OverviewPanel client={api} organization={ORG} t={t} onError={onError} />);
    expect(await screen.findByText(t.overviewDenied)).toBeTruthy();
    expect(screen.getByText('(1 zweryfikowane)')).toBeTruthy();
    expect(screen.getByText('retencja 30 dni')).toBeTruthy();
    expect(screen.getByText(`${t.serviceHome}: ${t.serviceDown}`)).toBeTruthy();
    cleanup();
    const missing = setup({
      overview: vi.fn().mockResolvedValue({
        domains: null,
        users: null,
        retention: { retentionDays: null },
        deniedLast24h: 0,
        services: { controlPlane: 'down', home: 'up' },
      }),
    });
    render(<OverviewPanel client={missing.api} organization={ORG} t={t} onError={missing.onError} />);
    expect(await screen.findAllByText(t.unavailable)).toHaveLength(2);
    expect(screen.getByText(t.overviewNoRetention)).toBeTruthy();
  });

  it('shows no retention figure when the control plane does not answer and a failure with a retry', async () => {
    const { api, onError } = setup({
      overview: vi
        .fn()
        .mockRejectedValueOnce(new AdminError(502))
        .mockResolvedValue({
          domains: { total: 1, verified: 1 },
          users: { total: 1, disabled: 0 },
          retention: null,
          deniedLast24h: 0,
          services: { controlPlane: 'up', home: 'up' },
        }),
    });
    render(<OverviewPanel client={api} organization={ORG} t={t} onError={onError} />);
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    expect(await screen.findAllByText(t.unavailable)).toHaveLength(1);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe('policy', () => {
  it('sets and clears the mail retention', async () => {
    const { api, onError, onSaved } = setup({ retention: vi.fn().mockResolvedValue({ retentionDays: 30 }) });
    render(
      <PolicyPanel
        client={api}
        organization={ORG}
        t={t}
        onError={onError}
        onSaved={onSaved}
        homeAccountUrl={HOME}
      />,
    );
    const field = (await screen.findByLabelText(t.retentionDays)) as HTMLInputElement;
    await waitFor(() => {
      expect(field.value).toBe('30');
    });
    fireEvent.change(field, { target: { value: '365' } });
    fireEvent.click(screen.getByRole('button', { name: t.saveRetention }));
    await waitFor(() => {
      expect(api.setRetention).toHaveBeenCalledWith(ORG, 365);
    });
    expect(onSaved).toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: t.saveRetention }));
    await waitFor(() => {
      expect(api.setRetention).toHaveBeenLastCalledWith(ORG, null);
    });
  });

  it('sets the sending limits of the organization', async () => {
    const { api, onError, onSaved } = setup({
      limits: vi
        .fn()
        .mockResolvedValue({ dailyRecipients: 500, maxMessageBytes: 10_485_760, maxRecipients: null }),
    });
    render(
      <PolicyPanel
        client={api}
        organization={ORG}
        t={t}
        onError={onError}
        onSaved={onSaved}
        homeAccountUrl={HOME}
      />,
    );
    const form = await screen.findByRole('form', { name: t.limitsTitle });
    await waitFor(() => {
      expect((within(form).getByLabelText(t.limitDailyRecipients) as HTMLInputElement).value).toBe('500');
    });
    expect((within(form).getByLabelText(t.limitMessageSize) as HTMLInputElement).value).toBe('10');
    fireEvent.change(within(form).getByLabelText(t.limitDailyRecipients), { target: { value: '' } });
    fireEvent.change(within(form).getByLabelText(t.limitRecipients), { target: { value: '25' } });
    fireEvent.click(within(form).getByRole('button', { name: t.saveLimits }));
    await waitFor(() => {
      expect(api.setLimits).toHaveBeenCalledWith(ORG, {
        dailyRecipients: null,
        maxMessageBytes: 10_485_760,
        maxRecipients: 25,
      });
    });
    expect(onSaved).toHaveBeenCalled();
    expect(within(form).getByText(t.limitsHint)).toBeTruthy();
  });

  it('reports a refused change of the limits', async () => {
    const { api, onError, onSaved } = setup({ setLimits: vi.fn().mockRejectedValue(new AdminError(403)) });
    render(
      <PolicyPanel
        client={api}
        organization={ORG}
        t={t}
        onError={onError}
        onSaved={onSaved}
        homeAccountUrl={HOME}
      />,
    );
    const form = await screen.findByRole('form', { name: t.limitsTitle });
    fireEvent.click(within(form).getByRole('button', { name: t.saveLimits }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('sends sign-in rules to Nexus Home instead of offering them', async () => {
    const { api, onError, onSaved } = setup();
    render(
      <PolicyPanel
        client={api}
        organization={ORG}
        t={t}
        onError={onError}
        onSaved={onSaved}
        homeAccountUrl={HOME}
      />,
    );
    const link = await screen.findByRole('link', { name: t.policySignInLink });
    expect(link.getAttribute('href')).toBe(`${HOME}#bezpieczenstwo`);
    expect(screen.getByText(t.policySignInNote)).toBeTruthy();
    expect(screen.queryByLabelText(/MFA|hasł/i)).toBeNull();
  });
});

describe('administrators', () => {
  it('grants and revokes roles and reports refusals', async () => {
    const grant = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new AdminError(403));
    const { api, onError, onSaved } = setup({ grant });
    render(<AdminsPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
    expect(await screen.findByText('helper — helpdesk')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: ' new-user ' } });
    fireEvent.change(screen.getByLabelText(t.role), { target: { value: 'admin' } });
    fireEvent.click(screen.getByRole('button', { name: t.grant }));
    await waitFor(() => {
      expect(api.grant).toHaveBeenCalledWith(ORG, 'new-user', 'admin');
    });
    await waitFor(() => {
      expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('');
    });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'other' } });
    fireEvent.click(screen.getByRole('button', { name: t.grant }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('other');
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${t.revoke} helper`) }));
    expect(api.revoke).not.toHaveBeenCalled();
    confirmIn(t.confirmRoleAction);
    await waitFor(() => {
      expect(api.revoke).toHaveBeenCalledWith(ORG, 'helper');
    });
  });

  it('says when nobody has a role', async () => {
    const { api, onError, onSaved } = setup({ admins: vi.fn().mockResolvedValue([]) });
    render(<AdminsPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
    expect(await screen.findByText(t.adminsEmpty)).toBeTruthy();
  });
});

describe('platform roles', () => {
  it('lists, grants and revokes platform roles', async () => {
    const { api, onError, onSaved } = setup();
    render(<PlatformPanel client={api} organization="" t={t} onError={onError} onSaved={onSaved} />);
    expect(await screen.findByText('ops — administrator')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'helper' } });
    fireEvent.click(screen.getByRole('button', { name: t.grant }));
    await waitFor(() => {
      expect(api.grantPlatform).toHaveBeenCalledWith('helper', 'auditor');
    });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${t.revoke} ops`) }));
    confirmIn(t.confirmRoleAction);
    await waitFor(() => {
      expect(api.revokePlatform).toHaveBeenCalledWith('ops');
    });
    expect(onSaved).toHaveBeenCalledTimes(2);
  });

  it('explains that the roles need a platform role, and says when nobody has one', async () => {
    const forbidden = setup({ platformAdmins: vi.fn().mockRejectedValue(new AdminError(403)) });
    render(
      <PlatformPanel
        client={forbidden.api}
        organization=""
        t={t}
        onError={forbidden.onError}
        onSaved={forbidden.onSaved}
      />,
    );
    expect(await screen.findByText(t.platformOnly)).toBeTruthy();
    expect(forbidden.onError).not.toHaveBeenCalled();
    cleanup();
    const empty = setup({ platformAdmins: vi.fn().mockResolvedValue([]) });
    render(
      <PlatformPanel
        client={empty.api}
        organization=""
        t={t}
        onError={empty.onError}
        onSaved={empty.onSaved}
      />,
    );
    expect(await screen.findByText(t.platformRolesEmpty)).toBeTruthy();
  });
});

describe('quarantine', () => {
  it('shows headers only and releases or deletes a message', async () => {
    const { api, onError, onSaved } = setup();
    render(<QuarantinePanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
    expect(await screen.findByText('Win')).toBeTruthy();
    expect(screen.getByText('Serwer poczty nie odpowiedział dla 1 skrzynki; lista może być niepełna.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.quarantineRelease }));
    await waitFor(() => {
      expect(api.releaseQuarantined).toHaveBeenCalledWith(ORG, 'm1', 'e1');
    });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${t.quarantineDelete}`) }));
    expect(api.deleteQuarantined).not.toHaveBeenCalled();
    confirmIn(t.confirmQuarantineAction);
    await waitFor(() => {
      expect(api.deleteQuarantined).toHaveBeenCalledWith(ORG, 'm1', 'e1');
    });
    expect(onSaved).toHaveBeenCalledTimes(2);
  });

  it('says when nothing is quarantined and reports a refused deletion', async () => {
    const empty = setup({ quarantine: vi.fn().mockResolvedValue({ messages: [], failed: 0 }) });
    render(
      <QuarantinePanel
        client={empty.api}
        organization={ORG}
        t={t}
        onError={empty.onError}
        onSaved={empty.onSaved}
      />,
    );
    expect(await screen.findByText(t.empty)).toBeTruthy();
    cleanup();
    const held = setup({ deleteQuarantined: vi.fn().mockRejectedValue(new AdminError(409)) });
    render(
      <QuarantinePanel
        client={held.api}
        organization={ORG}
        t={t}
        onError={held.onError}
        onSaved={held.onSaved}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${t.quarantineDelete}`) }));
    confirmIn(t.confirmQuarantineAction);
    await waitFor(() => {
      expect(held.onError).toHaveBeenCalled();
    });
  });
});

describe('shared mailboxes', () => {
  it('creates, gives and removes access and deletes', async () => {
    const { api, onError, onSaved } = setup();
    render(
      <SharedMailboxesPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />,
    );
    // Every save reloads the list, which replaces the cards, so the card is looked up again after each one.
    const card = () => screen.findByRole('region', { name: 'biuro@a.example' });
    await card();
    fireEvent.change(screen.getByLabelText(startsWith(t.sharedLocalPart)), { target: { value: ' Faktury ' } });
    fireEvent.change(screen.getByLabelText(startsWith(t.sharedDomain)), { target: { value: 'A.example' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.sharedCreate })[0]!);
    await waitFor(() => {
      expect(api.createSharedMailbox).toHaveBeenCalledWith(ORG, {
        localPart: 'faktury',
        domain: 'a.example',
      });
    });
    fireEvent.change(within(await card()).getByLabelText(startsWith(t.sharedMember)), {
      target: { value: 'Ann@a.example' },
    });
    fireEvent.change(within(await card()).getByLabelText(t.sharedRights), { target: { value: 'read-send' } });
    fireEvent.click(within(await card()).getByRole('button', { name: t.sharedGrant }));
    await waitFor(() => {
      expect(api.grantSharedMailbox).toHaveBeenCalledWith(ORG, 's1', 'ann@a.example', 'read-send');
    });
    fireEvent.click(within(await card()).getByRole('button', { name: `${t.sharedRevoke} a@a.example` }));
    expect(api.revokeSharedMailbox).not.toHaveBeenCalled();
    confirmIn(t.sharedRevoke);
    await waitFor(() => {
      expect(api.revokeSharedMailbox).toHaveBeenCalledWith(ORG, 's1', 'm1');
    });
    fireEvent.click(within(await card()).getByRole('button', { name: `${t.sharedDelete} biuro@a.example` }));
    confirmIn(t.confirmSharedAction);
    await waitFor(() => {
      expect(api.deleteSharedMailbox).toHaveBeenCalledWith(ORG, 's1');
    });
    expect(onSaved).toHaveBeenCalledTimes(4);
  });

  it('says when there are none or nobody has access, and reports a refusal', async () => {
    const empty = setup({
      sharedMailboxes: vi
        .fn()
        .mockResolvedValue([
          { id: 's2', address: 'zespol@a.example', domain: 'a.example', legalHold: false, members: [] },
        ]),
      createSharedMailbox: vi.fn().mockRejectedValue(new AdminError(409)),
    });
    render(
      <SharedMailboxesPanel
        client={empty.api}
        organization={ORG}
        t={t}
        onError={empty.onError}
        onSaved={empty.onSaved}
      />,
    );
    expect(await screen.findByText(t.sharedNoMembers)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(startsWith(t.sharedLocalPart)), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText(startsWith(t.sharedDomain)), { target: { value: 'a.example' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.sharedCreate })[0]!);
    await waitFor(() => {
      expect(empty.onError).toHaveBeenCalled();
    });
    cleanup();
    const none = setup({ sharedMailboxes: vi.fn().mockResolvedValue([]) });
    render(
      <SharedMailboxesPanel
        client={none.api}
        organization={ORG}
        t={t}
        onError={none.onError}
        onSaved={none.onSaved}
      />,
    );
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });
});
