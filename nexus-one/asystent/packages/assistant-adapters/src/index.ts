import { AnthropicAdapter } from './anthropic.js';
import { GeminiAdapter } from './gemini.js';
import { OllamaAdapter } from './ollama.js';
import { OpenAiAdapter, openRouterAdapter } from './openai.js';
import type { Adapter, AdapterOptions, Provider } from './types.js';

export * from './types.js';
export { readNdjson, readSse, type SseMessage } from './http.js';
export { AnthropicAdapter, ANTHROPIC_VERSION } from './anthropic.js';
export { GeminiAdapter } from './gemini.js';
export { OllamaAdapter } from './ollama.js';
export { finishReason, OpenAiAdapter, openRouterAdapter } from './openai.js';
export {
  streamWithFallback,
  type Candidate,
  type FallbackOptions,
  type GatewayEvent,
} from './fallback.js';

/** Adapter for a provider; runs unchanged in Node.js and in browser WebUI (fetch + Web Streams). */
export function createAdapter(provider: Provider, options: AdapterOptions = {}): Adapter {
  switch (provider) {
    case 'openai':
      return new OpenAiAdapter(options);
    case 'openrouter':
      return openRouterAdapter(options);
    case 'anthropic':
      return new AnthropicAdapter(options);
    case 'gemini':
      return new GeminiAdapter(options);
    case 'ollama':
      return new OllamaAdapter(options);
  }
}
