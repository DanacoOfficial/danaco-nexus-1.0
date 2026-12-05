// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/system-domains.test.ts
// Responsibility:   Implements system-domains.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { dkimPublicKeyValue, tlsaSpkiSha256, type ZoneRecord } from '@nexus-mail/dns-zone';
import { StalwartError } from '@nexus-mail/stalwart-client';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
});
afterEach(async () => {
  await h.app.close();
});

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({
  type: 'spki',
  format: 'pem',
});
const ed = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' });

/** The state of the host server: the domain and the keys its plan created (Ed25519 and RSA, both active). */
function serverWithPlanKeys(): void {
  h.stalwart.domains.set('example.com', 'd-served');
  h.stalwart.dkim.set('k-r', {
    domain: 'example.com',
    selector: 'r202609',
    stage: 'active',
    algorithm: 'rsa-sha256',
    dnsPublicKey: dkimPublicKeyValue(String(rsa), 'rsa-sha256'),
  });
  h.stalwart.dkim.set('k-e', {
    domain: 'example.com',
    selector: 'e202609',
    stage: 'active',
    algorithm: 'ed25519-sha256',
    dnsPublicKey: `v=DKIM1; k=ed25519; p=${dkimPublicKeyValue(String(ed), 'ed25519-sha256')}`,
  });
}

async function adoptSystemDomain(): Promise<void> {
  serverWithPlanKeys();
  h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
}

describe('DKIM keys of a system domain', () => {
  it('takes over the keys the server plan created, without creating others', async () => {
    serverWithPlanKeys();
    h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
    const { body } = await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    expect(body.dkim).toEqual([
      { selector: 'e202609', algorithm: 'ed25519-sha256', stage: 'active' },
      { selector: 'r202609', algorithm: 'rsa-sha256', stage: 'active' },
    ]);
    expect(h.stalwart.dkim.size).toBe(2);
    const dns = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    const texts = (dns.body.records as ZoneRecord[])
      .filter((entry) => entry.purpose === 'dkim')
      .map((entry) => (entry.record as { text: string }).text);
    expect(texts).toHaveLength(2);
    expect(texts.some((text) => text.includes(dkimPublicKeyValue(String(rsa), 'rsa-sha256')))).toBe(true);
    expect(texts.some((text) => text.includes(dkimPublicKeyValue(String(ed), 'ed25519-sha256')))).toBe(true);
  });

  it('rotates adopted keys: a new pair first, then it signs and the old pair retires', async () => {
    await adoptSystemDomain();
    const rotated = await api().post('/v1/domains/example.com/dkim/rotate').set(h.auth).send().expect(200);
    expect(rotated.body.dkim.filter((key: { stage: string }) => key.stage === 'pending')).toHaveLength(2);
    const dns = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    h.dns.publish((dns.body.records as ZoneRecord[]).map((entry) => entry.record));
    const advanced = await api().post('/v1/domains/example.com/dkim/advance').set(h.auth).expect(200);
    const stages = Object.fromEntries(
      advanced.body.dkim.map((key: { selector: string; stage: string }) => [key.selector, key.stage]),
    );
    expect(stages['r202609']).toBe('retiring');
    expect(stages['e202609']).toBe('retiring');
    expect(Object.values(stages).filter((stage) => stage === 'active')).toHaveLength(2);
    expect(h.stalwart.dkim.get('k-r')?.stage).toBe('retiring');
    h.now.value = new Date(h.now.value.getTime() + 8 * 24 * 3600 * 1000);
    await api().post('/v1/domains/example.com/dkim/advance').set(h.auth).expect(200);
    expect(h.stalwart.dkim.has('k-r')).toBe(false);
    expect(h.stalwart.dkim.size).toBe(2);
  });

  it('leaves out keys whose public part cannot be read and creates a pair when none is active', async () => {
    h.stalwart.domains.set('example.com', 'd-served');
    h.stalwart.dkim.set('k-bad', {
      domain: 'example.com',
      selector: 'x1',
      stage: 'active',
      algorithm: 'rsa-sha256',
      dnsPublicKey: 'not-a-key',
    });
    h.stalwart.dkim.set('k-old', {
      domain: 'example.com',
      selector: 'x0',
      stage: 'retired',
      algorithm: 'rsa-sha256',
      dnsPublicKey: dkimPublicKeyValue(String(rsa), 'rsa-sha256'),
    });
    h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
    const { body } = await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    expect(body.dkim).toHaveLength(2);
    expect(body.dkim.map((key: { selector: string }) => key.selector).sort()).toEqual([
      'nm202609e',
      'nm202609r',
    ]);
  });
});

