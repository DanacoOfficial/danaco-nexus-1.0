import 'reflect-metadata';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createLogger } from '@nexus/service-kit';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import { inject } from 'vitest';
import { createCloudApp } from '../../src/bootstrap';
import { loadCloudConfig, type CloudConfig } from '../../src/config';
import type { Scanner } from '../../src/scan/scan.service';
import { BUCKET, S3_KEY, S3_SECRET } from './global-setup';

export const ISSUER = 'https://account.nexus.test';
export const ORIGIN = 'https://cloud.nexus.test';

export interface TestApp {
  app: NestFastifyApplication;
  config: CloudConfig;
  /** Access token as Nexus Account would issue it (aud=cloud). */
  token(claims?: {
    sub?: string;
    plan?: string;
    scope?: string;
    svc?: string;
    sid?: string;
  }): Promise<string>;
  close(): Promise<void>;
}

export function testEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NODE_ENV: 'test',
    PORT: '8080',
    NEXUS_REGION: 'eu-central-1',
    LOG_LEVEL: 'fatal',
    DATABASE_URL: inject('postgresUrl'),
    VALKEY_URL: inject('valkeyUrl'),
    PUBLIC_ORIGIN: ORIGIN,
    PORTAL_ORIGIN: 'https://my.nexus.test',
    ACCOUNT_ISSUER: ISSUER,
    ACCOUNT_JWKS_URL: `${ISSUER}/.well-known/jwks.json`,
    S3_ENDPOINT: inject('s3Endpoint'),
    S3_BUCKET: BUCKET,
    S3_ACCESS_KEY_ID: S3_KEY,
    S3_SECRET_ACCESS_KEY: S3_SECRET,
    S3_FORCE_PATH_STYLE: 'true',
    NEXUS_KEK: `test-2026:${Buffer.alloc(32, 7).toString('base64')}`,
    CLAMAV_HOST: inject('clamavHost'),
    CLAMAV_PORT: String(inject('clamavPort')),
    ...overrides,
  };
}

export async function startApp(
  overrides: Record<string, string> = {},
  scanner?: Scanner,
): Promise<TestApp> {
  const config = loadCloudConfig(testEnv(overrides));
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'EdDSA', use: 'sig' };
  const logger = process.env.NEXUS_TEST_LOG
    ? createLogger('cloud-test', 'eu-central-1', 'debug')
    : createLogger(
        'cloud-test',
        'eu-central-1',
        'fatal',
        new Writable({ write: (_c, _e, done) => done() }),
      );
  const app = await createCloudApp(config, logger, {
    jwks: { keys: [jwk as never] },
    ...(scanner ? { scanner } : {}),
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return {
    app,
    config,
    async token(claims = {}) {
      return new SignJWT({
        sid: claims.sid ?? randomUUID(),
        scope: claims.scope ?? 'nexus.cloud',
        plan: claims.plan ?? 'free',
        amr: ['pwd'],
        ...(claims.svc ? { svc: claims.svc } : {}),
      })
        .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
        .setIssuer(ISSUER)
        .setAudience('cloud')
        .setSubject(claims.sub ?? randomUUID())
        .setIssuedAt()
        .setExpirationTime('10m')
        .sign(privateKey);
    },
    close: () => app.close(),
  };
}

/** A signed-in Cloud user: sends JSON and tus requests with a bearer token. */
export class CloudClient {
  constructor(
    readonly app: NestFastifyApplication,
    readonly token: string,
  ) {}

  async request(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await this.app.inject({
      method: method as never,
      url,
      headers: { authorization: `Bearer ${this.token}`, ...headers },
      ...(body !== undefined ? { payload: body as never } : {}),
    });
    const json = response.headers['content-type']?.toString().includes('json')
      ? response.json()
      : undefined;
    return {
      status: response.statusCode,
      json,
      headers: response.headers,
      raw: response.rawPayload,
    };
  }

  /** Uploads a whole file with tus in chunks; returns the created node id. */
  async upload(content: Buffer, metadata: Record<string, string>, chunk = content.length || 1) {
    const encoded = Object.entries(metadata)
      .map(([key, value]) => `${key} ${Buffer.from(value).toString('base64')}`)
      .join(',');
    const created = await this.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': String(content.length),
      'upload-metadata': encoded,
    });
    if (created.status !== 201)
      return { status: created.status, json: created.json, nodeId: undefined, location: undefined };
    const location = new URL(String(created.headers.location)).pathname;
    let last = created;
    for (let offset = 0; offset < content.length; offset += chunk) {
      last = await this.request('PATCH', location, content.subarray(offset, offset + chunk), {
        'tus-resumable': '1.0.0',
        'upload-offset': String(offset),
        'content-type': 'application/offset+octet-stream',
      });
      if (last.status !== 204)
        return { status: last.status, json: last.json, nodeId: undefined, location };
    }
    return {
      status: 204,
      json: undefined,
      nodeId: last.headers['nexus-node-id'] as string | undefined,
      backupId: last.headers['nexus-backup-id'] as string | undefined,
      location,
    };
  }
}
