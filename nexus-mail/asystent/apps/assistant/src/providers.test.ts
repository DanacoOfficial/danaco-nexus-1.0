import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';
import { providerChain } from './providers.js';

const base = { ACCOUNTS_ISSUER: 'https://accounts.example.com' };
const keys = {
  OPENAI_API_KEY: 'o',
  OPENROUTER_API_KEY: 'r',
  ANTHROPIC_API_KEY: 'a',
  GEMINI_API_KEY: 'g',
};

describe('providerChain', () => {
  it('builds every provider of the chain in order', () => {
    const config = loadConfig({ ...base, ASSISTANT_PROVIDERS: 'ollama,openai,openrouter,anthropic,gemini' });
    expect(providerChain(config, keys, fetch).map((provider) => provider.id)).toEqual([
      'ollama',
      'openai',
      'openrouter',
      'anthropic',
      'gemini',
    ]);
  });

  it('keeps only Ollama in local mode and does not need cloud keys then', () => {
    const config = loadConfig({
      ...base,
      ASSISTANT_PROVIDERS: 'anthropic,ollama',
      ASSISTANT_LOCAL_ONLY: 'true',
    });
    expect(providerChain(config, {}).map((provider) => provider.id)).toEqual(['ollama']);
  });

  it('fails at startup when a cloud provider has no key', () => {
    const config = loadConfig({
      ...base,
      ASSISTANT_PROVIDERS: 'anthropic',
      ANTHROPIC_API_KEY_ENV: 'NEXUS_ANTHROPIC',
    });
    expect(() => providerChain(config, keys)).toThrow('NEXUS_ANTHROPIC');
  });
});
