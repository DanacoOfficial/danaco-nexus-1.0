import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ClientDefinitionSchema, loadClientDefinitions, toMetadata } from './clients.service.js';

const definition = (overrides: Record<string, unknown>) =>
  ClientDefinitionSchema.parse({
    client_id: 'nexus-desktop',
    client_name: 'Nexus Mail',
    grant_types: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_method: 'none',
    ...overrides,
  });

describe('OIDC client definitions', () => {
  it('accepts https, loopback and reverse-DNS private-use redirect URIs (RFC 8252)', () => {
    const parsed = definition({
      redirect_uris: [
        'https://mail.example.com/cb',
        'http://127.0.0.1:43123/cb',
        'http://localhost/cb',
        'pl.danaco.mail:/oauth',
      ],
    });
    expect(parsed.redirect_uris).toHaveLength(4);
    for (const bad of ['http://mail.example.com/cb', 'myapp:/cb', 'not a url']) {
      expect(ClientDefinitionSchema.safeParse({ ...parsed, redirect_uris: [bad] }).success).toBe(false);
    }
  });

  it('maps definitions to provider metadata with first-party and resource scope markers', () => {
    expect(toMetadata(definition({ first_party: false, resource_scopes: ['mail'] }), {})).toMatchObject({
      client_id: 'nexus-desktop',
      response_types: ['code'],
      'urn:nexus:first_party': false,
      'urn:nexus:resource_scopes': ['mail'],
    });
    const service = definition({
      grant_types: ['client_credentials'],
      token_endpoint_auth_method: 'client_secret_basic',
      client_secret_env: 'SERVICE_SECRET',
    });
    expect(toMetadata(service, { SERVICE_SECRET: 's'.repeat(32) })).toMatchObject({
      response_types: [],
      client_secret: 's'.repeat(32),
    });
  });

  it('refuses confidential clients without a strong secret', () => {
    const service = definition({
      grant_types: ['client_credentials'],
      token_endpoint_auth_method: 'client_secret_basic',
    });
    expect(() => toMetadata(service, {})).toThrow('client_secret_env must hold a secret of 32+ characters');
    const named = { ...service, client_secret_env: 'SHORT_SECRET' };
    expect(() => toMetadata(named, { SHORT_SECRET: 'short' })).toThrow('SHORT_SECRET must hold');
  });

  it('loads and validates the clients file', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'clients-')), 'clients.json');
    writeFileSync(
      file,
      JSON.stringify([
        {
          client_id: 'nexus-web',
          client_name: 'Web',
          grant_types: ['authorization_code'],
          token_endpoint_auth_method: 'none',
        },
      ]),
    );
    expect(loadClientDefinitions(file, {})).toHaveLength(1);
    writeFileSync(
      file,
      JSON.stringify([
        { client_id: 'X', client_name: '', grant_types: [], token_endpoint_auth_method: 'none' },
      ]),
    );
    expect(() => loadClientDefinitions(file, {})).toThrow();
  });
});
