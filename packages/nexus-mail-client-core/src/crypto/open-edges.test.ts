// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/open-edges.test.ts
// Responsibility:   Implements open-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeIdentity, type TestIdentity } from '../test-support/certificates.js';
import { bytesOf, textOf } from './mime.js';
import { type OpenContext, openProtectedMessage } from './open.js';
import { pgpGenerate, pgpSignDetached } from './pgp.js';
import { type OutgoingMessage, protectWithSmime } from './protect.js';

const PASSPHRASE = 'dobre-haslo-1';

const outgoing = (): OutgoingMessage => ({
  headers: { from: 'anna@example.pl', to: ['ola@example.pl'], subject: 'Temat' },
  content: { text: 'Plain body', files: [] },
});

let anna: { privateKey: string; publicKey: string };
let annaSmime: TestIdentity;
let nameless: TestIdentity;

beforeAll(async () => {
  anna = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
  annaSmime = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
  nameless = await makeIdentity({ name: 'Bez adresu', serial: 9 });
}, 60_000);

const context = (over: Partial<OpenContext> = {}): OpenContext => ({
  sender: 'anna@example.pl',
  pgpSecrets: () => Promise.resolve([]),
  pgpSigners: () => [anna.publicKey],
  smimeIdentities: () => Promise.resolve([]),
  ...over,
});

describe('who an S/MIME signature is from', () => {
  it('names the first address of the certificate when none is the sender, and flags the difference', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: annaSmime });
    const other = await openProtectedMessage(raw, context({ sender: 'ktos@example.pl' }));
    expect(other?.signature).toMatchObject({ state: 'valid', signerEmail: 'anna@example.pl', differsFromSender: true });
    const noSender = await openProtectedMessage(raw, context({ sender: null }));
    expect(noSender?.signature).toMatchObject({ signerEmail: 'anna@example.pl', differsFromSender: false });
  });

  it('accepts a certificate that names no address, and learns no address from it', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: nameless });
    const learned = vi.fn();
    const trust = vi.fn<NonNullable<OpenContext['smimeTrust']>>(() => 'new');
    const opened = await openProtectedMessage(raw, context({ learnedCertificate: learned, smimeTrust: trust }));
    expect(opened?.signature).toMatchObject({ state: 'valid', signerEmail: null, differsFromSender: false });
    expect(learned).not.toHaveBeenCalled();
    expect(trust).toHaveBeenCalledWith(null, expect.any(String));
  });
});

describe('a signed message whose content cannot be opened', () => {
  it('is shown as signed, with the content as it is', async () => {
    const damaged = bytesOf('Content-Type: multipart/encrypted; protocol="application/pgp-encrypted"\r\n\r\nbody');
    const signature = await pgpSignDetached(damaged, { armored: anna.privateKey, passphrase: PASSPHRASE });
    const raw = bytesOf(
      [
        'Content-Type: multipart/signed; protocol="application/pgp-signature"; micalg=pgp-sha256; boundary="b1"',
        '',
        '--b1',
        textOf(damaged),
        '--b1',
        'Content-Type: application/pgp-signature',
        '',
        signature.replace(/\r?\n/g, '\r\n'),
        '--b1--',
        '',
      ].join('\r\n'),
    );
    const opened = await openProtectedMessage(raw, context());
    expect(opened).toMatchObject({ protocol: 'openpgp', encrypted: false });
    expect(opened?.signature.state).toBe('valid');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
