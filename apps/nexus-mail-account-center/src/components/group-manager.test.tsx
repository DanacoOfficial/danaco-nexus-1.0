// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/group-manager.test.tsx
// Responsibility:   Implements group-manager.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { newExternalMembers, parseMembers, splitMembers } from '../lib/group-members';
import { GroupManager } from './group-manager';

const t = messages('pl');
const OWN = ['example.com', 'example.net'];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('group members', () => {
  it('parses members typed on lines or separated by commas, without duplicates', () => {
    expect(parseMembers(' a@x.pl,\nb@x.pl; ;c@x.pl\nA@x.pl')).toEqual(['a@x.pl', 'b@x.pl', 'c@x.pl']);
  });

  it('separates addresses of the own domains from the rest', () => {
    expect(splitMembers(['a@example.com', 'b@X.pl', 'c@EXAMPLE.net'], OWN)).toEqual({
      internal: ['a@example.com', 'c@EXAMPLE.net'],
      external: ['b@X.pl'],
    });
  });

  it('asks only about outside members the group does not have yet', () => {
    expect(newExternalMembers(['a@x.pl', 'b@y.pl', 'c@example.com'], ['A@x.pl'], OWN)).toEqual(['b@y.pl']);
  });
});

function stubServer(initial: { id: string; address: string; recipients: string[] }[]) {
  let groups = initial;
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${String(input)} ${typeof init?.body === 'string' ? init.body : ''}`.trim());
      if (method === 'DELETE') groups = [];
      return Promise.resolve(method === 'GET' ? Response.json(groups) : Response.json({}));
    }),
  );
  return calls;
}

describe('group manager', () => {
  it('lists, saves members explicitly and deletes a group', async () => {
    const calls = stubServer([{ id: 'g 1', address: 'rodzina@example.com', recipients: ['a@example.com'] }]);
    render(<GroupManager t={t} domains={OWN} />);
    expect(await screen.findByText('rodzina@example.com')).toBeTruthy();
    const save = screen.getByRole('button', { name: t.saveMembers }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getAllByLabelText(t.members)[0]!, {
      target: { value: 'a@example.com\nb@example.net' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    await waitFor(() => {
      expect(calls).toContain(
        'PUT /ustawienia/api/groups/g%201 {"recipients":["a@example.com","b@example.net"]}',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: `${t.deleteGroup} rodzina@example.com` }));
    expect(calls.some((call) => call.startsWith('DELETE'))).toBe(false);
    fireEvent.click(within(screen.getByRole('dialog', { name: t.confirmGroupTitle })).getByRole('button', { name: t.deleteGroup }));
    await waitFor(() => {
      expect(screen.queryByText('rodzina@example.com')).toBeNull();
    });
    expect(screen.getByText(t.groupsEmpty)).toBeTruthy();
  });

  it('asks to confirm members outside the own domains before adding them to a group', async () => {
    const calls = stubServer([{ id: 'g1', address: 'rodzina@example.com', recipients: ['a@example.com'] }]);
    render(<GroupManager t={t} domains={OWN} />);
    await screen.findByText('rodzina@example.com');
    fireEvent.change(screen.getAllByLabelText(t.members)[0]!, {
      target: { value: 'a@example.com\nobcy@zewnetrzna.pl' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    expect(await screen.findByText(t.externalMembersTitle)).toBeTruthy();
    expect(screen.getByText('obcy@zewnetrzna.pl')).toBeTruthy();
    expect(calls.some((call) => call.startsWith('PUT'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(screen.queryByText(t.externalMembersTitle)).toBeNull();
    expect(calls.some((call) => call.startsWith('PUT'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    fireEvent.click(await screen.findByRole('button', { name: t.confirmExternal }));
    await waitFor(() => {
      expect(calls).toContain(
        'PUT /ustawienia/api/groups/g1 {"recipients":["a@example.com","obcy@zewnetrzna.pl"]}',
      );
    });
  });

  it('does not ask again about an outside member the group already has', async () => {
    const calls = stubServer([
      { id: 'g1', address: 'rodzina@example.com', recipients: ['obcy@zewnetrzna.pl'] },
    ]);
    render(<GroupManager t={t} domains={OWN} />);
    await screen.findByText(`${t.externalMember}: obcy@zewnetrzna.pl`);
    fireEvent.change(screen.getAllByLabelText(t.members)[0]!, {
      target: { value: 'obcy@zewnetrzna.pl\nb@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    await waitFor(() => {
      expect(calls.some((call) => call.startsWith('PUT'))).toBe(true);
    });
    expect(screen.queryByText(t.externalMembersTitle)).toBeNull();
  });

  it('creates a group, confirming outside members first, and keeps the form when it is refused', async () => {
    const calls = stubServer([]);
    render(<GroupManager t={t} domains={OWN} />);
    expect(await screen.findByText(t.groupsEmpty)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'znajomi' } });
    fireEvent.change(screen.getByLabelText(t.domain), { target: { value: 'example.net' } });
    fireEvent.change(screen.getByLabelText(t.members), { target: { value: 'c@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    await waitFor(() => {
      expect(calls).toContain(
        'POST /ustawienia/api/groups {"localPart":"znajomi","domain":"example.net","recipients":["c@example.com"]}',
      );
    });
    await waitFor(() => {
      expect((screen.getByLabelText(t.groupName) as HTMLInputElement).value).toBe('');
    });

    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'obcy' } });
    fireEvent.change(screen.getByLabelText(t.members), { target: { value: 'x@zewnetrzna.pl' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    expect(await screen.findByText(t.externalMembersTitle)).toBeTruthy();
    expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: t.confirmExternal }));
    await waitFor(() => {
      expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(2);
    });
  });

  it('explains refusals without technical text and shows no groups when they cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((_input, init) =>
        Promise.resolve(
          init?.method === 'POST'
            ? Response.json({ type: 'https://x/problems/list-limit', limit: 5 }, { status: 409 })
            : new Response(null, { status: 401 }),
        ),
      ),
    );
    render(<GroupManager t={t} domains={OWN} />);
    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'nowa' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    expect(await screen.findByText('Osiągnięto limit grup (5).')).toBeTruthy();
    expect((screen.getByLabelText(t.groupName) as HTMLInputElement).value).toBe('nowa');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
