// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { confirmIn } from '../test-support/confirm';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import { UsersPanel } from './users-panel';

const t = messages('pl');

afterEach(cleanup);

function open(overrides: Overrides = {}) {
  const api = fakeClient(overrides);
  const onError = vi.fn();
  const onSaved = vi.fn();
  render(<UsersPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
  return { api, onError, onSaved };
}

describe('users', () => {
  it('lists users with the state of their Nexus Home account and their mailboxes', async () => {
    const { api } = open();
    expect(await screen.findByText(/Anna/)).toBeTruthy();
    expect(api.users).toHaveBeenCalledWith(ORG, '', { limit: 50, offset: 0 });
    expect(screen.getByText(t.disabled)).toBeTruthy();
    expect(screen.getByText(t.deleted)).toBeTruthy();
    expect(screen.getByText('a@a.example')).toBeTruthy();
  });

  it('searches and says when nobody matches', async () => {
    const users = vi.fn().mockResolvedValueOnce([]).mockResolvedValue([]);
    const { api } = open({ users });
    expect(await screen.findByText(t.usersEmpty)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.searchUsers), { target: { value: ' ben ' } });
    fireEvent.click(screen.getByRole('button', { name: t.search }));
    await waitFor(() => {
      expect(api.users).toHaveBeenLastCalledWith(ORG, 'ben', { limit: 50, offset: 0 });
    });
  });

  it('loads further pages while a page is full', async () => {
    const page = (from: number) =>
      Array.from({ length: 50 }, (_, index) => ({
        id: `u${String(from + index)}`,
        email: `user${String(from + index)}@example.com`,
        displayName: `Osoba ${String(from + index)}`,
        status: 'active',
        mailboxes: [],
      }));
    const users = vi.fn().mockResolvedValueOnce(page(0)).mockResolvedValueOnce(page(50).slice(0, 3));
    open({ users });
    fireEvent.click(await screen.findByRole('button', { name: t.loadMore }));
    expect(await screen.findByText(/Osoba 52/)).toBeTruthy();
    expect(screen.getByText(/Osoba 0 /)).toBeTruthy();
    expect(users).toHaveBeenLastCalledWith(ORG, '', { limit: 50, offset: 50 });
    expect(screen.queryByRole('button', { name: t.loadMore })).toBeNull();
  });

  it('reports a failed page load and a failed list', async () => {
    const users = vi
      .fn()
      .mockResolvedValueOnce(
        Array.from({ length: 50 }, (_, index) => ({
          id: `u${String(index)}`,
          email: null,
          displayName: `X${String(index)}`,
          status: 'active',
          mailboxes: [],
        })),
      )
      .mockRejectedValue(new AdminError(502));
    const { onError } = open({ users });
    fireEvent.click(await screen.findByRole('button', { name: t.loadMore }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalledTimes(1);
    });
    cleanup();
    const failing = open({ users: vi.fn().mockRejectedValue(new AdminError(502)) });
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(failing.api.users).toHaveBeenCalledTimes(2);
    });
  });
});

