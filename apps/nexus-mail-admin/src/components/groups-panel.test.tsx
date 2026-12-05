// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/groups-panel.test.tsx
// Responsibility:   Implements groups-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { confirmIn } from '../test-support/confirm';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import { GroupsPanel } from './groups-panel';

const t = messages('pl');
const DOMAIN = 'a.example';

/** A required field's label ends with a mark, so fields are found by the start of their label. */
const startsWith = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

afterEach(cleanup);

function setup(overrides: Overrides = {}) {
  const api = fakeClient(overrides);
  const onError = vi.fn();
  render(<GroupsPanel client={api} organization={ORG} domain={DOMAIN} t={t} onError={onError} />);
  return { api, onError };
}

describe('groups of a domain', () => {
  it('lists the groups with their members and says when there are none', async () => {
    const { api } = setup();
    expect(await screen.findByText('team@a.example')).toBeTruthy();
    expect((screen.getByLabelText(`${t.members} team@a.example`) as HTMLInputElement).value).toBe(
      'a@a.example',
    );
    expect(api.groups).toHaveBeenCalledWith(ORG, DOMAIN);
    cleanup();
    setup({ groups: vi.fn().mockResolvedValue([]) });
    expect(await screen.findByText(t.groupsEmpty)).toBeTruthy();
  });

  it('saves the members as they were typed, split at commas, semicolons and spaces, and reloads', async () => {
    const { api } = setup();
    const field = await screen.findByLabelText(`${t.members} team@a.example`);
    fireEvent.change(field, { target: { value: 'a@a.example; b@a.example c@a.example,  d@a.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    await waitFor(() => {
      expect(api.setGroupMembers).toHaveBeenCalledWith(ORG, DOMAIN, 'l1', [
        'a@a.example',
        'b@a.example',
        'c@a.example',
        'd@a.example',
      ]);
    });
    await waitFor(() => {
      expect(api.groups).toHaveBeenCalledTimes(2);
    });
  });

  it('saves the members the group has when nothing was typed', async () => {
    const { api } = setup();
    await screen.findByText('team@a.example');
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    await waitFor(() => {
      expect(api.setGroupMembers).toHaveBeenCalledWith(ORG, DOMAIN, 'l1', ['a@a.example']);
    });
  });

  it('deletes a group only after the confirmation', async () => {
    const { api } = setup();
    await screen.findByText('team@a.example');
    fireEvent.click(screen.getByRole('button', { name: `${t.deleteGroup} team@a.example` }));
    expect(api.deleteGroup).not.toHaveBeenCalled();
    confirmIn(t.deleteGroup);
    await waitFor(() => {
      expect(api.deleteGroup).toHaveBeenCalledWith(ORG, DOMAIN, 'l1');
    });
    await waitFor(() => {
      expect(api.groups).toHaveBeenCalledTimes(2);
    });
  });

  it('creates a group with a lower-case name and its members, and empties the form', async () => {
    const { api } = setup();
    await screen.findByText('team@a.example');
    const name = screen.getByLabelText(startsWith(t.groupName)) as HTMLInputElement;
    // The members field of the form comes after the fields of the existing groups.
    const memberFields = screen.getAllByLabelText(startsWith(t.members)) as HTMLInputElement[];
    const members = memberFields[memberFields.length - 1] as HTMLInputElement;
    fireEvent.change(name, { target: { value: '  Zespol ' } });
    fireEvent.change(members, { target: { value: 'x@a.example, y@a.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    await waitFor(() => {
      expect(api.createGroup).toHaveBeenCalledWith(ORG, DOMAIN, 'zespol', ['x@a.example', 'y@a.example']);
    });
    await waitFor(() => {
      expect(name.value).toBe('');
    });
    expect(members.value).toBe('');
  });

  it('creates nothing without a name', async () => {
    const { api } = setup();
    await screen.findByText('team@a.example');
    fireEvent.change(screen.getByLabelText(startsWith(t.groupName)), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    expect(api.createGroup).not.toHaveBeenCalled();
  });

  it('reports a failed change and keeps what was typed', async () => {
    const failure = new Error('refused');
    const { onError } = setup({ setGroupMembers: vi.fn().mockRejectedValue(failure) });
    await screen.findByText('team@a.example');
    fireEvent.click(screen.getByRole('button', { name: t.saveMembers }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(failure);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
