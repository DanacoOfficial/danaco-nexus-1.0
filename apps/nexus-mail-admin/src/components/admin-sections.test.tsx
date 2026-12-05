// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/admin-sections.test.tsx
// Responsibility:   Implements admin-sections.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { fakeClient } from '../test-support/fake-client';
import { AdminApp } from './admin-app';

const t = messages('pl');
const HOME = 'https://home.example.com/account';
const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia);
});

function open() {
  const api = fakeClient();
  render(<AdminApp email="x@example.com" locale="pl" homeAccountUrl={HOME} client={api} />);
  return api;
}

describe('sections of the administration portal', () => {
  it.each([
    ['shared', 'sharedMailboxes'],
    ['admins', 'admins'],
    ['audit', 'audit'],
    ['quarantine', 'quarantine'],
    ['policy', 'retention'],
    ['monitoring', 'queue'],
  ] as const)('opens the %s section and loads its data', async (tab, method) => {
    const api = open();
    await screen.findByRole('tab', { name: t.overview });
    const label = t[tab];
    fireEvent.click(screen.getByRole('tab', { name: label }));
    expect(screen.getByRole('tab', { name: label }).getAttribute('aria-selected')).toBe('true');
    await waitFor(() => {
      expect(api[method]).toHaveBeenCalled();
    });
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('opens the tracing section without loading anything before a search', async () => {
    const api = open();
    fireEvent.click(await screen.findByRole('tab', { name: t.trace }));
    expect(screen.getByRole('tab', { name: t.trace }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel')).toBeTruthy();
    expect(api.trace).not.toHaveBeenCalled();
  });

  it('builds its own client when none is given', async () => {
    const answer = vi.fn(() => Promise.resolve(Response.json({ roles: [] })));
    vi.stubGlobal('fetch', answer);
    render(<AdminApp email="x@example.com" locale="pl" homeAccountUrl={HOME} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t.noAccess);
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('shows the sections in a column on a wide screen and in a row on a narrow one', async () => {
    const media = (matches: boolean) =>
      vi.fn(
        (query: string) =>
          ({
            matches,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }) as unknown as MediaQueryList,
      );
    window.matchMedia = media(true);
    open();
    const wide = await screen.findByRole('tablist');
    expect(wide.getAttribute('aria-orientation')).toBe('vertical');
    cleanup();
    window.matchMedia = media(false);
    open();
    expect((await screen.findByRole('tablist')).getAttribute('aria-orientation')).toBe('horizontal');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
