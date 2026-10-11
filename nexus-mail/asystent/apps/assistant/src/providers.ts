import { NexusAdapter, OllamaAdapter, type ProviderAdapter } from '@nexus-mail/model-gateway';
import type { AppConfig, ProviderId } from './config.js';

/** The adapters of the configured chain; `ASSISTANT_LOCAL_ONLY` keeps only the model on this installation. */
export function providerChain(
  config: AppConfig,
  fetchImpl?: typeof fetch,
  warn?: (event: string) => void,
): ProviderAdapter[] {
  const common = fetchImpl ? { fetch: fetchImpl } : {};
  const build: Record<ProviderId, () => ProviderAdapter> = {
    nexus: () =>
      new NexusAdapter({
        baseUrl: config.NEXUS_API_URL ?? '',
        timeoutMs: config.NEXUS_ASSISTANT_TIMEOUT_MS,
        ...(warn ? { onWarning: warn } : {}),
        ...common,
      }),
    ollama: () => new OllamaAdapter({ baseUrl: config.OLLAMA_URL, model: config.OLLAMA_MODEL, ...common }),
  };
  const ids = config.ASSISTANT_LOCAL_ONLY ? (['ollama'] as const) : config.ASSISTANT_PROVIDERS;
  return ids.map((id) => build[id]());
}
