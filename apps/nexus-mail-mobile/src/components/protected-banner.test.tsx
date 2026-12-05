// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/protected-banner.test.tsx
// Responsibility:   Implements protected-banner.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator, type CryptoService, type MessageView, type OpenedContent, type ProtectedIndex } from '@nexus-mail/client-core';
import type { MailApi } from '@nexus-mail/jmap-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, unmountAll } from '../test-support/native-tree.js';

const mocks = vi.hoisted(() => ({ openMessageContent: vi.fn<(request: unknown) => Promise<OpenedContent | null>>() }));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('react-native', async () => (await import('../test-support/native-modules.js')).reactNative);
vi.mock('@nexus-mail/design-system/native-ui', async () => (await import('../test-support/native-modules.js')).nativeUi);
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  openMessageContent: mocks.openMessageContent,
}));

const { ProtectedBanner } = await import('./protected-banner.js');

const translator = createClientTranslator('pl', 'UTC');
const t = translator.t;

const view = (over: Partial<MessageView> = {}) =>
  ({ id: 'm1', encryption: 'none', signature: null, ...over }) as unknown as MessageView;

const opened = (over: Partial<OpenedContent> = {}, signature: Partial<OpenedContent['signature']> = {}): OpenedContent => ({
  text: 'Treść',
  html: null,
  attachments: [],
  protocol: 'openpgp',
  encrypted: true,
  signature: {
    state: 'valid',
    protocol: 'openpgp',
    signer: 'ABCD',
    signerEmail: 'jan@example.pl',
    differsFromSender: false,
    chainUnchecked: false,
    ...signature,
  },
  ...over,
});

const service = {} as CryptoService;
const mail = {} as Pick<MailApi, 'rawMessage'>;
const index = {} as ProtectedIndex;

async function show(message: MessageView, content: OpenedContent | null = null, onOpened = vi.fn()) {
  const screen = await mountNative(
    <ProtectedBanner view={message} service={service} mail={mail} index={index} translator={translator} opened={content} onOpened={onOpened} />,
  );
  return { screen, onOpened };
}

beforeEach(() => {
  mocks.openMessageContent.mockReset();
});

afterEach(() => {
  unmountAll();
});

describe('banner of a protected message', () => {
  it('shows nothing for a message that is neither encrypted nor signed', async () => {
    const { screen } = await show(view());
    expect(screen.root).toEqual([]);
  });

  it('says an OpenPGP message is encrypted and offers to decrypt it', async () => {
    const { screen } = await show(view({ encryption: 'pgp-mime' }));
    expect(screen.has(t('crypto.encryptedBanner', { protocol: t('crypto.protocolOpenpgp') }))).toBe(true);
    expect(screen.button(t('crypto.decrypt'))).toBeDefined();
    expect(screen.button(t('crypto.verifySignature'))).toBeUndefined();
  });

  it('says an S/MIME message is encrypted, by the encryption or by the signature of the message', async () => {
    const { screen } = await show(view({ encryption: 'smime' }));
    expect(screen.has(t('crypto.encryptedBanner', { protocol: t('crypto.protocolSmime') }))).toBe(true);
    unmountAll();
    const second = await show(view({ signature: 'smime' }));
    expect(second.screen.has(t('crypto.signedBanner', { protocol: t('crypto.protocolSmime') }))).toBe(true);
    expect(second.screen.button(t('crypto.verifySignature'))).toBeDefined();
  });

  it('opens the content on request, hands it over, and shows the button busy meanwhile', async () => {
    let finish: (content: OpenedContent | null) => void = () => undefined;
    mocks.openMessageContent.mockReturnValue(
      new Promise<OpenedContent | null>((resolve) => {
        finish = resolve;
      }),
    );
    const message = view({ encryption: 'pgp-mime' });
    const { screen, onOpened } = await show(message);
    await screen.press(t('crypto.decrypt'));
    expect(screen.button(t('crypto.decrypt'))?.props['loading']).toBe(true);
    expect(mocks.openMessageContent).toHaveBeenCalledWith({ service, mail, view: message, index });
    const content = opened();
    finish(content);
    await screen.settle();
    expect(onOpened).toHaveBeenCalledWith(content);
    expect(screen.button(t('crypto.decrypt'))?.props['loading']).toBe(false);
  });

  it('hands nothing over when there was nothing to open', async () => {
    mocks.openMessageContent.mockResolvedValue(null);
    const { screen, onOpened } = await show(view({ encryption: 'pgp-mime' }));
    await screen.press(t('crypto.decrypt'));
    expect(onOpened).not.toHaveBeenCalled();
    expect(screen.nodes('Text').some((node) => node.props['accessibilityRole'] === 'alert')).toBe(false);
  });

  it('explains why the content could not be opened', async () => {
    mocks.openMessageContent.mockRejectedValue(new Error('network'));
    const { screen } = await show(view({ encryption: 'pgp-mime' }));
    await screen.press(t('crypto.decrypt'));
    const alert = screen.nodes('Text').find((node) => node.props['accessibilityRole'] === 'alert');
    expect(alert).toBeDefined();
    expect(screen.textOf(alert!)).not.toBe('');
  });

  it('says the content was decrypted and the signature is valid, with the signer', async () => {
    const { screen } = await show(view({ encryption: 'pgp-mime' }), opened());
    expect(screen.has(t('crypto.decrypted'))).toBe(true);
    expect(screen.has(t('crypto.signatureValid', { signer: ': jan@example.pl' }))).toBe(true);
    expect(screen.button(t('crypto.decrypt'))).toBeUndefined();
  });

  it('shows a signature without a known signer address, and an invalid or unknown one', async () => {
    const first = await show(view({ encryption: 'pgp-mime' }), opened({}, { signerEmail: null, state: 'unknown-key' }));
    expect(first.screen.has(t('crypto.signatureUnknown', { signer: '' }))).toBe(true);
    unmountAll();
    const second = await show(view({ encryption: 'pgp-mime' }), opened({}, { state: 'invalid' }));
    expect(second.screen.has(t('crypto.signatureInvalid', { signer: ': jan@example.pl' }))).toBe(true);
  });

  it('shows nothing about the signature when the message has none, and not that it was decrypted when it was only signed', async () => {
    const { screen } = await show(view({ signature: 'pgp' }), opened({ encrypted: false }, { state: 'none' }));
    expect(screen.has(t('crypto.decrypted'))).toBe(false);
    expect(screen.lines()).toHaveLength(1);
  });

  it('warns when the signer is not the sender and when the chain was not checked', async () => {
    const { screen } = await show(view({ encryption: 'smime' }), opened({ protocol: 'smime' }, { differsFromSender: true, chainUnchecked: true }));
    expect(screen.has(t('crypto.signatureDiffers'))).toBe(true);
    expect(screen.has(t('crypto.chainUnchecked'))).toBe(true);
    unmountAll();
    const clean = await show(view({ encryption: 'smime' }), opened({ protocol: 'smime' }));
    expect(clean.screen.has(t('crypto.signatureDiffers'))).toBe(false);
    expect(clean.screen.has(t('crypto.chainUnchecked'))).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
