// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/passphrase-prompt.test.tsx
// Responsibility:   Implements passphrase-prompt.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator, type OwnKey } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, type NativeRenderer, unmountAll } from '../test-support/native-tree.js';

type Ask = (key: OwnKey) => Promise<string | null>;

const mocks = vi.hoisted(() => ({ setPassphraseHandler: vi.fn<(handler: unknown) => void>() }));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('react-native', async () => (await import('../test-support/native-modules.js')).reactNative);
vi.mock('@nexus-mail/design-system/native-ui', async () => (await import('../test-support/native-modules.js')).nativeUi);
vi.mock('../runtime/crypto', () => ({ setPassphraseHandler: mocks.setPassphraseHandler }));

const { PassphrasePrompt } = await import('./passphrase-prompt.js');

const translator = createClientTranslator('pl', 'UTC');
const t = translator.t;

const key = (over: Partial<OwnKey> = {}) => ({ id: 'k1', name: 'Klucz służbowy', emails: ['anna@example.pl'], ...over }) as unknown as OwnKey;

const handler = (): Ask => mocks.setPassphraseHandler.mock.calls[0]![0] as Ask;
const dialog = (screen: NativeRenderer) => screen.nodes('Dialog')[0];

async function ask(screen: NativeRenderer, which = key()) {
  const answer = handler()(which);
  await screen.settle();
  return { answer };
}

beforeEach(() => {
  mocks.setPassphraseHandler.mockReset();
});

afterEach(() => {
  unmountAll();
});

describe('passphrase prompt', () => {
  it('registers itself as the one that asks, and shows nothing until a key is asked for', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    expect(mocks.setPassphraseHandler).toHaveBeenCalledTimes(1);
    expect(dialog(screen)).toBeUndefined();
  });

  it('names the key by its first address, or by its name when it has none', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    await ask(screen);
    expect(dialog(screen)?.props['title']).toBe(t('crypto.passphrasePrompt', { name: 'anna@example.pl' }));
    await screen.press(t('actions.cancel'));
    await ask(screen, key({ emails: [] }));
    expect(dialog(screen)?.props['title']).toBe(t('crypto.passphrasePrompt', { name: 'Klucz służbowy' }));
  });

  it('answers with the typed passphrase when the person unlocks, and closes', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    const { answer } = await ask(screen);
    await screen.enter(t('crypto.generatePassphrase'), 'tajne hasło');
    await screen.press(t('crypto.unlock'));
    expect(await answer).toBe('tajne hasło');
    expect(dialog(screen)).toBeUndefined();
  });

  it('answers with the typed passphrase when the person confirms on the keyboard', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    const { answer } = await ask(screen);
    await screen.enter(t('crypto.generatePassphrase'), 'hasło');
    await screen.submit(t('crypto.generatePassphrase'));
    expect(await answer).toBe('hasło');
  });

  it('does not answer an empty passphrase', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    const settled = vi.fn();
    const { answer } = await ask(screen);
    void answer.then(settled);
    await screen.press(t('crypto.unlock'));
    await screen.submit(t('crypto.generatePassphrase'));
    await screen.settle();
    expect(settled).not.toHaveBeenCalled();
    expect(dialog(screen)).toBeDefined();
  });

  it('answers that there is no passphrase when the person cancels or closes the dialog', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    const { answer: cancelled } = await ask(screen);
    await screen.press(t('actions.cancel'));
    expect(await cancelled).toBeNull();
    const { answer: closed } = await ask(screen);
    (dialog(screen)!.props['onClose'] as () => void)();
    await screen.settle();
    expect(await closed).toBeNull();
    expect(dialog(screen)).toBeUndefined();
  });

  it('forgets what was typed when the next key is asked for', async () => {
    const screen = await mountNative(<PassphrasePrompt translator={translator} />);
    await ask(screen);
    await screen.enter(t('crypto.generatePassphrase'), 'stare');
    await ask(screen, key({ id: 'k2' }));
    expect(screen.field(t('crypto.generatePassphrase'))?.props['value']).toBe('');
  });

  it('stops asking when it is removed', async () => {
    await mountNative(<PassphrasePrompt translator={translator} />);
    unmountAll();
    expect(mocks.setPassphraseHandler).toHaveBeenLastCalledWith(null);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
