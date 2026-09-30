import { buildOpenApiDocument } from '@nexus/service-kit';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app';

// Committed contract; portal and browser clients are generated from it. `pnpm openapi` rewrites it.
const contractPath = fileURLToPath(new URL('../../openapi.json', import.meta.url));

describe('OpenAPI contract', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp();
  });
  afterAll(async () => t.close());

  it('matches the committed openapi.json', () => {
    const document = buildOpenApiDocument(t.app, {
      title: 'Nexus assistant API',
      description:
        'Model gateway with streamed answers (server-sent events, docs/streaming.md), page and document tasks, conversation history and own provider keys.',
      version: '1.0.0',
      serverUrl: 'https://assistant.nexus-one.app',
    });
    const text = `${JSON.stringify(document, null, 2)}\n`;
    if (process.env.NEXUS_WRITE_OPENAPI === '1' || !existsSync(contractPath))
      writeFileSync(contractPath, text);
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/v1/assistant/chat');
    expect(
      Object.keys(
        (document.paths['/v1/assistant/chat']!.post!.responses['200'] as { content: object })
          .content,
      ),
    ).toEqual(['text/event-stream']);
    expect(readFileSync(contractPath, 'utf8')).toBe(text);
  });
});
