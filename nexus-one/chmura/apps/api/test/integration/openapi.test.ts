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
      title: 'Nexus Cloud API',
      description:
        'Files, versions, trash, sharing, profile backups. Uploads use tus 1.0 (docs/uploads.md).',
      version: '1.0.0',
      serverUrl: 'https://cloud.nexus-one.app',
    });
    const text = `${JSON.stringify(document, null, 2)}\n`;
    if (process.env.NEXUS_WRITE_OPENAPI === '1' || !existsSync(contractPath))
      writeFileSync(contractPath, text);
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/v1/nodes/{id}/children');
    expect(readFileSync(contractPath, 'utf8')).toBe(text);
  });
});
