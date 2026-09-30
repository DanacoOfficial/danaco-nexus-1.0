import { readFileSync } from 'node:fs';
import { z } from 'zod';

export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(13004),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Issuer of Nexus Accounts (with `/oidc`); its JWKS verifies portal tokens. */
  ACCOUNTS_ISSUER: z.url(),
  /** Base URL of Nexus Accounts for its administration API and token endpoint. */
  ACCOUNTS_URL: z.url(),
  ADMIN_AUDIENCE: z.string().min(1).default('nexus-mail-admin'),
  CONTROL_PLANE_URL: z.url(),
  /** One of the control plane's `SERVICE_TOKENS`. */
  CONTROL_PLANE_TOKEN: z.string().min(32),
  SERVICE_CLIENT_ID: z.string().min(1).default('nexus-admin-service'),
  SERVICE_CLIENT_SECRET: z.string().min(32),
});

export type AppConfig = z.output<typeof configSchema>;

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly. Keeps secrets out of `docker inspect` and process listings.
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
