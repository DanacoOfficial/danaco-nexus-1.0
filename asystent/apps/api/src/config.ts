import { PROVIDERS, type Provider } from '@nexus/assistant-adapters';
import { baseEnv, loadConfig } from '@nexus/service-kit';
import { z } from 'zod';

const csv = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

export interface ServerModel {
  provider: Provider;
  model: string;
}

/** "provider:model" pairs; model names may contain colons (Ollama tags). */
const serverModels = csv.transform((items, context) =>
  items.flatMap((item): ServerModel[] => {
    const colon = item.indexOf(':');
    const provider = item.slice(0, colon) as Provider;
    const model = item.slice(colon + 1);
    if (colon < 1 || !model || !PROVIDERS.includes(provider)) {
      context.addIssue({ code: 'custom', message: `Invalid model "${item}"` });
      return [];
    }
    return [{ provider, model }];
  }),
);

const optionalSecret = z.string().min(1).optional();

export const assistantEnvSchema = z.object({
  ...baseEnv,
  /** Issuer of access tokens (Nexus Account origin) and its JWKS document. */
  ACCOUNT_ISSUER: z.url(),
  ACCOUNT_JWKS_URL: z.url(),
  /** Current key-encryption key "<id>:<base64>" and previous ones for rotation (ADR-0015). */
  NEXUS_KEK: z.string().regex(/^[\w.-]+:[A-Za-z0-9+/=]+$/),
  NEXUS_KEK_PREVIOUS: csv,
  /**
   * Models hosted by Nexus, in fallback order (ADR-0025). Requests without an explicit model use
   * the first; a failing model falls back to the next ones before any text was streamed.
   */
  ASSISTANT_SERVER_MODELS: serverModels,
  /** Provider endpoints come from configuration only, never from users (SSRF). */
  OLLAMA_URL: z.url().optional(),
  OPENAI_API_KEY: optionalSecret,
  OPENAI_BASE_URL: z.url().optional(),
  ANTHROPIC_API_KEY: optionalSecret,
  GEMINI_API_KEY: optionalSecret,
  OPENROUTER_API_KEY: optionalSecret,
  /** Origin sent to OpenRouter for attribution. */
  PORTAL_ORIGIN: z.url(),
  /** One model attempt, from request to the last token. */
  ASSISTANT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(120_000),
  ASSISTANT_MAX_CONCURRENT: z.coerce.number().int().min(1).default(64),
  ASSISTANT_MAX_CONCURRENT_PER_ACCOUNT: z.coerce.number().int().min(1).default(2),
  /** How long a request may wait for a free slot before it is rejected with 429. */
  ASSISTANT_QUEUE_WAIT_MS: z.coerce.number().int().min(0).default(15_000),
  /** Output limit per answer. */
  ASSISTANT_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(16).default(4096),
});

export type AssistantConfig = z.infer<typeof assistantEnvSchema>;
export const ASSISTANT_CONFIG = Symbol('ASSISTANT_CONFIG');

export function loadAssistantConfig(
  env: Record<string, string | undefined> = process.env,
): AssistantConfig {
  return loadConfig(assistantEnvSchema, env);
}
