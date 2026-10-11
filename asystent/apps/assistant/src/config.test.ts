import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, withFileSecrets } from './config.js';

const base = {
  HOME_ISSUER: 'https://home.example.com',
  CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
  NEXUS_API_URL: 'https://danaco-nexus.pl',
};

describe('withFileSecrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/key' ? 'value\n' : 'other');
    expect(
      withFileSecrets(
        {
          NEXUS_API_URL_FILE: '/run/secrets/key',
          HOME_ISSUER: 'set',
          HOME_ISSUER_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ NEXUS_API_URL: 'value', HOME_ISSUER: 'set' });
  });

  it('reads real files by default', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    writeFileSync(join(directory, 'issuer'), 'https://home.example.com');
    expect(
      loadConfig({ ...base, HOME_ISSUER_FILE: join(directory, 'issuer'), HOME_ISSUER: undefined })
        .HOME_ISSUER,
    ).toBe('https://home.example.com');
  });
});

describe('loadConfig', () => {
  it('defaults to the Nexus assistant with the local model as fallback', () => {
    expect(loadConfig(base)).toMatchObject({
      HOST: '127.0.0.1',
      PORT: 13003,
      ASSISTANT_PROVIDERS: ['nexus', 'ollama'],
      ASSISTANT_LOCAL_ONLY: false,
      OLLAMA_MODEL: 'qwen2.5:0.5b',
      HOME_AUDIENCE: 'nexus-mail',
      HOME_CLIENTS: ['nexus-mail-web', 'nexus-mail-mobile'],
      MAX_INPUT_CHARS: 55_000,
      NEXUS_ASSISTANT_TIMEOUT_MS: 120_000,
    });
  });

  it('reads a chain and installation-wide local mode', () => {
    const config = loadConfig({
      ...base,
      ASSISTANT_PROVIDERS: 'ollama, nexus',
      ASSISTANT_LOCAL_ONLY: 'true',
    });
    expect(config.ASSISTANT_PROVIDERS).toEqual(['ollama', 'nexus']);
    expect(config.ASSISTANT_LOCAL_ONLY).toBe(true);
  });

  it('works without a Nexus address when only the local model is used', () => {
    expect(
      loadConfig({
        HOME_ISSUER: base.HOME_ISSUER,
        CONTROL_PLANE_URL: base.CONTROL_PLANE_URL,
        ASSISTANT_PROVIDERS: 'ollama',
      }).NEXUS_API_URL,
    ).toBeUndefined();
  });

  it('rejects removed cloud providers, a missing Nexus address, local mode without Ollama and missing settings', () => {
    expect(() => loadConfig({ ...base, ASSISTANT_PROVIDERS: 'openai' })).toThrow();
    expect(() => loadConfig({ ...base, ASSISTANT_PROVIDERS: 'anthropic,ollama' })).toThrow();
    expect(() =>
      loadConfig({ HOME_ISSUER: base.HOME_ISSUER, CONTROL_PLANE_URL: base.CONTROL_PLANE_URL }),
    ).toThrow('NEXUS_API_URL');
    expect(() => loadConfig({ ...base, ASSISTANT_PROVIDERS: 'nexus', ASSISTANT_LOCAL_ONLY: 'true' })).toThrow(
      'ASSISTANT_LOCAL_ONLY',
    );
    expect(() => loadConfig({ HOME_ISSUER: base.HOME_ISSUER })).toThrow();
    expect(() => loadConfig({})).toThrow();
    expect(() => loadConfig({ ...base, MAX_INPUT_CHARS: '60000' })).toThrow();
  });
});