describe('report authorizations', () => {
  it('lists one TXT record per verified customer domain for the report domain zone', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    await api().post('/v1/domains').set(h.auth).send({ name: 'klient.example' }).expect(201);
    const none = await api().get('/v1/domains/report-authorizations').set(h.auth).expect(200);
    expect(none.body.records).toEqual([]);

    const dns = await api().get('/v1/domains/klient.example/dns').set(h.auth).expect(200);
    h.dns.publish((dns.body.records as ZoneRecord[]).map((entry) => entry.record));
    await api().post('/v1/domains/klient.example/verify').set(h.auth).expect(200);

    const { body } = await api().get('/v1/domains/report-authorizations').set(h.auth).expect(200);
    expect(body.records).toEqual([
      {
        record: {
          type: 'TXT',
          name: 'klient.example._report._dmarc.example.com.',
          ttl: 3600,
          text: 'v=DMARC1',
        },
        purpose: 'dmarc',
        required: false,
      },
    ]);
    expect(body.zoneFile).toContain('klient.example._report._dmarc.example.com.');
    await api().get('/v1/domains/report-authorizations').expect(401);
  });
});

describe('MTA-STS settings of the domain records', () => {
  it('publish the configured mode with an id that changes with it', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const testing = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    const txt = (records: ZoneRecord[]) =>
      records
        .filter((entry) => entry.record.name === '_mta-sts.example.com.')
        .map((entry) => (entry.record as { text: string }).text);
    expect(txt(testing.body.records)).toEqual(['v=STSv1; id=testingv1']);

    await h.app.close();
    h = await createHarness({ MTA_STS_MODE: 'enforce' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const enforce = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    expect(txt(enforce.body.records)).toEqual(['v=STSv1; id=enforcev1']);
  });

  it('include the openpgpkey host served by the control plane', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const { body } = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    expect((body.records as ZoneRecord[]).some((entry) => entry.record.name === 'openpgpkey.example.com.')).toBe(
      true,
    );
  });
});

describe('DANE record of the mail host', () => {
  const directory = mkdtempSync(join(tmpdir(), 'dane-'));
  afterAll(() => rmSync(directory, { recursive: true, force: true }));
  const certificatePath = join(directory, 'cert.pem');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:P-256',
      '-nodes',
      '-days',
      '1',
      '-subj',
      '/CN=mail.example.com',
      '-keyout',
      join(directory, 'key.pem'),
      '-out',
      certificatePath,
    ],
    { stdio: 'ignore' },
  );
  const tlsa = (records: ZoneRecord[]) => records.filter((entry) => entry.record.type === 'TLSA');

  it('is not published unless a certificate is configured', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const { body } = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    expect(tlsa(body.records)).toEqual([]);
  });

  it('pins the key of the configured certificate for the platform domains', async () => {
    await h.app.close();
    h = await createHarness({ DANE_CERTIFICATE_PATH: certificatePath });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const { body } = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    expect(tlsa(body.records).map((entry) => entry.record)).toEqual([
      expect.objectContaining({
        name: '_25._tcp.mail.example.com.',
        usage: 3,
        selector: 1,
        matchingType: 1,
        certificateHex: tlsaSpkiSha256(readFileSync(certificatePath, 'utf8')),
      }),
    ]);
  });

  it('is left out of the zone of a customer domain, which cannot publish into the platform zone', async () => {
    await h.app.close();
    h = await createHarness({ DANE_CERTIFICATE_PATH: certificatePath });
    await api().post('/v1/domains').set(h.auth).send({ name: 'klient.example' }).expect(201);
    const { body } = await api().get('/v1/domains/klient.example/dns').set(h.auth).expect(200);
    expect(tlsa(body.records)).toEqual([]);
  });

  it('is left out, with a warning only, when the certificate file cannot be read', async () => {
    await h.app.close();
    h = await createHarness({ DANE_CERTIFICATE_PATH: join(directory, 'missing.pem') });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const { body } = await api().get('/v1/domains/example.com/dns').set(h.auth).expect(200);
    expect(tlsa(body.records)).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
