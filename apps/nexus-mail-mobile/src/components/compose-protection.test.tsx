// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/compose-protection.test.tsx
// Responsibility:   Implements compose-protection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type ComposeSession,
  createClientTranslator,
  type CryptoService,
  type Protection,
  type RecipientKey,
} from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, type NativeRenderer, unmountAll } from '../test-support/native-tree.js';

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('react-native', async () => (await import('../test-support/native-modules.js')).reactNative);
vi.mock('@nexus-mail/design-system/native-ui', async () => (await import('../test-support/native-modules.js')).nativeUi);
vi.mock('@nexus-mail/client-core/react', async () => (await import('../test-support/native-modules.js')).clientCoreReact);

const { ComposeProtection } = await import('./compose-protection.js');

const translator = createClientTranslator('pl', 'UTC');
const t = translator.t;

interface Fields {
  to: string;
  cc: string;
  bcc: string;
  protection?: Protection;
}

const recipientKeys = vi.fn<(addresses: string[], protocol: string) => Promise<RecipientKey[]>>();

function setup(fields: Partial<Fields> = {}, own: { protocol: string }[] = []) {
  const update = vi.fn();
  const session = { fields: { to: '', cc: '', bcc: '', ...fields }, update } as unknown as ComposeSession;
  const service = {
    subscribe: () => () => undefined,
    snapshot: () => ({ own }),
    recipientKeys,
  } as unknown as CryptoService;
  const element = () => <ComposeProtection session={session} service={service} translator={translator} />;
  return { session, update, element };
}

async function show(fields: Partial<Fields> = {}, own: { protocol: string }[] = []) {
  const parts = setup(fields, own);
  const screen = await mountNative(parts.element());
  return { ...parts, screen };
}

const alerts = (screen: NativeRenderer) => screen.nodes('Text').filter((node) => node.props['accessibilityRole'] === 'alert');

/** Moves the clock past the pause before the keys of the recipients are looked up, and lets the answer arrive. */
async function pause(screen: NativeRenderer) {
  await vi.advanceTimersByTimeAsync(400);
  await screen.settle();
}

beforeEach(() => {
  vi.useFakeTimers();
  recipientKeys.mockReset();
  recipientKeys.mockResolvedValue([]);
});

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

describe('choices of protection', () => {
  it('starts with nothing chosen and OpenPGP selected', async () => {
    const { screen } = await show();
    expect(screen.button(t('crypto.encrypt'))?.props['selected']).toBe(false);
    expect(screen.button(t('crypto.sign'))?.props['selected']).toBe(false);
    expect(screen.button(t('crypto.protocolOpenpgp'))?.props['selected']).toBe(true);
    expect(screen.button(t('crypto.protocolSmime'))?.props['selected']).toBe(false);
    expect(alerts(screen)).toHaveLength(0);
    expect(screen.has(t('crypto.draftNote'))).toBe(false);
  });

  it('turns encryption and signing on and off, keeping the other choices', async () => {
    const { screen, update } = await show({ protection: { encrypt: true, sign: false, protocol: 'smime' } }, [{ protocol: 'smime' }]);
    await screen.press(t('crypto.encrypt'));
    expect(update).toHaveBeenLastCalledWith({ protection: { encrypt: false, sign: false, protocol: 'smime' } });
    await screen.press(t('crypto.sign'));
    expect(update).toHaveBeenLastCalledWith({ protection: { encrypt: true, sign: true, protocol: 'smime' } });
  });

  it('changes the protocol', async () => {
    const { screen, update } = await show();
    await screen.press(t('crypto.protocolSmime'));
    expect(update).toHaveBeenLastCalledWith({ protection: { encrypt: false, sign: false, protocol: 'smime' } });
    await screen.press(t('crypto.protocolOpenpgp'));
    expect(update).toHaveBeenLastCalledWith({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } });
  });

  it('warns that there is no key of the person for the chosen protocol, but only while something is to be protected', async () => {
    const { screen } = await show({ protection: { encrypt: false, sign: true, protocol: 'openpgp' } }, [{ protocol: 'smime' }]);
    expect(alerts(screen).map((node) => screen.textOf(node))).toEqual([t('crypto.noOwnKey')]);
    unmountAll();
    const covered = await show({ protection: { encrypt: true, sign: true, protocol: 'openpgp' } }, [{ protocol: 'openpgp' }]);
    expect(alerts(covered.screen)).toHaveLength(0);
    unmountAll();
    const idle = await show({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } }, []);
    expect(alerts(idle.screen)).toHaveLength(0);
  });
});

