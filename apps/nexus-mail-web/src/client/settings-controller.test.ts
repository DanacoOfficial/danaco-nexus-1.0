// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/settings-controller.test.ts
// Responsibility:   Implements settings-controller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { DEFAULT_SETTINGS, type UserSettings } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { SettingsController } from './settings-controller';

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('settings controller', () => {
  it('opens with the copy kept in the browser and replaces it with the stored settings', async () => {
    const browser = storage({ 'nm-settings': JSON.stringify({ density: 'compact' }) });
    const stored: UserSettings = { ...DEFAULT_SETTINGS, readingPane: 'bottom' };
    const controller = new SettingsController(
      { load: () => Promise.resolve(stored), update: vi.fn() },
      browser,
    );
    expect(controller.snapshot()).toMatchObject({ loaded: false, settings: { density: 'compact' } });
    const heard = vi.fn();
    const unsubscribe = controller.subscribe(heard);
    await controller.load();
    expect(controller.snapshot()).toMatchObject({
      loaded: true,
      error: false,
      settings: { readingPane: 'bottom' },
    });
    expect(JSON.parse(browser.data.get('nm-settings')!)).toMatchObject({ readingPane: 'bottom' });
    expect(heard).toHaveBeenCalled();
    unsubscribe();
  });

  it('flags a failed load and keeps what it has', async () => {
    const controller = new SettingsController({
      load: () => Promise.reject(new Error('down')),
      update: vi.fn(),
    });
    await controller.load();
    expect(controller.snapshot()).toMatchObject({ loaded: true, error: true, settings: DEFAULT_SETTINGS });
  });

  it('applies a change at once and stores it, or flags that it could not be stored', async () => {
    const update = vi.fn((change: Partial<UserSettings>) =>
      Promise.resolve({ ...DEFAULT_SETTINGS, ...change }),
    );
    const browser = storage();
    const controller = new SettingsController({ load: vi.fn(), update }, browser);
    const pending = controller.update({ undoSeconds: 30 });
    expect(controller.snapshot().settings.undoSeconds).toBe(30);
    await pending;
    expect(update).toHaveBeenCalledWith({ undoSeconds: 30 });
    expect(controller.snapshot().error).toBe(false);
    update.mockRejectedValueOnce(new Error('offline'));
    await controller.update({ language: 'en' });
    expect(controller.snapshot()).toMatchObject({
      error: true,
      settings: { language: 'en', undoSeconds: 30 },
    });
    expect(JSON.parse(browser.data.get('nm-settings')!)).toMatchObject({ language: 'en' });
  });

  it('works without an account to store in, and survives broken or missing browser storage', async () => {
    const local = new SettingsController(null);
    await local.load();
    await local.update({ density: 'compact' });
    expect(local.snapshot().settings.density).toBe('compact');
    expect(new SettingsController(null, storage({ 'nm-settings': '{broken' })).snapshot().settings).toEqual(
      DEFAULT_SETTINGS,
    );
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    const controller = new SettingsController(null, refusing);
    await controller.update({ density: 'compact' });
    expect(controller.snapshot().settings.density).toBe('compact');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
