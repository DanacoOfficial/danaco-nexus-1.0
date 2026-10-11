import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { bearerToken, tokenVerifier } from './auth.js';
import { JsonLogger, productionDependencies } from './bootstrap.js';
import { loadConfig } from './config.js';

describe('JsonLogger', () => {
  it('writes one JSON line per entry with level, service and context', () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    logger.log({ event: 'x' }, 'Ctx');
    logger.error('boom', 'trace', 'Ctx');
    logger.warn('w');
    logger.debug('d');
    logger.verbose('v');
    const parsed = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(parsed.map((entry) => entry['level'])).toEqual(['info', 'error', 'warn', 'debug', 'verbose']);
    expect(parsed[0]).toMatchObject({ service: 'assistant', context: 'Ctx', event: 'x' });
    expect(parsed[1]).toMatchObject({ message: 'boom' });
  });

  it('writes to stdout by default', () => {
    const logger = new JsonLogger();
    expect(() => {
      logger.debug('startup');
    }).not.toThrow();
  });
});

describe('productionDependencies', () => {
  it('wires the gateway, limiter, verifier and a content-free log', async () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    const dependencies = productionDependencies(
      loadConfig({
        HOME_ISSUER: 'https://home.example.com',
        CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
        NEXUS_API_URL: 'https://nexus.example',
        ASSISTANT_PROVIDERS: 'ollama',
      }),
      logger,
    );
    expect(dependencies.limiter.take('u')).toEqual({ allowed: true });
    dependencies.log({
      event: 'assistant.request',
      task: 'ask',
      provider: null,
      localOnly: false,
      outcome: 'ok',
      inputChars: 1,
      outputChars: 2,
      durationMs: 3,
    });
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({ event: 'assistant.request', task: 'ask' });
    const failing = dependencies.gateway.stream({ messages: [{ role: 'user', content: 'x' }] });
    const fetchImpl = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new TypeError('offline'));
    try {
      await expect(failing.next()).rejects.toMatchObject({ status: 0 });
    } finally {
      globalThis.fetch = fetchImpl;
    }
    expect(lines.some((line) => line.includes('"event":"assistant.provider"'))).toBe(true);
    expect(await dependencies.verify('not-a-jwt')).toBeNull();
  });
});

describe('bearerToken', () => {
  it('extracts a bearer token and ignores other schemes', () => {
    expect(bearerToken('Bearer abc.def-ghi')).toBe('abc.def-ghi');
    expect(bearerToken('Basic abc')).toBeNull();
    expect(bearerToken(undefined)).toBeNull();
  });

  it('builds a verifier that fetches the issuer JWKS', async () => {
    const verify = tokenVerifier(
      loadConfig({
        HOME_ISSUER: 'https://home.example.com/',
        CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
        NEXUS_API_URL: 'https://nexus.example',
      }),
    );
    expect(await verify('x.y.z')).toBeNull();
  });
});
