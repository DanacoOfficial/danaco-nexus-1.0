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

export function loadConfig(environment: Record<string, string | undefined>): AppConfig {
  return configSchema.parse(environment);
}
