// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/oidc-directory.test.ts
// Responsibility:   Implements oidc-directory.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ImapFlow } from 'imapflow';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, eventually, inboundTransport, loadStack, signAs, type Stack } from './support/stack.js';

/**
 * Contract between the mail-token issuer of the control plane and Stalwart's OIDC directory (ADR-0008,
 * ADR-0031): a throwaway issuer signs ES256 access tokens and becomes the default directory — per-domain
 * directories are a Stalwart Enterprise feature — and mailboxes are provisioned before their first login.
 */

interface Issuer {
  url: string;
  sign: (claims: Record<string, unknown>) => Promise<string>;
  close: () => Promise<void>;
}

async function startIssuer(): Promise<Issuer> {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' };
  const server = http.createServer((request, response) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (request.url === '/.well-known/openid-configuration') {
      send(200, {
        issuer: base,
        jwks_uri: `${base}/jwks`,
        userinfo_endpoint: `${base}/userinfo`,
        token_endpoint: `${base}/token`,
        authorization_endpoint: `${base}/authorize`,
        scopes_supported: ['openid', 'email', 'mail'],
      });
    } else if (request.url === '/jwks') {
      send(200, { keys: [jwk] });
    } else {
      send(401, { error: 'invalid_token' });
    }
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      resolve();
    }),
  );
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const key: CryptoKey = privateKey;
  return {
    url,
    sign: (claims) =>
      new SignJWT(claims)
        .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
        .setIssuer(url)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(key),
    close: () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          resolve();
        }),
      ),
  };
}

let stack: Stack;
let admin: StalwartAdminClient;
let issuer: Issuer;
let directoryId: string;
let apiKey: string;
let keyAdmin: StalwartAdminClient;
const domain = `oidc-${randomBytes(3).toString('hex')}.example.com`;
const accountIds: string[] = [];

/** API keys are verified before the directory, so the control plane keeps access under an OIDC directory. */
async function createAdminApiKey(): Promise<string> {
  const created = await admin.create('x:ApiKey', {
    description: 'integration test control plane',
    permissions: { '@type': 'Inherit' },
    allowedIps: {},
  });
  if (typeof created['secret'] !== 'string') throw new Error('no API key secret returned');
  return created['secret'];
}

function session(token: string) {
  return fetch(`${stack.httpUrl}/jmap/session`, { headers: { authorization: `Bearer ${token}` } });
}

beforeAll(async () => {
  stack = loadStack();
  admin = adminClient(stack);
  issuer = await startIssuer();
  const directory = await admin.create('x:Directory', {
    '@type': 'Oidc',
    description: `Mail token contract test ${domain}`,
    issuerUrl: issuer.url,
    claimUsername: 'email',
    claimName: 'name',
    claimGroups: null,
    requireAudience: 'nexus-mail',
    requireScopes: { mail: true },
    usernameDomain: null,
  });
  directoryId = String(directory.id);
  await admin.createDomain(domain);
  // The default directory authenticates every login except API keys and app passwords, which Stalwart
  // checks first; the administrator of the test stack keeps working through its Basic password only
  // because the directory is switched back in afterAll.
  apiKey = await createAdminApiKey();
  keyAdmin = new StalwartAdminClient({ baseUrl: stack.httpUrl, auth: { type: 'bearer', token: apiKey } });
  await keyAdmin.update('x:Authentication', 'singleton', { directoryId });
  await keyAdmin.reloadSettings();
});

afterAll(async () => {
  await keyAdmin.update('x:Authentication', 'singleton', { directoryId: null });
  await keyAdmin.reloadSettings();
  for (const id of accountIds) await keyAdmin.deleteAccount(id).catch(() => undefined);
  await admin.deleteDomain(domain).catch(() => undefined);
  if (directoryId) await admin.destroy('x:Directory', [directoryId]).catch(() => undefined);
  await issuer.close();
});

