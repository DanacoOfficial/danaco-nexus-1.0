// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/users-panel.test.tsx
// Responsibility:   Implements users-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('shows the space used and offers neither a quota nor sending limits', async () => {
    await mailboxes();
    // `formatSize` of the language: a decimal comma in Polish, one decimal below ten units.
    expect(screen.getByText('1,0 GB')).toBeTruthy();
    expect(screen.queryByText(/ \/ \d/)).toBeNull();
    expect(screen.queryByRole('form', { name: /limit/i })).toBeNull();
  });

  it('only finds accounts: there is no form that creates a personal mailbox', async () => {
    const { api } = open();
    await screen.findByText(/Anna/);
    expect(screen.getByText(t.usersHomeNote)).toBeTruthy();
    expect(screen.queryByRole('form', { name: /nowa skrzynka/i })).toBeNull();
    expect('createMailbox' in api).toBe(false);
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
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
