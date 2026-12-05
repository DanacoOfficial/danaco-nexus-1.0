// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/read.test.ts
// Responsibility:   Implements read.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { MessageView } from '../message-view.js';
import { openMessageContent, signatureKey, viewOfOpened } from './read.js';
import type { CryptoService } from './service.js';
import { NO_SIGNATURE, type OpenedContent } from './types.js';

const view = (over: Partial<MessageView> = {}): MessageView =>
  ({
    id: 'e1',
    blobId: 'b1',
    from: { name: 'Anna', email: 'anna@example.pl' },
    text: 'ciphertext text',
    html: null,
    attachments: [{ blobId: 'x', name: 'old', type: 'text/plain', size: 1, cid: null }],
    inline: [],
    encryption: 'smime',
    signature: null,
    autocrypt: 'addr=anna@example.pl',
    ...over,
  }) as MessageView;

const content = (over: Partial<OpenedContent> = {}): OpenedContent => ({
  text: 'Plain',
  html: '<p>Plain</p>',
  attachments: [],
  signature: NO_SIGNATURE,
  protocol: 'openpgp',
  encrypted: true,
  ...over,
});

function fakes(result: OpenedContent | null = content()) {
  const service = {
    noteAutocrypt: vi.fn(() => Promise.resolve()),
    openText: vi.fn(() => Promise.resolve(result)),
    open: vi.fn(() => Promise.resolve(result)),
  };
  const mail = { rawMessage: vi.fn(() => Promise.resolve(new Response(new Uint8Array([1, 2, 3]).buffer))) };
  return { service, mail, run: (v: MessageView, index?: { note: ReturnType<typeof vi.fn> }) =>
    openMessageContent({ service: service as unknown as CryptoService, mail: mail as never, view: v, index: index as never }) };
}

describe('opening the content of a message', () => {
  it('fetches the source of an encrypted message and opens it, noting the key the sender offers', async () => {
    const { service, mail, run } = fakes();
    const note = vi.fn(() => Promise.resolve());
    const opened = await run(view(), { note });
    expect(opened).toEqual(content());
    expect(service.noteAutocrypt).toHaveBeenCalledWith('addr=anna@example.pl', 'anna@example.pl');
    expect(mail.rawMessage).toHaveBeenCalledWith('b1', 'message.eml');
    expect(service.open).toHaveBeenCalledWith(new Uint8Array([1, 2, 3]), 'anna@example.pl');
    expect(note).toHaveBeenCalledWith('e1', 'Plain');
  });

  it('does not index a message that is only signed, and survives an index that fails', async () => {
    const signedOnly = fakes(content({ encrypted: false }));
    const note = vi.fn(() => Promise.resolve());
    await signedOnly.run(view({ encryption: 'none', signature: 'smime' }), { note });
    expect(note).not.toHaveBeenCalled();
    const failing = fakes();
    await expect(failing.run(view(), { note: vi.fn(() => Promise.reject(new Error('full'))) })).resolves.toEqual(content());
  });

  it('opens an inline OpenPGP message from its text without fetching the source', async () => {
    const inline = fakes();
    await inline.run(view({ encryption: 'pgp-inline', from: null, autocrypt: null }));
    expect(inline.service.openText).toHaveBeenCalledWith('ciphertext text', null);
    expect(inline.mail.rawMessage).not.toHaveBeenCalled();
    const signedInline = fakes();
    await signedInline.run(view({ encryption: 'none', signature: 'pgp', blobId: '' }));
    expect(signedInline.service.openText).toHaveBeenCalled();
  });

  it('opens a message read from a file from its text', async () => {
    const fromFile = fakes();
    await fromFile.run(view({ blobId: '' }));
    expect(fromFile.service.openText).toHaveBeenCalled();
    expect(fromFile.service.open).not.toHaveBeenCalled();
  });

  it('returns nothing for a message that is neither encrypted nor signed', async () => {
    const plain = fakes();
    expect(await plain.run(view({ encryption: 'none', signature: null }))).toBeNull();
    expect(plain.service.open).not.toHaveBeenCalled();
  });
});

describe('signature report for the screen', () => {
  it('names the text for each state', () => {
    const states = ['valid', 'invalid', 'unknown-key', 'none'] as const;
    expect(states.map((state) => signatureKey({ ...NO_SIGNATURE, state }))).toEqual([
      'crypto.signatureValid',
      'crypto.signatureInvalid',
      'crypto.signatureUnknown',
      null,
    ]);
  });
});

describe('the message as the reader shows it after opening', () => {
  const attachment = (name: string, cid: string | null) => ({ name, type: 'image/png', bytes: new Uint8Array([name.length]), cid });

  it('takes text and HTML from the opened content and serves attachments from memory', () => {
    const shown = viewOfOpened(view(), content({ attachments: [attachment('a.png', null), attachment('logo.png', 'logo@x')] }));
    expect(shown.view.text).toBe('Plain');
    expect(shown.view.html).toBe('<p>Plain</p>');
    expect(shown.view.attachments).toEqual([{ blobId: 'opened:0', name: 'a.png', type: 'image/png', size: 1, cid: null }]);
    expect(shown.view.inline).toEqual([{ blobId: 'opened:1', name: 'logo.png', type: 'image/png', size: 1, cid: 'logo@x' }]);
    expect(shown.bytesOf('opened:0')).toEqual(new Uint8Array([5]));
    expect(shown.bytesOf('opened:1')).toEqual(new Uint8Array([8]));
  });

  it('knows no bytes for a blob that is not one of the opened attachments', () => {
    const shown = viewOfOpened(view(), content({ attachments: [attachment('a.png', null)] }));
    expect(shown.bytesOf('server-blob')).toBeNull();
    expect(shown.bytesOf('opened:7')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
