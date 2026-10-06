import { describe, expect, it } from 'vitest';
import { testConfig } from '../test/support/app.js';
import { buildOpenApiDocument, inert } from './openapi.js';

describe('OpenAPI document', () => {
  it('describes the REST API as OpenAPI 3.1 without touching storage', async () => {
    const document = await buildOpenApiDocument(testConfig().config);
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/v1/registrations',
        '/v1/me',
        '/v1/me/passkeys',
        '/v1/admin/users',
        '/health/ready',
      ]),
    );
    expect(Object.keys(document.paths).some((path) => path.startsWith('/interaction'))).toBe(false);
  });

  it('builds collaborators that refuse use', () => {
    const placeholder = inert() as unknown as { query: () => unknown; then?: unknown };
    expect(placeholder.then).toBeUndefined();
    expect(() => placeholder.query()).toThrow('not available while building the OpenAPI document');
  });
});
