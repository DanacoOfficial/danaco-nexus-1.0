import {
  AnthropicAdapter,
  GeminiAdapter,
  OllamaAdapter,
  OpenAiAdapter,
  type ProviderAdapter,
  secret,
} from '@nexus-mail/model-gateway';
import type { AppConfig, ProviderId } from './config.js';

/** Builds the adapters of the configured chain; a cloud provider without its key fails at startup. */
export function providerChain(
  config: AppConfig,
  environment: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): ProviderAdapter[] {
  const common = fetchImpl ? { fetch: fetchImpl } : {};
  const build: Record<ProviderId, () => ProviderAdapter> = {
    ollama: () => new OllamaAdapter({ baseUrl: config.OLLAMA_URL, model: config.OLLAMA_MODEL, ...common }),
    openai: () =>
      new OpenAiAdapter({
        apiKey: secret(environment, config.OPENAI_API_KEY_ENV),
        model: config.OPENAI_MODEL,
        ...common,
      }),
    openrouter: () =>
      new OpenAiAdapter({
        id: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: secret(environment, config.OPENROUTER_API_KEY_ENV),
        model: config.OPENROUTER_MODEL,
        headers: { 'x-title': 'Nexus Mail' },
        ...common,
      }),
    anthropic: () =>
      new AnthropicAdapter({
        apiKey: secret(environment, config.ANTHROPIC_API_KEY_ENV),
        model: config.ANTHROPIC_MODEL,
        ...common,
      }),
    gemini: () =>
      new GeminiAdapter({
        apiKey: secret(environment, config.GEMINI_API_KEY_ENV),
        model: config.GEMINI_MODEL,
        ...common,
      }),
  };
  const ids = config.ASSISTANT_LOCAL_ONLY ? (['ollama'] as const) : config.ASSISTANT_PROVIDERS;
  return ids.map((id) => build[id]());
}
