import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.js';
import { providerChain } from './providers.js';

const base = {
  HOME_ISSUER: 'https://home.example.com',
  CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
  NEXUS_API_URL: 'https://danaco-nexus.pl',
};

describe('providerChain', () => {
  it('builds the providers of the chain in order', () => {
    expect(providerChain(loadConfig(base), fetch).map((provider) => provider.id)).toEqual([
      'nexus',
      'ollama',
    ]);
    expect(
      providerChain(loadConfig({ ...base, ASSISTANT_PROVIDERS: 'ollama,nexus' })).map(
        (provider) => provider.id,
      ),
    ).toEqual(['ollama', 'nexus']);
  });

  it('keeps only the local model under the installation-wide rule', () => {
    const config = loadConfig({ ...base, ASSISTANT_LOCAL_ONLY: 'true' });
    expect(providerChain(config).map((provider) => provider.id)).toEqual(['ollama']);
  });

  it('hands failures of the Nexus adapter to the warning callback', async () => {
    const warn = vi.fn();
    const failing = vi.fn((_input: string | URL | Request, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'DELETE'
          ? new Response('', { status: 500 })
          : new Response(JSON.stringify({ id: 'c', run_id: 'r' }), { status: 200 }),
      ),
    );
    const [nexus] = providerChain(loadConfig(base), failing, warn);
    const chunks = [];
    for await (const chunk of nexus?.stream({
      messages: [{ role: 'user', content: 'x' }],
      bearerToken: 't',
    }) ?? []) {
      chunks.push(chunk);
    }
    expect(chunks).toEqual([{ type: 'done', reason: 'other' }]);
    expect(warn).toHaveBeenCalledWith('nexus-conversation-not-deleted');
  });
});