describe('keys of the recipients', () => {
  const encrypted: Protection = { encrypt: true, sign: false, protocol: 'openpgp' };

  it('looks the recipients up after a short pause, with the valid addresses of all three fields', async () => {
    recipientKeys.mockResolvedValue([
      { email: 'anna@example.pl', key: { id: 'k1' } },
      { email: 'jan@example.pl', key: null },
    ] as unknown as RecipientKey[]);
    const { screen } = await show(
      { to: 'anna@example.pl, nie-adres', cc: 'jan@example.pl', bcc: 'ola@example.pl', protection: encrypted },
      [{ protocol: 'openpgp' }],
    );
    expect(recipientKeys).not.toHaveBeenCalled();
    await pause(screen);
    expect(recipientKeys).toHaveBeenCalledWith(['anna@example.pl', 'jan@example.pl', 'ola@example.pl'], 'openpgp');
    expect(screen.has(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBe(true);
    expect(screen.has(t('crypto.recipientMissing', { address: 'jan@example.pl' }))).toBe(true);
    expect(screen.has(t('crypto.draftNote'))).toBe(true);
  });

  it('does not look anyone up when nothing is encrypted or there is no recipient', async () => {
    const plain = await show({ to: 'anna@example.pl' });
    await pause(plain.screen);
    unmountAll();
    const nobody = await show({ protection: encrypted });
    await pause(nobody.screen);
    expect(recipientKeys).not.toHaveBeenCalled();
    expect(nobody.screen.has(t('crypto.draftNote'))).toBe(true);
  });

  it('forgets the answer when encryption is turned off', async () => {
    recipientKeys.mockResolvedValue([{ email: 'anna@example.pl', key: { id: 'k1' } }] as unknown as RecipientKey[]);
    const first = setup({ to: 'anna@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    const screen = await mountNative(first.element());
    await pause(screen);
    expect(screen.has(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBe(true);
    const off = setup({ to: 'anna@example.pl', protection: { ...encrypted, encrypt: false } }, [{ protocol: 'openpgp' }]);
    await screen.update(off.element());
    expect(screen.has(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBe(false);
  });

  it('shows no recipients when the lookup fails', async () => {
    recipientKeys.mockRejectedValue(new Error('directory down'));
    const { screen } = await show({ to: 'anna@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    await pause(screen);
    expect(recipientKeys).toHaveBeenCalledTimes(1);
    expect(screen.lines().filter((line) => line.includes('anna@example.pl'))).toEqual([]);
  });

  it('ignores an answer that arrives after the recipients changed', async () => {
    let answer: (keys: RecipientKey[]) => void = () => undefined;
    recipientKeys.mockReturnValueOnce(
      new Promise<RecipientKey[]>((resolve) => {
        answer = resolve;
      }),
    );
    const first = setup({ to: 'anna@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    const screen = await mountNative(first.element());
    await vi.advanceTimersByTimeAsync(400);
    const second = setup({ to: 'jan@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    await screen.update(second.element());
    answer([{ email: 'anna@example.pl', key: { id: 'k1' } }] as unknown as RecipientKey[]);
    await screen.settle();
    expect(screen.has(t('crypto.recipientReady', { address: 'anna@example.pl' }))).toBe(false);
  });

  it('ignores a failure that arrives after the screen was closed', async () => {
    let fail: (error: Error) => void = () => undefined;
    recipientKeys.mockReturnValueOnce(
      new Promise<RecipientKey[]>((_resolve, reject) => {
        fail = reject;
      }),
    );
    const first = setup({ to: 'anna@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    const screen = await mountNative(first.element());
    await vi.advanceTimersByTimeAsync(400);
    unmountAll();
    fail(new Error('late'));
    await screen.settle();
    expect(recipientKeys).toHaveBeenCalledTimes(1);
    expect(screen.root).toEqual([]);
  });

  it('does not look up when the screen is closed during the pause', async () => {
    const { screen } = await show({ to: 'anna@example.pl', protection: encrypted }, [{ protocol: 'openpgp' }]);
    unmountAll();
    await vi.advanceTimersByTimeAsync(400);
    await screen.settle();
    expect(recipientKeys).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
