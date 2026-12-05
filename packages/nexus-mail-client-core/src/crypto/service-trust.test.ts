// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/service-trust.test.ts
// Responsibility:   Implements service-trust.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeIdentity, type TestIdentity } from '../test-support/certificates.js';
import { KeyRing } from './keyring.js';
import { type OutgoingMessage, protectWithSmime } from './protect.js';
import { CryptoService } from './service.js';
import { openVault } from './vault.js';

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

const outgoing = (): OutgoingMessage => ({
  headers: { from: 'anna@example.pl', to: ['jan@example.pl'], subject: 'Temat' },
  content: { text: 'Treść wiadomości', files: [] },
});

let anna: TestIdentity;
let impostor: TestIdentity;

beforeAll(async () => {
  anna = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
  impostor = await makeIdentity({ name: 'Podszywacz', alternativeEmails: ['anna@example.pl'], serial: 7 });
}, 60_000);

function build() {
  const ring = new KeyRing(memory(), openVault, 'a1');
  const service = new CryptoService({ ring, askPassphrase: () => Promise.resolve('dobre-haslo-1') });
  return { ring, service };
}

const signedBy = (identity: TestIdentity) => protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: identity });

describe('trust in the certificate of a sender', () => {
  it('believes the first certificate seen for an address and keeps it for answering', async () => {
    const { service } = build();
    const opened = await service.open(await signedBy(anna), 'anna@example.pl');
    expect(opened?.signature.state).toBe('valid');
    await vi.waitFor(() => {
      expect(service.snapshot().peers.some((peer) => peer.protocol === 'smime' && peer.email === 'anna@example.pl')).toBe(true);
    });
  });

  it('believes a certificate already known for the address', async () => {
    const { service } = build();
    await service.importPeer(anna.certificates);
    expect((await service.open(await signedBy(anna), 'anna@example.pl'))?.signature.state).toBe('valid');
  });

  it('does not believe a different certificate for an address that has one', async () => {
    const { service } = build();
    await service.importPeer(anna.certificates);
    const opened = await service.open(await signedBy(impostor), 'anna@example.pl');
    expect(opened?.signature.state).toBe('unknown-key');
  });

  it('keeps the first certificate when a later message brings another one', async () => {
    const { service } = build();
    await service.open(await signedBy(anna), 'anna@example.pl');
    await vi.waitFor(() => {
      expect(service.snapshot().peers).toHaveLength(1);
    });
    await service.open(await signedBy(impostor), 'anna@example.pl');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(service.snapshot().peers).toHaveLength(1);
  });

  it('opens a message without a known sender', async () => {
    const { service } = build();
    const opened = await service.open(await signedBy(anna), null);
    expect(opened?.signature.state).toBe('valid');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
