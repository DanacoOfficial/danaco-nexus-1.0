// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/security/lock-gate.test.tsx
// Responsibility:   Implements lock-gate.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator } from '@nexus-mail/client-core';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeAppState, appStateListeners } from '../test-support/native-modules.js';
import { mountNative, type NativeRenderer, unmountAll } from '../test-support/native-tree.js';
import { LOCK_GRACE_MS } from './lock-policy.js';

const mocks = vi.hoisted(() => ({
  deviceCanAuthenticate: vi.fn<() => Promise<boolean>>(),
  authenticate: vi.fn<(reason: string, cancel: string) => Promise<boolean>>(),
  forgetAccount: vi.fn<(store: unknown) => Promise<void>>(),
  signOut: vi.fn<() => Promise<void>>(),
  ui: { settings: { biometricLock: true } },
  store: { name: 'store' },
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('react-native', async () => (await import('../test-support/native-modules.js')).reactNative);
vi.mock('@nexus-mail/design-system/native-ui', async () => (await import('../test-support/native-modules.js')).nativeUi);
vi.mock('../components/screen', async () => {
  const { createElement: create } = await import('react');
  return { Screen: (props: { children?: ReactNode }) => create('Screen', null, props.children) };
});
vi.mock('../runtime/ui-context', async () => {
  const { createClientTranslator: make } = await import('@nexus-mail/client-core');
  const translator = make('pl', 'UTC');
  return { useUi: () => ({ settings: mocks.ui.settings, translator }) };
});
vi.mock('../runtime/account-provider', () => ({
  useAccount: () => ({ store: mocks.store }),
  forgetAccount: mocks.forgetAccount,
}));
vi.mock('../runtime/auth', () => ({ signOut: mocks.signOut }));
vi.mock('./biometric', () => ({
  deviceCanAuthenticate: mocks.deviceCanAuthenticate,
  authenticate: mocks.authenticate,
}));

const { LockGate } = await import('./lock-gate.js');

const t = createClientTranslator('pl', 'UTC').t;

const mailbox = () => createElement('Text', null, 'Skrzynka');
const gate = () => <LockGate>{mailbox()}</LockGate>;
const alerts = (screen: NativeRenderer) => screen.nodes('Text').filter((node) => node.props['accessibilityRole'] === 'alert').map((node) => screen.textOf(node));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-06T10:00:00Z'));
  mocks.ui.settings.biometricLock = true;
  mocks.deviceCanAuthenticate.mockReset().mockResolvedValue(true);
  mocks.authenticate.mockReset().mockResolvedValue(true);
  mocks.forgetAccount.mockReset().mockResolvedValue(undefined);
  mocks.signOut.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

describe('lock at the start', () => {
  it('opens the mailbox at once when the person did not turn the lock on', async () => {
    mocks.ui.settings.biometricLock = false;
    const screen = await mountNative(gate());
    expect(screen.has('Skrzynka')).toBe(true);
    expect(screen.nodes('Screen')).toHaveLength(0);
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it('asks for the fingerprint or face, and opens the mailbox when it is given', async () => {
    const screen = await mountNative(gate());
    expect(mocks.authenticate).toHaveBeenCalledWith(t('lock.reason'), t('actions.cancel'));
    expect(screen.has('Skrzynka')).toBe(true);
    expect(screen.nodes('Screen')).toHaveLength(0);
  });

  it('stays locked and says so when the check fails, and opens after a better attempt', async () => {
    mocks.authenticate.mockResolvedValueOnce(false);
    const screen = await mountNative(gate());
    expect(screen.has('Skrzynka')).toBe(false);
    expect(screen.has(t('lock.title'))).toBe(true);
    expect(alerts(screen)).toEqual([t('lock.failed')]);
    expect(screen.button(t('lock.signOut'))).toBeUndefined();
    await screen.press(t('lock.unlock'));
    expect(screen.has('Skrzynka')).toBe(true);
  });

  it('stays locked when the phone has no way to ask, and offers to sign out', async () => {
    mocks.deviceCanAuthenticate.mockResolvedValue(false);
    const screen = await mountNative(gate());
    expect(mocks.authenticate).not.toHaveBeenCalled();
    expect(alerts(screen)).toEqual([t('lock.noScreenLock')]);
    expect(screen.has('Skrzynka')).toBe(false);
    await screen.press(t('lock.signOut'));
    expect(mocks.forgetAccount).toHaveBeenCalledWith(mocks.store);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });

  it('signs out even when the local copy could not be removed', async () => {
    mocks.deviceCanAuthenticate.mockResolvedValue(false);
    mocks.forgetAccount.mockRejectedValue(new Error('disk'));
    const screen = await mountNative(gate());
    await screen.press(t('lock.signOut'));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('lock after the app was in the background', () => {
  it('locks again after more than the grace period, and not after a short trip', async () => {
    const screen = await mountNative(gate());
    expect(mocks.authenticate).toHaveBeenCalledTimes(1);
    changeAppState('background');
    vi.setSystemTime(Date.now() + LOCK_GRACE_MS - 1000);
    changeAppState('active');
    await screen.settle();
    expect(screen.has('Skrzynka')).toBe(true);
    expect(mocks.authenticate).toHaveBeenCalledTimes(1);
    mocks.authenticate.mockResolvedValueOnce(false);
    changeAppState('background');
    vi.setSystemTime(Date.now() + LOCK_GRACE_MS + 1000);
    changeAppState('active');
    await screen.settle();
    expect(mocks.authenticate).toHaveBeenCalledTimes(2);
    expect(screen.has('Skrzynka')).toBe(false);
    expect(alerts(screen)).toEqual([t('lock.failed')]);
  });

  it('ignores other changes of the state of the app', async () => {
    const screen = await mountNative(gate());
    changeAppState('inactive');
    changeAppState('background');
    changeAppState('active');
    await screen.settle();
    expect(screen.has('Skrzynka')).toBe(true);
    expect(mocks.authenticate).toHaveBeenCalledTimes(1);
  });

  it('opens the mailbox when the person turns the lock off in the settings while it is shut', async () => {
    mocks.authenticate.mockResolvedValue(false);
    const screen = await mountNative(gate());
    expect(screen.has('Skrzynka')).toBe(false);
    mocks.ui.settings.biometricLock = false;
    await screen.update(gate());
    expect(screen.has('Skrzynka')).toBe(true);
  });

  it('stops listening to the state of the app when it is closed', async () => {
    await mountNative(gate());
    expect(appStateListeners()).toBe(1);
    unmountAll();
    expect(appStateListeners()).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
