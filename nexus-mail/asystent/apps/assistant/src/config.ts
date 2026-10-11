import { readFileSync } from 'node:fs';
import { z } from 'zod';

const PROVIDERS = ['nexus', 'ollama'] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(13003),
    HOME_ISSUER: z.url(),
    HOME_AUDIENCE: z.string().min(1).default('nexus-mail'),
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
    CONTROL_PLANE_URL: z.url(),
    ASSISTANT_PROVIDERS: z
      .string()
      .default('nexus,ollama')
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.enum(PROVIDERS)).min(1)),
    NEXUS_API_URL: z.url().optional(),
    NEXUS_ASSISTANT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(600_000).default(120_000),
    /** Only the local provider is used for everyone, whatever the chain says (installation policy). */
    ASSISTANT_LOCAL_ONLY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    OLLAMA_URL: z.url().default('http://127.0.0.1:11434'),
    OLLAMA_MODEL: z.string().min(1).default('qwen2.5:0.5b'),
    RATE_LIMIT_BURST: z.coerce.number().int().min(1).default(10),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
    MAX_OUTPUT_TOKENS: z.coerce.number().int().min(16).max(8192).default(1024),
    /** Upper bound of third-party text per request, in characters (the Nexus API takes 60 000). */
    MAX_INPUT_CHARS: z.coerce.number().int().min(1000).max(58_000).default(55_000),
  })
  .refine((config) => !config.ASSISTANT_LOCAL_ONLY || config.ASSISTANT_PROVIDERS.includes('ollama'), {
    message: 'ASSISTANT_LOCAL_ONLY needs ollama in ASSISTANT_PROVIDERS',
    path: ['ASSISTANT_PROVIDERS'],
  })
  .refine((config) => !config.ASSISTANT_PROVIDERS.includes('nexus') || config.NEXUS_API_URL !== undefined, {
    message: 'the nexus provider needs NEXUS_API_URL',
    path: ['NEXUS_API_URL'],
  });

export type AppConfig = z.output<typeof configSchema>;

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly.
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
