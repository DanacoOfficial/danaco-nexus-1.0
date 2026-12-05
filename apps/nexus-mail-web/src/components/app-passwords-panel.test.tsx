// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/app-passwords-panel.test.tsx
// Responsibility:   Implements app-passwords-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { AppPasswordsPanel, type AppPasswordsPanelProps } from './app-passwords-panel';

const t = messages('pl');

afterEach(cleanup);

type Api = AppPasswordsPanelProps['api'];

function api(overrides: Partial<Record<keyof Api, ReturnType<typeof vi.fn>>> = {}) {
  return {
    list: vi.fn().mockResolvedValue([
      { id: 'p1', description: 'Thunderbird', createdAt: '2026-09-30T10:00:00Z' },
      { id: 'p2', description: '', createdAt: null },
    ]),
    create: vi.fn().mockResolvedValue({ id: 'p3', secret: 'abcd-efgh-ijkl' }),
    revoke: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as Record<keyof Api, ReturnType<typeof vi.fn>> & Api;
}

describe('AppPasswordsPanel', () => {
  it('lists passwords, creates one shown once and revokes another', async () => {
    const passwords = api();
    const onClose = vi.fn();
    render(<AppPasswordsPanel t={t} api={passwords} username="ewa@example.com" onClose={onClose} />);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Thunderbird')).toBeTruthy();
    expect(screen.getByText('· 2026-09-30')).toBeTruthy();
    expect(screen.getByText(t.appPasswordUnnamed)).toBeTruthy();

    fireEvent.submit(screen.getByLabelText(t.appPasswordName).closest('form')!);
    expect(passwords.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.appPasswordName), { target: { value: 'Telefon' } });
    fireEvent.click(screen.getByText(t.appPasswordCreate));
    expect((await screen.findByTestId('app-password-secret')).textContent).toBe('abcd-efgh-ijkl');
    expect(screen.getByText('ewa@example.com')).toBeTruthy();
    expect(passwords.create).toHaveBeenCalledWith('Telefon');

    fireEvent.click(screen.getByRole('button', { name: `${t.revoke} Thunderbird` }));
    await waitFor(() => {
      expect(passwords.revoke).toHaveBeenCalledWith('p1');
    });
    fireEvent.click(screen.getByText(t.close));
    expect(onClose).toHaveBeenCalled();
  });

  it('reports failures of the mail server', async () => {
    render(
      <AppPasswordsPanel
        t={t}
        api={api({ list: vi.fn().mockRejectedValue(new Error('x')) })}
        username="ewa@example.com"
        onClose={vi.fn()}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    cleanup();
    const failing = api({
      create: vi.fn().mockRejectedValue(new Error('x')),
      revoke: vi.fn().mockRejectedValue(new Error('x')),
    });
    render(<AppPasswordsPanel t={t} api={failing} username="ewa@example.com" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: `${t.revoke} Thunderbird` }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    fireEvent.change(screen.getByLabelText(t.appPasswordName), { target: { value: 'x' } });
    fireEvent.click(screen.getByText(t.appPasswordCreate));
    await waitFor(() => {
      expect(failing.create).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('app-password-secret')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
