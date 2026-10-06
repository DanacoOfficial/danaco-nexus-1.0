import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, withFileSecrets } from './config.js';

describe('withFileSecrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/key' ? 'sk-test\n' : 'other');
    expect(
      withFileSecrets(
        {
          OPENAI_API_KEY_FILE: '/run/secrets/key',
          GEMINI_API_KEY: 'set',
          GEMINI_API_KEY_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ OPENAI_API_KEY: 'sk-test', GEMINI_API_KEY: 'set' });
  });

  it('reads real files by default', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    writeFileSync(join(directory, 'issuer'), 'https://accounts.example.com');
    expect(loadConfig({ ACCOUNTS_ISSUER_FILE: join(directory, 'issuer') }).ACCOUNTS_ISSUER).toBe(
      'https://accounts.example.com',
    );
  });
});

describe('loadConfig', () => {
  it('defaults to a local Ollama on the development port', () => {
    const config = loadConfig({ ACCOUNTS_ISSUER: 'https://accounts.example.com' });
    expect(config).toMatchObject({
      HOST: '127.0.0.1',
      PORT: 13003,
      ASSISTANT_PROVIDERS: ['ollama'],
      ASSISTANT_LOCAL_ONLY: false,
      OLLAMA_MODEL: 'qwen2.5:0.5b',
      ASSISTANT_AUDIENCE: 'nexus-mail-assistant',
    });
  });

  it('reads a fallback chain and local mode', () => {
    const config = loadConfig({
      ACCOUNTS_ISSUER: 'https://accounts.example.com',
      ASSISTANT_PROVIDERS: 'anthropic, ollama',
      ASSISTANT_LOCAL_ONLY: 'true',
    });
    expect(config.ASSISTANT_PROVIDERS).toEqual(['anthropic', 'ollama']);
    expect(config.ASSISTANT_LOCAL_ONLY).toBe(true);
  });

  it('rejects unknown providers, local mode without Ollama and a missing issuer', () => {
    expect(() =>
      loadConfig({ ACCOUNTS_ISSUER: 'https://a.example', ASSISTANT_PROVIDERS: 'skynet' }),
    ).toThrow();
    expect(() =>
      loadConfig({
        ACCOUNTS_ISSUER: 'https://a.example',
        ASSISTANT_PROVIDERS: 'openai',
        ASSISTANT_LOCAL_ONLY: 'true',
      }),
    ).toThrow('ASSISTANT_LOCAL_ONLY');
    expect(() => loadConfig({})).toThrow();
  });
});
