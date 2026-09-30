import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportJWK, generateKeyPair, SignJWT, type KeyObject } from 'jose';
import { SignedXml } from 'xml-crypto';

async function readBody(request: IncomingMessage): Promise<URLSearchParams> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return new URLSearchParams(Buffer.concat(chunks).toString());
}

async function listen(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
): Promise<{ server: Server; url: string }> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

export interface IdpUser {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
}

/**
 * Minimal OpenID Connect provider (authorization code + PKCE, RS256 ID tokens). The browser step
 * is skipped: /authorize answers at once for `nextUser`, which is what a user completing the
 * provider's login would produce.
 */
export class TestOidcProvider {
  url = '';
  nextUser: IdpUser = {
    sub: 'sub-1',
    email: 'user@example.test',
    email_verified: true,
    name: 'Test User',
  };
  private server!: Server;
  private privateKey!: KeyObject;
  private jwk: Record<string, unknown> = {};
  private readonly codes = new Map<
    string,
    { user: IdpUser; nonce: string; challenge: string; clientId: string; redirectUri: string }
  >();

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  async start(): Promise<void> {
    const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
    this.privateKey = privateKey as KeyObject;
    this.jwk = { ...(await exportJWK(publicKey)), kid: 'idp-1', alg: 'RS256', use: 'sig' };
    ({ server: this.server, url: this.url } = await listen(
      (req, res) => void this.handle(req, res),
    ));
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  private json(res: ServerResponse, status: number, body: unknown) {
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  }

  private async handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', this.url);
    if (url.pathname === '/.well-known/openid-configuration') {
      return this.json(res, 200, {
        issuer: this.url,
        authorization_endpoint: `${this.url}/authorize`,
        token_endpoint: `${this.url}/token`,
        jwks_uri: `${this.url}/jwks`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['client_secret_post'],
      });
    }
    if (url.pathname === '/jwks') return this.json(res, 200, { keys: [this.jwk] });
    if (url.pathname === '/authorize') {
      const code = randomBytes(16).toString('hex');
      this.codes.set(code, {
        user: this.nextUser,
        nonce: url.searchParams.get('nonce') ?? '',
        challenge: url.searchParams.get('code_challenge') ?? '',
        clientId: url.searchParams.get('client_id') ?? '',
        redirectUri: url.searchParams.get('redirect_uri') ?? '',
      });
      const redirect = new URL(url.searchParams.get('redirect_uri')!);
      redirect.searchParams.set('code', code);
      redirect.searchParams.set('state', url.searchParams.get('state') ?? '');
      redirect.searchParams.set('iss', this.url);
      res.writeHead(302, { location: redirect.toString() }).end();
      return;
    }
    if (url.pathname === '/token' && req.method === 'POST') {
      const body = await readBody(req);
      const grant = this.codes.get(body.get('code') ?? '');
      this.codes.delete(body.get('code') ?? '');
      const verifierOk =
        grant &&
        createHash('sha256')
          .update(body.get('code_verifier') ?? '')
          .digest('base64url') === grant.challenge;
      if (
        !grant ||
        !verifierOk ||
        body.get('client_id') !== this.clientId ||
        body.get('client_secret') !== this.clientSecret ||
        body.get('redirect_uri') !== grant.redirectUri
      ) {
        return this.json(res, 400, { error: 'invalid_grant' });
      }
      const idToken = await new SignJWT({ ...grant.user, nonce: grant.nonce })
        .setProtectedHeader({ alg: 'RS256', kid: 'idp-1' })
        .setIssuer(this.url)
        .setAudience(this.clientId)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(this.privateKey);
      return this.json(res, 200, {
        access_token: randomBytes(16).toString('hex'),
        token_type: 'Bearer',
        expires_in: 300,
        id_token: idToken,
      });
    }
    this.json(res, 404, { error: 'not_found' });
  }
}

/** GitHub OAuth 2.0 and REST endpoints used by the GitHub sign-in (test double of an external API). */
export class TestGithub {
  url = '';
  user = { id: 4242, login: 'octo', name: 'Octo Cat' as string | null };
  emails = [{ email: 'octo@example.test', primary: true, verified: true }];
  private server!: Server;
  private readonly tokens = new Set<string>();

