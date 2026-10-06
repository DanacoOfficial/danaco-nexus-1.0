import 'reflect-metadata';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createLogger } from '@nexus/service-kit';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import { inject } from 'vitest';
import { createAssistantApp } from '../../src/bootstrap';
import { loadAssistantConfig, type AssistantConfig } from '../../src/config';
import { OLLAMA_MODEL } from './global-setup';

export const ISSUER = 'https://account.nexus.test';

export interface TestApp {
  app: NestFastifyApplication;
  config: AssistantConfig;
  /** Access token as Nexus Account would issue it (aud=assistant). */
  token(claims?: { sub?: string; plan?: string; scope?: string; svc?: string }): Promise<string>;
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
    PUBLIC_ORIGIN: 'https://assistant.nexus.test',
    PORTAL_ORIGIN: 'https://my.nexus.test',
    ACCOUNT_ISSUER: ISSUER,
    ACCOUNT_JWKS_URL: `${ISSUER}/.well-known/jwks.json`,
    NEXUS_KEK: `test-2026:${Buffer.alloc(32, 9).toString('base64')}`,
    OLLAMA_URL: inject('ollamaUrl'),
    ASSISTANT_SERVER_MODELS: `ollama:${OLLAMA_MODEL}`,
    ASSISTANT_MAX_OUTPUT_TOKENS: '16',
    ...overrides,
  };
}

export async function startApp(
  overrides: Record<string, string> = {},
  fetchImpl?: typeof fetch,
): Promise<TestApp> {
  const config = loadAssistantConfig(testEnv(overrides));
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'EdDSA', use: 'sig' };
  const logger = process.env.NEXUS_TEST_LOG
    ? createLogger('assistant-test', 'eu-central-1', 'debug')
    : createLogger(
        'assistant-test',
        'eu-central-1',
        'fatal',
        new Writable({ write: (_c, _e, done) => done() }),
      );
  const app = await createAssistantApp(config, logger, {
    jwks: { keys: [jwk as never] },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return {
    app,
    config,
    async token(claims = {}) {
      return new SignJWT({
        sid: randomUUID(),
        scope: claims.scope ?? 'nexus.assistant',
        plan: claims.plan ?? 'free',
        amr: ['pwd'],
        ...(claims.svc ? { svc: claims.svc } : {}),
      })
        .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
        .setIssuer(ISSUER)
        .setAudience('assistant')
        .setSubject(claims.sub ?? randomUUID())
        .setIssuedAt()
        .setExpirationTime('10m')
        .sign(privateKey);
    },
    close: () => app.close(),
  };
}

export interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

/** Splits a complete event-stream body into events, skipping keep-alive comments. */
export function parseEvents(body: string): SseEvent[] {
  return body
    .split('\n\n')
    .filter((block) => block.includes('data:'))
    .map((block) => {
      const lines = block.split('\n');
      const event = lines.find((line) => line.startsWith('event: '))!.slice(7);
      const data = lines.find((line) => line.startsWith('data: '))!.slice(6);
      return { event, data: JSON.parse(data) as Record<string, unknown> };
    });
}

export class AssistantClient {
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
    const type = response.headers['content-type']?.toString() ?? '';
    return {
      status: response.statusCode,
      headers: response.headers,
      json: type.includes('json') ? response.json() : undefined,
      events: type.startsWith('text/event-stream') ? parseEvents(response.body) : [],
      body: response.body,
    };
  }
}
