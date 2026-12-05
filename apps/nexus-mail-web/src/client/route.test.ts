// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/route.test.ts
// Responsibility:   Implements route.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE, formatRoute, parentRoute, parseRoute, sameRoute } from './route';
import { useRoute } from './use-route';

describe('routes', () => {
  it('reads the address hash, falling back to the mail list', () => {
    expect(parseRoute('')).toEqual(DEFAULT_ROUTE);
    expect(parseRoute('#/mail')).toEqual(DEFAULT_ROUTE);
    expect(parseRoute('#/mail/reader')).toMatchObject({ module: 'mail', pane: 'reader' });
    expect(parseRoute('#/mail/folders')).toMatchObject({ pane: 'folders' });
    expect(parseRoute('#/mail/nonsense')).toMatchObject({ pane: 'list' });
    expect(parseRoute('#/calendar')).toMatchObject({ module: 'calendar' });
    expect(parseRoute('#/settings/rules')).toMatchObject({ module: 'settings', section: 'rules' });
    expect(parseRoute('#/settings/unknown')).toMatchObject({ module: 'settings', section: 'appearance' });
    expect(parseRoute('#/settings')).toMatchObject({ section: 'appearance' });
    expect(parseRoute('#/nowhere')).toEqual(DEFAULT_ROUTE);
    expect(parseRoute('#/calendar/month/2026-10-12')).toMatchObject({ view: 'month', date: '2026-10-12' });
    expect(parseRoute('#/calendar/agenda')).toMatchObject({ view: 'agenda', date: null });
    expect(parseRoute('#/calendar/year/jutro')).toMatchObject({ view: 'week', date: null });
    expect(parseRoute('#/tasks/upcoming')).toMatchObject({ taskView: 'upcoming' });
    expect(parseRoute('#/tasks/zzz')).toMatchObject({ taskView: 'today' });
    expect(parseRoute('#/notes/a%20b')).toMatchObject({ module: 'notes', item: 'a b' });
    expect(parseRoute('#/contacts/%E0%A4%A')).toMatchObject({ module: 'contacts', item: null });
    expect(parseRoute('mail/reader')).toMatchObject({ pane: 'reader' });
  });

  it('writes a route so that reading it back gives the same route', () => {
    for (const hash of [
      '#/mail/list',
      '#/mail/reader',
      '#/mail/folders',
      '#/tasks',
      '#/settings/shortcuts',
      '#/calendar',
      '#/calendar/day',
      '#/calendar/month/2026-10-12',
      '#/tasks/done',
      '#/notes/n1',
      '#/contacts/k%201',
    ])
      expect(formatRoute(parseRoute(hash))).toBe(hash);
    expect(sameRoute(parseRoute('#/tasks'), parseRoute('#/tasks'))).toBe(true);
    expect(sameRoute(parseRoute('#/tasks'), parseRoute('#/notes'))).toBe(false);
  });

  it('leads back from the message to the list, to the folders, and from other modules to the mail', () => {
    expect(parentRoute(parseRoute('#/mail/reader'))).toMatchObject({ module: 'mail', pane: 'list' });
    expect(parentRoute(parseRoute('#/mail/list'))).toMatchObject({ module: 'mail', pane: 'folders' });
    expect(parentRoute(parseRoute('#/mail/folders'))).toBeNull();
    expect(parentRoute(parseRoute('#/settings/rules'))).toMatchObject({ module: 'mail', pane: 'folders' });
    expect(parentRoute(parseRoute('#/notes/n1'))).toMatchObject({ module: 'notes', item: null });
    expect(parentRoute(parseRoute('#/contacts'))).toMatchObject({ module: 'mail', pane: 'folders' });
  });
});

describe('route hook', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '#');
  });

  it('follows the hash and changes it, with or without a new history entry', async () => {
    window.history.replaceState(null, '', '#/notes');
    const { result } = renderHook(() => useRoute());
    expect(result.current[0].module).toBe('notes');
    const length = window.history.length;
    await act(async () => {
      result.current[1]({ ...DEFAULT_ROUTE, module: 'contacts' });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.hash).toBe('#/contacts');
    expect(result.current[0].module).toBe('contacts');
    expect(window.history.length).toBeGreaterThan(length);
    const after = window.history.length;
    await act(async () => {
      result.current[1]({ ...DEFAULT_ROUTE, module: 'tasks' }, true);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(result.current[0].module).toBe('tasks');
    expect(window.history.length).toBe(after);
    await act(async () => {
      result.current[1]({ ...DEFAULT_ROUTE, module: 'tasks' });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.history.length).toBe(after);
  });

  it('starts at the mail list when the address has no hash', () => {
    window.history.replaceState(null, '', '#');
    const { result } = renderHook(() => useRoute());
    expect(result.current[0]).toEqual(DEFAULT_ROUTE);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
