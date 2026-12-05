// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/alias-editor.test.tsx
// Responsibility:   Implements alias-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { AliasEditor } from './alias-editor';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('alias editor', () => {
  it('adds and removes aliases and reports refusals', async () => {
    const responses = [
      Response.json({ aliases: ['ewa@example.com', 'biuro@example.com'] }),
      Response.json({}),
      Response.json({ type: 'https://x/problems/alias-limit', limit: 50 }, { status: 409 }),
      new Response('x', { status: 500 }),
    ];
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(responses.shift() ?? Response.json({})));
    vi.stubGlobal('fetch', fetchMock);
    const onChange = vi.fn();
    render(<AliasEditor t={t} mailboxId="m 1" aliases={['ewa@example.com']} onChange={onChange} />);

    fireEvent.submit(screen.getByLabelText(t.newAlias).closest('form')!);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.newAlias), { target: { value: ' biuro@example.com ' } });
    fireEvent.click(screen.getByRole('button', { name: t.addAlias }));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['ewa@example.com', 'biuro@example.com']);
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/ustawienia/api/mailboxes/m%201/aliases');

    fireEvent.click(screen.getByRole('button', { name: `${t.removeAlias} ewa@example.com` }));
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith([]);
    });

    fireEvent.change(screen.getByLabelText(t.newAlias), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: t.addAlias }));
    expect(await screen.findByText('Osiągnięto limit aliasów (50).')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.addAlias }));
    expect(await screen.findByText(t.genericError)).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
