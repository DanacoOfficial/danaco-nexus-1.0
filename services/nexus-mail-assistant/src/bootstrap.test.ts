// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/bootstrap.test.ts
// Responsibility:   Implements bootstrap.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
  it('wires the Nexus assistant, limiter, verifier and a content-free log', async () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    const dependencies = productionDependencies(
      loadConfig({
        HOME_ISSUER: 'https://home.example.com',
        DANACO_NEXUS_1_API_URL: 'https://nexus.example',
      }),
      logger,
    );
    expect(dependencies.limiter.take('u')).toEqual({ allowed: true });
    dependencies.log({
      event: 'assistant.request',
      task: 'ask',
      started: true,
      outcome: 'ok',
      inputChars: 1,
      outputChars: 2,
      durationMs: 3,
    });
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({ event: 'assistant.request', task: 'ask' });
    const fetchImpl = globalThis.fetch;
    globalThis.fetch = (input: string | URL | Request) => {
      const path = new URL(String(input)).pathname;
      if (path === '/api/conversations') return Promise.resolve(Response.json({ id: 'c1' }));
      if (path.endsWith('/messages')) return Promise.resolve(Response.json({ run_id: 'r1' }));
      return Promise.resolve(new Response('event: run.completed\ndata: {}\n\n'));
    };
    try {
      const chunks = [];
      for await (const chunk of dependencies.assistant.stream({
        messages: [
          { role: 'system', content: 'Zasady.' },
          { role: 'user', content: 'x' },
        ],
        bearerToken: 'token',
      }))
        chunks.push(chunk);
      expect(chunks).toEqual([{ type: 'done', reason: 'stop' }]);
    } finally {
      globalThis.fetch = fetchImpl;
    }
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
        DANACO_NEXUS_1_API_URL: 'https://nexus.example',
      }),
    );
    expect(await verify('x.y.z')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
