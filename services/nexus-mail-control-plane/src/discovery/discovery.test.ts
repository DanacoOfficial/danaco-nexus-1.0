// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/discovery/discovery.test.ts
// Responsibility:   Implements discovery.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';
import { hostOf, mtaStsSettings } from './discovery.service.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

/** A system domain is verified when it is created. */
async function verifiedDomain(name: string): Promise<void> {
  await api().post('/v1/domains').set(h.auth).send({ name }).expect(201);
}

beforeEach(async () => {
  h = await createHarness();
  await verifiedDomain('example.com');
  await api().post('/v1/domains').set(h.auth).send({ name: 'pending.example' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

describe('hostOf', () => {
  it('lower-cases and strips the port and a trailing dot', () => {
    expect(hostOf('MTA-STS.Example.COM.:8443')).toBe('mta-sts.example.com');
    expect(hostOf(undefined)).toBe('');
  });
});

describe('MTA-STS policy', () => {
  it('is served for the mta-sts host of a verified domain in the configured mode', async () => {
    const response = await api()
      .get('/.well-known/mta-sts.txt')
      .set('Host', 'mta-sts.example.com')
      .expect(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.text).toBe(
      ['version: STSv1', 'mode: testing', 'mx: mail.example.com', 'max_age: 604800', ''].join('\r\n'),
    );
    expect(mtaStsSettings({ MTA_STS_MODE: 'enforce' })).toEqual({
      mode: 'enforce',
      policyId: 'enforcev1',
      maxAgeSeconds: 604800,
    });
  });

  it('is refused for unknown, unverified and wrongly named hosts', async () => {
    for (const host of [
      'mta-sts.unknown.example',
      'mta-sts.pending.example',
      'autoconfig.example.com',
      'example.com',
    ]) {
      const response = await api().get('/.well-known/mta-sts.txt').set('Host', host).expect(404);
      expect(response.body.type).toContain('domain-not-found');
    }
    await api().get('/.well-known/mta-sts.txt').expect(404);
  });
});

describe('autoconfiguration', () => {
  it('describes IMAPS, POP3S and SMTP for the domain of the autoconfig host', async () => {
    const response = await api()
      .get('/mail/config-v1.1.xml')
      .set('Host', 'autoconfig.example.com')
      .expect(200);
    expect(response.headers['content-type']).toContain('application/xml');
    expect(response.text).toContain('<emailProvider id="example.com">');
    expect(response.text).toContain('<domain>example.com</domain>');
    for (const fragment of [
      '<incomingServer type="imap">',
      '<port>993</port>',
      '<incomingServer type="pop3">',
      '<port>995</port>',
      '<port>465</port>',
      '<port>587</port>',
      '<socketType>STARTTLS</socketType>',
      '<hostname>mail.example.com</hostname>',
      '<username>%EMAILADDRESS%</username>',
    ]) {
      expect(response.text).toContain(fragment);
    }
  });

  it('leaves POP3S out when the host does not offer it', async () => {
    await h.app.close();
    h = await createHarness({ OFFER_POP3: 'false' });
    await verifiedDomain('example.com');
    const response = await api()
      .get('/mail/config-v1.1.xml')
      .set('Host', 'autoconfig.example.com')
      .expect(200);
    expect(response.text).not.toContain('pop3');
  });

  it('is refused for hosts that are not the autoconfig host of a verified domain', async () => {
    await api().get('/mail/config-v1.1.xml').set('Host', 'autoconfig.pending.example').expect(404);
    await api().get('/mail/config-v1.1.xml').set('Host', 'mta-sts.example.com').expect(404);
  });

  it('answers Outlook autodiscover with the address from the request, escaped', async () => {
    const body =
      '<Autodiscover><Request><EMailAddress>a"b@example.com</EMailAddress></Request></Autodiscover>';
    const response = await api()
      .post('/autodiscover/autodiscover.xml')
      .set('Host', 'autodiscover.example.com')
      .set('Content-Type', 'text/xml')
      .send(body)
      .expect(200);
    expect(response.text).toContain('<Type>IMAP</Type>');
    expect(response.text).toContain('<Type>POP3</Type>');
    expect(response.text).toContain('<Type>SMTP</Type>');
    expect(response.text).toContain('<Server>mail.example.com</Server>');
    expect(response.text).toContain('<LoginName>a&#34;b@example.com</LoginName>');
  });

  it('answers autodiscover without a usable address with an empty login and refuses other hosts', async () => {
    const response = await api()
      .post('/autodiscover/autodiscover.xml')
      .set('Host', 'autodiscover.example.com')
      .send({})
      .expect(200);
    expect(response.text).toContain('<LoginName></LoginName>');
    await api()
      .post('/autodiscover/autodiscover.xml')
      .set('Host', 'autodiscover.pending.example')
      .expect(404);
  });
});

describe('certificate permission for the gateway', () => {
  it('allows the four service names of a verified domain only', async () => {
    for (const host of [
      'mta-sts.example.com',
      'autoconfig.example.com',
      'autodiscover.example.com',
      'openpgpkey.example.com',
    ]) {
      await api().get('/internal/tls-ask').query({ domain: host }).expect(200, { allowed: true });
    }
    for (const host of [
      'mail.example.com',
      'webmail.example.com',
      'mta-sts.pending.example',
      'autoconfig.unknown.example',
      'openpgpkey.pending.example',
    ]) {
      await api().get('/internal/tls-ask').query({ domain: host }).expect(404);
    }
    await api().get('/internal/tls-ask').expect(404);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