  async start(): Promise<void> {
    ({ server: this.server, url: this.url } = await listen(
      (req, res) => void this.handle(req, res),
    ));
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  private async handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', this.url);
    res.setHeader('content-type', 'application/json');
    if (url.pathname === '/login/oauth/access_token') {
      const body = await readBody(req);
      if (body.get('code') !== 'good-code')
        return res.end(JSON.stringify({ error: 'bad_verification_code' }));
      const token = randomBytes(8).toString('hex');
      this.tokens.add(token);
      return res.end(JSON.stringify({ access_token: token, token_type: 'bearer' }));
    }
    const authorized = this.tokens.has(String(req.headers.authorization).replace('Bearer ', ''));
    if (!authorized) return res.writeHead(401).end('{}');
    if (url.pathname === '/user')
      return this.user ? res.end(JSON.stringify(this.user)) : res.writeHead(500).end('{}');
    if (url.pathname === '/user/emails') return res.end(JSON.stringify(this.emails));
    res.writeHead(404).end('{}');
  }
}

/** SAML 2.0 identity provider: self-signed certificate and signed assertions (xml-crypto). */
export class TestSamlIdp {
  readonly entityId = 'https://idp.example-corp.test/saml';
  readonly entryPoint = 'https://idp.example-corp.test/sso';
  readonly certificate: string;
  private readonly privateKey: string;

  constructor() {
    const dir = mkdtempSync(join(tmpdir(), 'nx-saml-'));
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        join(dir, 'key.pem'),
        '-out',
        join(dir, 'cert.pem'),
        '-days',
        '2',
        '-subj',
        '/CN=idp.example-corp.test',
      ],
      { stdio: 'ignore' },
    );
    this.privateKey = readFileSync(join(dir, 'key.pem'), 'utf8');
    this.certificate = readFileSync(join(dir, 'cert.pem'), 'utf8');
  }

  response(options: {
    acs: string;
    audience: string;
    email: string;
    name: string;
    assertionId?: string;
    notOnOrAfterMs?: number;
    signingKey?: string;
  }): string {
    const now = new Date();
    const later = new Date(now.getTime() + (options.notOnOrAfterMs ?? 5 * 60 * 1000));
    const iso = (d: Date) => d.toISOString();
    const assertionId = options.assertionId ?? `_a${randomBytes(16).toString('hex')}`;
    const xml =
      `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_r${randomBytes(16).toString('hex')}" Version="2.0" IssueInstant="${iso(now)}" Destination="${options.acs}">` +
      `<saml:Issuer>${this.entityId}</saml:Issuer>` +
      `<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>` +
      `<saml:Assertion ID="${assertionId}" Version="2.0" IssueInstant="${iso(now)}">` +
      `<saml:Issuer>${this.entityId}</saml:Issuer>` +
      `<saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">${options.email}</saml:NameID>` +
      `<saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="${iso(later)}" Recipient="${options.acs}"/></saml:SubjectConfirmation></saml:Subject>` +
      `<saml:Conditions NotBefore="${iso(new Date(now.getTime() - 1000))}" NotOnOrAfter="${iso(later)}"><saml:AudienceRestriction><saml:Audience>${options.audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions>` +
      `<saml:AuthnStatement AuthnInstant="${iso(now)}" SessionIndex="_s1"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement>` +
      `<saml:AttributeStatement><saml:Attribute Name="displayName"><saml:AttributeValue>${options.name}</saml:AttributeValue></saml:Attribute></saml:AttributeStatement>` +
      `</saml:Assertion></samlp:Response>`;
    const signer = new SignedXml({
      privateKey: options.signingKey ?? this.privateKey,
      publicCert: this.certificate,
      signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
      canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
    });
    signer.addReference({
      xpath: "//*[local-name(.)='Assertion']",
      transforms: [
        'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
        'http://www.w3.org/2001/10/xml-exc-c14n#',
      ],
      digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
    });
    signer.computeSignature(xml, {
      location: {
        reference: "//*[local-name(.)='Assertion']/*[local-name(.)='Issuer']",
        action: 'after',
      },
    });
    return Buffer.from(signer.getSignedXml()).toString('base64');
  }

  /** A different key, to prove forged signatures are rejected. */
  static foreignKey(): string {
    const dir = mkdtempSync(join(tmpdir(), 'nx-saml-foreign-'));
    execFileSync('openssl', ['genrsa', '-out', join(dir, 'k.pem'), '2048'], { stdio: 'ignore' });
    return readFileSync(join(dir, 'k.pem'), 'utf8');
  }
}
