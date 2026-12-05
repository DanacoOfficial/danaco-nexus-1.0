// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/reader-pane/protected-banner.test.tsx
// Responsibility:   Implements protected-banner.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { CryptoError, type MessageView, type OpenedContent } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, cleanup, has, render, settle, t } from '../../test-support/dom.js';

const mocks = vi.hoisted(() => ({ openMessageContent: vi.fn(), cryptoService: vi.fn() }));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  openMessageContent: mocks.openMessageContent,
}));
vi.mock('../../crypto.js', () => ({ cryptoService: mocks.cryptoService }));

const { ProtectedBanner } = await import('./protected-banner.js');

const view = (over: Partial<MessageView> = {}): MessageView => ({ id: 'e1', encryption: 'pgp-mime', signature: null, ...over }) as MessageView;
const content = (over: Partial<OpenedContent> = {}): OpenedContent => ({
  text: 'x',
  html: null,
  attachments: [],
  protocol: 'openpgp',
  encrypted: true,
  signature: { state: 'none', protocol: null, signer: null, signerEmail: null, differsFromSender: false, chainUnchecked: false },
  ...over,
});

const protectedIndex = { note: vi.fn() };
const app = {
  account: { mail: { rawMessage: vi.fn() } },
  ownAccount: { id: 'own' },
  replica: { repository: { protectedIndex } },
} as never;

beforeEach(() => {
  mocks.openMessageContent.mockReset();
  mocks.cryptoService.mockReset().mockReturnValue({ service: true });
});

afterEach(async () => {
  await cleanup();
});

describe('banner of a protected message', () => {
  it('shows nothing above a message that is neither encrypted nor signed', async () => {
    const container = await render(<ProtectedBanner view={view({ encryption: 'none' })} opened={null} onOpened={vi.fn()} />, app);
    expect(container.textContent).toBe('');
  });

  it('says the message is encrypted with the protocol it uses, and offers to decrypt it on this device', async () => {
    await render(<ProtectedBanner view={view()} opened={null} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.encryptedBanner', { protocol: t('crypto.protocolOpenpgp') }))).toBe(true);
    expect(button(t('crypto.decrypt'))).toBeTruthy();
    await cleanup();
    await render(<ProtectedBanner view={view({ encryption: 'smime' })} opened={null} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.encryptedBanner', { protocol: t('crypto.protocolSmime') }))).toBe(true);
  });

  it('says a message is only signed and offers to check the signature, naming S/MIME or OpenPGP', async () => {
    await render(<ProtectedBanner view={view({ encryption: 'none', signature: 'smime' })} opened={null} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.signedBanner', { protocol: t('crypto.protocolSmime') }))).toBe(true);
    expect(button(t('crypto.verifySignature'))).toBeTruthy();
    await cleanup();
    await render(<ProtectedBanner view={view({ encryption: 'none', signature: 'pgp' })} opened={null} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.signedBanner', { protocol: t('crypto.protocolOpenpgp') }))).toBe(true);
  });

  it('opens the content with the keys of the person and the index of the copy, and hands it over', async () => {
    const opened = content();
    mocks.openMessageContent.mockResolvedValue(opened);
    const onOpened = vi.fn();
    await render(<ProtectedBanner view={view()} opened={null} onOpened={onOpened} />, app);
    const { click } = await import('../../test-support/dom.js');
    await click(button(t('crypto.decrypt')));
    await settle();
    expect(mocks.cryptoService).toHaveBeenCalledWith({ id: 'own' });
    expect(mocks.openMessageContent).toHaveBeenCalledWith({
      service: { service: true },
      mail: { rawMessage: expect.anything() },
      view: view(),
      index: protectedIndex,
    });
    expect(onOpened).toHaveBeenCalledWith(opened);
  });

  it('hands nothing over when there is nothing to open, and explains a failure without technical text', async () => {
    const onOpened = vi.fn();
    mocks.openMessageContent.mockResolvedValueOnce(null);
    await render(<ProtectedBanner view={view()} opened={null} onOpened={onOpened} />, app);
    const { click } = await import('../../test-support/dom.js');
    await click(button(t('crypto.decrypt')));
    await settle();
    expect(onOpened).not.toHaveBeenCalled();
    mocks.openMessageContent.mockRejectedValueOnce(new CryptoError('not-for-me'));
    await click(button(t('crypto.decrypt')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('errors.cryptoNotForMe'));
    mocks.openMessageContent.mockResolvedValueOnce(null);
    await click(button(t('crypto.decrypt')));
    await settle();
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('reports what opening showed: decrypted, a valid signature of an address, a signer that is not the sender, an unchecked chain', async () => {
    const opened = content({
      signature: { state: 'valid', protocol: 'smime', signer: 'fp', signerEmail: 'ola@example.pl', differsFromSender: true, chainUnchecked: true },
    });
    await render(<ProtectedBanner view={view({ encryption: 'smime' })} opened={opened} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.decrypted'))).toBe(true);
    expect(has(t('crypto.signatureValid', { signer: ': ola@example.pl' }))).toBe(true);
    expect(has(t('crypto.signatureDiffers'))).toBe(true);
    expect(has(t('crypto.chainUnchecked'))).toBe(true);
    expect(() => button(t('crypto.decrypt'))).toThrow();
  });

  it('reports a signature that does not hold or whose key is unknown, and says nothing of a message that was not encrypted or signed inside', async () => {
    const invalid = content({
      encrypted: false,
      signature: { state: 'invalid', protocol: 'openpgp', signer: 'id', signerEmail: null, differsFromSender: false, chainUnchecked: false },
    });
    await render(<ProtectedBanner view={view({ encryption: 'none', signature: 'pgp' })} opened={invalid} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.signatureInvalid', { signer: '' }))).toBe(true);
    expect(has(t('crypto.decrypted'))).toBe(false);
    expect(has(t('crypto.signatureDiffers'))).toBe(false);
    await cleanup();
    const unknown = content({ signature: { ...invalid.signature, state: 'unknown-key' } });
    await render(<ProtectedBanner view={view()} opened={unknown} onOpened={vi.fn()} />, app);
    expect(has(t('crypto.signatureUnknown', { signer: '' }))).toBe(true);
    await cleanup();
    await render(<ProtectedBanner view={view()} opened={content()} onOpened={vi.fn()} />, app);
    expect(has(/podpis/i)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
