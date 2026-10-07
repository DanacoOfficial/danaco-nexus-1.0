import { readFileSync } from 'node:fs';
import { z } from 'zod';

const PROVIDERS = ['ollama', 'openai', 'openrouter', 'anthropic', 'gemini'] as const;
export type ProviderId = (typeof PROVIDERS)[number];

const envName = z.string().regex(/^[A-Z][A-Z0-9_]*$/);

export const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(13003),
    /** Issuer of Nexus Home (accounts); its key set verifies the callers' access tokens. */
    HOME_ISSUER: z.url(),
    HOME_AUDIENCE: z.string().min(1).default('nexus-mail'),
    /** Nexus Home clients of Nexus Mail whose tokens may use the assistant. */
    HOME_CLIENTS: z
      .string()
      .default('nexus-mail-web,nexus-mail-mobile')
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.string().min(1)).min(1)),
    /** Providers in fallback order, e.g. `ollama,anthropic`. */
    ASSISTANT_PROVIDERS: z
      .string()
      .default('ollama')
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.enum(PROVIDERS)).min(1)),
    /** Only the local provider is used, whatever the chain says (organization privacy policy). */
    ASSISTANT_LOCAL_ONLY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    OLLAMA_URL: z.url().default('http://127.0.0.1:11434'),
    OLLAMA_MODEL: z.string().min(1).default('qwen2.5:0.5b'),
    OPENAI_MODEL: z.string().min(1).default('gpt-4.1-mini'),
    OPENROUTER_MODEL: z.string().min(1).default('openai/gpt-4.1-mini'),
    ANTHROPIC_MODEL: z.string().min(1).default('claude-sonnet-5-5'),
    GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
    /** Names of the variables holding provider keys; the keys themselves never appear in configuration. */
    OPENAI_API_KEY_ENV: envName.default('OPENAI_API_KEY'),
    OPENROUTER_API_KEY_ENV: envName.default('OPENROUTER_API_KEY'),
    ANTHROPIC_API_KEY_ENV: envName.default('ANTHROPIC_API_KEY'),
    GEMINI_API_KEY_ENV: envName.default('GEMINI_API_KEY'),
    RATE_LIMIT_BURST: z.coerce.number().int().min(1).default(10),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
    MAX_OUTPUT_TOKENS: z.coerce.number().int().min(16).max(8192).default(1024),
    /** Upper bound of mail text per request, in characters. */
    MAX_INPUT_CHARS: z.coerce.number().int().min(1000).default(60_000),
  })
  .refine((config) => !config.ASSISTANT_LOCAL_ONLY || config.ASSISTANT_PROVIDERS.includes('ollama'), {
    message: 'ASSISTANT_LOCAL_ONLY needs ollama in ASSISTANT_PROVIDERS',
    path: ['ASSISTANT_PROVIDERS'],
  });

export type AppConfig = z.output<typeof configSchema>;

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly. Provider keys are read the same way (`OPENAI_API_KEY_FILE`).
 */
export function withFileSecrets(
  environment: Record<string, string | undefined>,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): Record<string, string | undefined> {
  const resolved = { ...environment };
  for (const [key, path] of Object.entries(environment)) {
    const name = key.slice(0, -'_FILE'.length);
    if (!key.endsWith('_FILE') || !path || resolved[name] !== undefined) continue;
    resolved[name] = read(path).replace(/\r?\n$/, '');
  }
  return resolved;
}

export function loadConfig(environment: Record<string, string | undefined>): AppConfig {
  return configSchema.parse(withFileSecrets(environment));
}