describe('mailboxes of a user', () => {
  async function mailboxes(overrides: Overrides = {}) {
    const opened = open(overrides);
    fireEvent.click(await screen.findByRole('button', { name: `${t.mailboxes} a@example.com` }));
    await screen.findByText('b@a.example');
    return opened;
  }

  it('shows usage and quota and sets a new quota', async () => {
    const { api, onSaved } = await mailboxes();
    // `formatSize` of the language: a decimal comma in Polish, one decimal below ten units.
    expect(screen.getByText('1,0 GB / 15 GB')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(`${t.quota} a@a.example`), { target: { value: '20' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.setQuota })[0]!);
    await waitFor(() => {
      expect(api.setQuota).toHaveBeenCalledWith('m1', 20 * 1024 ** 3);
    });
    expect(onSaved).toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(`${t.quota} b@a.example`), { target: { value: 'x' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.setQuota })[1]!);
    expect(api.setQuota).toHaveBeenCalledTimes(1);
  });

  it('stops and allows sending, places and releases a legal hold, and saves aliases', async () => {
    const { api } = await mailboxes();
    fireEvent.click(screen.getByRole('button', { name: t.suspendSending }));
    await waitFor(() => {
      expect(api.setSuspended).toHaveBeenCalledWith('m1', true);
    });
    fireEvent.click(screen.getByRole('button', { name: t.resumeSending }));
    await waitFor(() => {
      expect(api.setSuspended).toHaveBeenCalledWith('m2', false);
    });
    fireEvent.click(screen.getByRole('button', { name: t.legalHold }));
    await waitFor(() => {
      expect(api.setLegalHold).toHaveBeenCalledWith('m1', true);
    });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${t.releaseHold}`) }));
    expect(api.setLegalHold).not.toHaveBeenCalledWith('m2', false);
    expect(screen.getByRole('dialog', { name: t.confirmHoldTitle })).toBeTruthy();
    confirmIn(t.releaseHold);
    await waitFor(() => {
      expect(api.setLegalHold).toHaveBeenCalledWith('m2', false);
    });
    fireEvent.change(screen.getByLabelText(`${t.aliases} a@a.example`), {
      target: { value: 'info@a.example, biuro@a.example' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: t.saveAliases })[0]!);
    await waitFor(() => {
      expect(api.setAliases).toHaveBeenCalledWith('m1', ['info@a.example', 'biuro@a.example']);
    });
  });

  it('says when the person has no mailboxes in the domains of the organization', async () => {
    open({ mailboxes: vi.fn().mockResolvedValue([]) });
    fireEvent.click(await screen.findByRole('button', { name: `${t.mailboxes} a@example.com` }));
    expect(await screen.findByText(t.mailboxesEmpty)).toBeTruthy();
  });

  it('deletes a mailbox only after confirmation and explains a legal hold', async () => {
    const deleteMailbox = vi.fn().mockRejectedValueOnce(new AdminError(409)).mockResolvedValue(undefined);
    const { onError } = await mailboxes({ deleteMailbox });
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteMailbox} a@a.example` }));
    expect(screen.getByRole('dialog', { name: t.confirmMailboxTitle })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(deleteMailbox).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteMailbox} a@a.example` }));
    confirmIn(t.deleteMailbox);
    expect(await screen.findByText(t.mailboxHeld)).toBeTruthy();
    expect(onError).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteMailbox} a@a.example` }));
    confirmIn(t.deleteMailbox);
    await waitFor(() => {
      expect(deleteMailbox).toHaveBeenCalledTimes(2);
    });
  });

  it('reports another failure to delete', async () => {
    const { onError } = await mailboxes({ deleteMailbox: vi.fn().mockRejectedValue(new AdminError(502)) });
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteMailbox} a@a.example` }));
    confirmIn(t.deleteMailbox);
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
  });

  it('shows and saves the sending limits of a mailbox, with the message size in megabytes', async () => {
    const { api, onSaved } = await mailboxes();
    const form = await screen.findByRole('form', { name: `${t.limitsTitle} a@a.example` });
    const daily = within(form).getByLabelText(t.limitDailyRecipients) as HTMLInputElement;
    await waitFor(() => {
      expect(daily.value).toBe('20');
    });
    fireEvent.change(within(form).getByLabelText(t.limitMessageSize), { target: { value: '10' } });
    fireEvent.change(within(form).getByLabelText(t.limitRecipients), { target: { value: '5' } });
    fireEvent.click(within(form).getByRole('button', { name: t.saveLimits }));
    await waitFor(() => {
      expect(api.setMailboxLimits).toHaveBeenCalledWith('m1', {
        dailyRecipients: 20,
        maxMessageBytes: 10 * 1024 * 1024,
        maxRecipients: 5,
      });
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('refuses limits outside the allowed range without calling the API', async () => {
    const { api } = await mailboxes();
    const form = await screen.findByRole('form', { name: `${t.limitsTitle} a@a.example` });
    for (const [label, value] of [
      [t.limitDailyRecipients, '0'],
      [t.limitMessageSize, '5000'],
      [t.limitRecipients, '1001'],
      [t.limitRecipients, 'x'],
    ] as const) {
      fireEvent.change(within(form).getByLabelText(label), { target: { value } });
      fireEvent.click(within(form).getByRole('button', { name: t.saveLimits }));
      expect(await within(form).findByText(t.limitsInvalid)).toBeTruthy();
      fireEvent.change(within(form).getByLabelText(label), { target: { value: '' } });
    }
    expect(api.setMailboxLimits).not.toHaveBeenCalled();
  });
});

describe('new mailbox for a Nexus account', () => {
  const ACCOUNT = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
  /** A required field's label ends with a mark, so fields are found by the start of their label. */
  const label = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

  async function formReady(overrides: Overrides = {}) {
    const opened = open(overrides);
    const form = await screen.findByRole('form', { name: t.newMailbox });
    await waitFor(() => {
      expect(within(form).getByRole('option', { name: 'a.example' })).toBeTruthy();
    });
    return { ...opened, form };
  }

  function find(form: HTMLElement, address: string) {
    fireEvent.change(within(form).getByLabelText(label(t.accountEmail)), { target: { value: address } });
    fireEvent.click(within(form).getByRole('button', { name: t.accountFind }));
  }

  it('finds the account by its address and creates a mailbox for it', async () => {
    const { api, onSaved, form } = await formReady();
    expect(within(form).queryByRole('option', { name: 'b.example' })).toBeNull();
    expect(within(form).queryByLabelText(/identyfikator/i)).toBeNull();
    expect((within(form).getByRole('button', { name: t.createMailbox }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    find(form, ' Ewa@Example.com ');
    expect(await within(form).findByText(t.accountFound)).toBeTruthy();
    expect(api.lookupAccount).toHaveBeenCalledWith(ORG, 'ewa@example.com');
    fireEvent.change(within(form).getByLabelText(label(t.localPart)), { target: { value: ' Ewa ' } });
    fireEvent.change(within(form).getByLabelText(t.displayName), { target: { value: 'Ewa Nowak' } });
    fireEvent.click(within(form).getByRole('button', { name: t.createMailbox }));
    await waitFor(() => {
      expect(api.createMailbox).toHaveBeenCalledWith(ORG, ACCOUNT, {
        localPart: 'ewa',
        domain: 'a.example',
        displayName: 'Ewa Nowak',
      });
    });
    expect(onSaved).toHaveBeenCalled();
    await waitFor(() => {
      expect(api.mailboxes).toHaveBeenCalledWith(ORG, ACCOUNT);
    });
  });

  it('looks the account up when Enter is pressed in the address field', async () => {
    const { api, form } = await formReady();
    const address = within(form).getByLabelText(label(t.accountEmail));
    fireEvent.change(address, { target: { value: 'ewa@example.com' } });
    fireEvent.submit(form);
    expect(await within(form).findByText(t.accountFound)).toBeTruthy();
    expect(api.createMailbox).not.toHaveBeenCalled();
  });

  it('says so while it searches and forgets the account when the address changes', async () => {
    let answer: (value: { id: string; status: 'active' }) => void = () => undefined;
    const lookupAccount = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { form } = await formReady({ lookupAccount });
    find(form, 'ewa@example.com');
    expect(within(form).getByText(t.accountSearching)).toBeTruthy();
    fireEvent.change(within(form).getByLabelText(label(t.accountEmail)), { target: { value: 'inna@example.com' } });
    answer({ id: ACCOUNT, status: 'active' });
    await waitFor(() => {
      expect(within(form).queryByText(t.accountSearching)).toBeNull();
    });
    expect(within(form).queryByText(t.accountFound)).toBeNull();
    expect((within(form).getByRole('button', { name: t.createMailbox }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it.each([
    [new AdminError(404), 'accountNotFound'],
    [new AdminError(400), 'accountInvalid'],
    [new AdminError(502), 'accountError'],
  ] as const)('explains an account that cannot be used (%o)', async (error, key) => {
    const { form, onError } = await formReady({ lookupAccount: vi.fn().mockRejectedValue(error) });
    find(form, 'ewa@example.com');
    expect(await within(form).findByText(t[key])).toBeTruthy();
    expect((within(form).getByRole('button', { name: t.createMailbox }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(onError).not.toHaveBeenCalled();
  });

  it('refuses a disabled account and reports a forbidden lookup', async () => {
    const disabled = await formReady({
      lookupAccount: vi.fn().mockResolvedValue({ id: ACCOUNT, status: 'disabled' }),
    });
    find(disabled.form, 'ewa@example.com');
    expect(await within(disabled.form).findByText(t.accountDisabled)).toBeTruthy();
    cleanup();
    const forbidden = await formReady({ lookupAccount: vi.fn().mockRejectedValue(new AdminError(403)) });
    find(forbidden.form, 'ewa@example.com');
    await waitFor(() => {
      expect(forbidden.onError).toHaveBeenCalled();
    });
    expect(await within(forbidden.form).findByText(t.accountError)).toBeTruthy();
  });

  it('leaves the display name out when it is empty and reports a refusal', async () => {
    const createMailbox = vi.fn().mockRejectedValue(new AdminError(409));
    const { onError, form } = await formReady({ createMailbox });
    find(form, 'ewa@example.com');
    await within(form).findByText(t.accountFound);
    fireEvent.change(within(form).getByLabelText(label(t.localPart)), { target: { value: 'ewa' } });
    fireEvent.click(within(form).getByRole('button', { name: t.createMailbox }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect(createMailbox.mock.calls[0]?.[2]).toEqual({ localPart: 'ewa', domain: 'a.example' });
  });

  it('cannot create a mailbox while no domain is verified', async () => {
    open({
      domains: vi.fn().mockResolvedValue([{ name: 'b.example', organizationId: ORG, verified: false }]),
    });
    const form = await screen.findByRole('form', { name: t.newMailbox });
    expect((within(form).getByRole('button', { name: t.createMailbox }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});
