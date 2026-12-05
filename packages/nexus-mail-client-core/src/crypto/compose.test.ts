// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/compose.test.ts
// Responsibility:   Implements compose.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { ComposeFields } from '../composer.js';
import { sessionProtector } from './compose.js';
import type { CryptoService } from './service.js';
import { CryptoError } from './types.js';

const identity = { id: 'i1', name: 'Anna', email: 'anna@example.pl' } as never;

const fields = (over: Partial<ComposeFields> = {}): ComposeFields =>
  ({
    identityId: 'i1',
    to: 'Ola <ola@example.pl>, ewa@example.pl',
    cc: 'kot@example.pl',
    bcc: 'ukryty@example.pl',
    replyTo: '',
    subject: 'Temat',
    text: 'Treść',
    html: null,
    attachments: [],
    inlineImages: [],
    inReplyTo: [],
    references: [],
    protection: { encrypt: true, sign: true, protocol: 'openpgp' },
    ...over,
  }) as ComposeFields;

function build(options: { autocrypt?: string | null; identities?: unknown[] } = {}) {
  const service = {
    autocryptFor: vi.fn(() => Promise.resolve(options.autocrypt ?? null)),
    protect: vi.fn((_message: unknown, _how: unknown, _input: unknown) => Promise.resolve(new Uint8Array([7]))),
  };
  const loadBlob = vi.fn((blobId: string) => Promise.resolve(new Uint8Array([blobId.length])));
  const protect = sessionProtector({
    service: service as unknown as CryptoService,
    identities: () => (options.identities ?? [identity]) as never,
    loadBlob,
    newMessageId: (domain) => `<fixed@${domain}>`,
  });
  return { service, loadBlob, protect };
}

const sentMessage = (service: { protect: { mock: { calls: unknown[][] } } }) =>
  service.protect.mock.calls[0]![0] as { headers: Record<string, unknown>; content: { text: string; html: string | null; files: unknown[] } };

describe('session protector', () => {
  it('leaves a message without protection, or a draft that is only to be signed, in its plain form', async () => {
    const { protect, service } = build();
    expect(await protect(fields({ protection: undefined }), 'send')).toBeNull();
    expect(await protect(fields({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } }), 'send')).toBeNull();
    expect(await protect(fields({ protection: { encrypt: false, sign: true, protocol: 'openpgp' } }), 'draft')).toBeNull();
    expect(service.protect).not.toHaveBeenCalled();
  });

  it('never falls back to the plain form when the identity is gone', async () => {
    const { protect } = build({ identities: [] });
    await expect(protect(fields(), 'send')).rejects.toBeInstanceOf(CryptoError);
    await expect(protect(fields(), 'send')).rejects.toMatchObject({ reason: 'no-key' });
  });

  it('builds the headers, the content and the envelope of the message', async () => {
    const { protect, service, loadBlob } = build({ autocrypt: 'addr=anna@example.pl; keydata=AQID' });
    const result = await protect(
      fields({
        replyTo: 'odpowiedz@example.pl',
        importance: 'high',
        readReceipt: true,
        html: '<p>Treść</p>',
        inReplyTo: ['<a@x>'],
        references: ['<a@x>'],
        attachments: [{ blobId: 'blob-1', name: 'plik.txt', type: 'text/plain', size: 1 }],
        inlineImages: [{ blobId: 'blob-22', name: 'logo.png', type: 'image/png', cid: 'logo@x' }],
      } as Partial<ComposeFields>),
      'send',
    );
    expect(result).toEqual({
      message: new Uint8Array([7]),
      from: 'anna@example.pl',
      recipients: ['ola@example.pl', 'ewa@example.pl', 'kot@example.pl', 'ukryty@example.pl'],
    });
    const sent = sentMessage(service);
    expect(sent.headers).toMatchObject({
      from: 'Anna <anna@example.pl>',
      to: ['Ola <ola@example.pl>', 'ewa@example.pl'],
      cc: ['kot@example.pl'],
      subject: 'Temat',
      messageId: '<fixed@example.pl>',
      inReplyTo: ['<a@x>'],
      references: ['<a@x>'],
      extra: [
        ['Autocrypt', 'addr=anna@example.pl; keydata=AQID'],
        ['Reply-To', 'odpowiedz@example.pl'],
        ['Importance', 'high'],
        ['Disposition-Notification-To', 'anna@example.pl'],
      ],
    });
    expect(sent.content).toMatchObject({ text: 'Treść', html: '<p>Treść</p>' });
    expect(sent.content.files).toEqual([
      { name: 'plik.txt', type: 'text/plain', bytes: new Uint8Array([6]) },
      { name: 'logo.png', type: 'image/png', bytes: new Uint8Array([7]), cid: 'logo@x' },
    ]);
    expect(service.protect.mock.calls[0]![2]).toEqual({
      sender: 'anna@example.pl',
      recipients: ['ola@example.pl', 'ewa@example.pl', 'kot@example.pl', 'ukryty@example.pl'],
      draft: false,
    });
    expect(loadBlob).toHaveBeenCalledTimes(2);
  });

  it('adds only the headers that apply and writes an unusual sender name as an encoded word', async () => {
    const { protect, service } = build({ identities: [{ id: 'i1', name: 'Zażółć', email: 'anna@example.pl' }] });
    await protect(fields({ importance: 'normal', replyTo: 'Łódź <lodz@example.pl>' } as Partial<ComposeFields>), 'send');
    const sent = sentMessage(service);
    expect(sent.headers['from']).toMatch(/^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?= <anna@example\.pl>$/);
    expect(sent.headers['extra']).toEqual([['Reply-To', expect.stringMatching(/^=\?UTF-8\?B\?.*<lodz@example\.pl>$/)]]);
  });

  it('protects a draft for the sender alone and does not sign it', async () => {
    const { protect, service } = build();
    await protect(fields(), 'draft');
    expect(service.protect.mock.calls[0]![1]).toEqual({ encrypt: true, sign: false, protocol: 'openpgp' });
    expect(service.protect.mock.calls[0]![2]).toMatchObject({ draft: true });
  });

  it('fetches an attachment once while the draft is saved again and again', async () => {
    const { protect, loadBlob } = build();
    const withFile = fields({ attachments: [{ blobId: 'blob-1', name: 'a', type: 'text/plain', size: 1 }] } as Partial<ComposeFields>);
    await protect(withFile, 'draft');
    await protect(withFile, 'draft');
    expect(loadBlob).toHaveBeenCalledTimes(1);
  });

  it('makes a message ID from a random value when none is supplied', async () => {
    const service = { autocryptFor: vi.fn(() => Promise.resolve(null)), protect: vi.fn(() => Promise.resolve(new Uint8Array())) };
    const protect = sessionProtector({
      service: service as unknown as CryptoService,
      identities: () => [identity],
      loadBlob: () => Promise.resolve(new Uint8Array()),
    });
    await protect(fields(), 'send');
    const sent = (service.protect.mock.calls as unknown as [{ headers: { messageId: string } }][])[0]![0];
    expect(sent.headers.messageId).toMatch(/^<[0-9a-f-]{36}@example\.pl>$/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