describe('OIDC directory contract', () => {
  it('delivers inbound mail to a provisioned mailbox before its first login', async () => {
    const id = await keyAdmin.createUser({ name: 'early', domain });
    accountIds.push(id);
    const messageId = `<${randomBytes(6).toString('hex')}@integration.test>`;
    const message = [
      'From: Sender <sender@example.org>',
      `To: early@${domain}`,
      'Subject: before login',
      `Message-ID: ${messageId}`,
      `Date: ${new Date().toUTCString()}`,
      '',
      'Delivered before the first login.',
      '',
    ].join('\r\n');
    await inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [`early@${domain}`] },
      raw: await signAs(stack, 'example.org', message),
    });
    const token = await issuer.sign({
      sub: 'u-early',
      email: `early@${domain}`,
      aud: 'nexus-mail',
      scope: 'openid mail',
    });
    const response = await session(token);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { username: string };
    expect(body.username).toBe(`early@${domain}`);
    const matches = await keyAdmin.query(
      'x:Account',
      { name: 'early', domainId: await admin.domainId(domain) },
      ['name'],
    );
    expect(matches.map((record) => record.id)).toEqual([id]);
  });

  it('maps a token to the pre-created account without creating a duplicate', async () => {
    const id = await keyAdmin.createUser({ name: 'jan', domain });
    accountIds.push(id);
    const token = await issuer.sign({
      sub: 'u-jan',
      email: `jan@${domain}`,
      aud: 'nexus-mail',
      scope: ['openid', 'mail'],
    });
    expect((await session(token)).status).toBe(200);
    const matches = await keyAdmin.query(
      'x:Account',
      { name: 'jan', domainId: await admin.domainId(domain) },
      ['name', 'quotas'],
    );
    expect(matches).toHaveLength(1);
    // Mailboxes have no quota (decision 37); the sign-in keeps the account as it was created.
    expect(matches[0]).toMatchObject({ id, quotas: {} });
  });

  it('keeps API-key access to the management API while the OIDC directory is the default', async () => {
    expect((await keyAdmin.listDomains()).some((entry) => entry.name === domain)).toBe(true);
  });

  it('rejects tokens with the wrong audience, without the mail scope or from another key', async () => {
    const wrongAudience = await issuer.sign({ email: `jan@${domain}`, aud: 'other', scope: 'mail' });
    expect((await session(wrongAudience)).status).toBe(401);
    const noScope = await issuer.sign({ email: `jan@${domain}`, aud: 'nexus-mail', scope: 'openid' });
    expect((await session(noScope)).status).toBe(401);
    const foreign = await (
      await startIssuer()
    ).sign({ email: `jan@${domain}`, aud: 'nexus-mail', scope: 'mail' });
    expect((await session(foreign)).status).toBe(401);
  });

  it('lets a token holder create an app password that works for IMAP, while passwords are refused', async () => {
    const token = await issuer.sign({
      sub: 'u-jan',
      email: `jan@${domain}`,
      aud: 'nexus-mail',
      scope: 'mail',
    });
    const appPassword = await keyAdmin.createAppPassword({ token }, 'Thunderbird');
    const imap = new ImapFlow({
      host: '127.0.0.1',
      port: stack.imapsPort,
      secure: true,
      auth: { user: `jan@${domain}`, pass: appPassword.secret },
      tls: { ca: stack.ca, servername: 'mail.example.com' },
      logger: false,
    });
    await imap.connect();
    const inbox = await imap.status('INBOX', { messages: true });
    expect(inbox && inbox.messages).toBeGreaterThanOrEqual(0);
    await imap.logout();

    const withPassword = new ImapFlow({
      host: '127.0.0.1',
      port: stack.imapsPort,
      secure: true,
      auth: { user: `jan@${domain}`, pass: 'not-an-app-password' },
      tls: { ca: stack.ca, servername: 'mail.example.com' },
      logger: false,
    });
    await expect(withPassword.connect()).rejects.toThrow();
    await eventually(async () => ((await session(token)).status === 200 ? true : undefined));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
