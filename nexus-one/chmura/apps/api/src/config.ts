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

export const cloudEnvSchema = z.object({
  ...baseEnv,
  /** Issuer of access tokens (Nexus Account origin) and its JWKS document. */
  ACCOUNT_ISSUER: z.url(),
  ACCOUNT_JWKS_URL: z.url(),
  /** Origin of the web portal (share pages link there). */
  PORTAL_ORIGIN: z.url(),
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().default('eu-central-1'),
  S3_BUCKET: z.string().min(3),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  /** MinIO and most self-hosted S3 implementations need path-style addressing. */
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** Current key-encryption key "<id>:<base64>" and previous ones for rotation (ADR-0015). */
  NEXUS_KEK: z.string().regex(/^[\w.-]+:[A-Za-z0-9+/=]+$/),
  NEXUS_KEK_PREVIOUS: csv,
  CLAMAV_HOST: z.string().min(1),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  /** Largest tus PATCH request accepted in one piece; clients split uploads into chunks. */
  UPLOAD_CHUNK_LIMIT_BYTES: z.coerce
    .number()
    .int()
    .min(5 * 1024 * 1024)
    .default(64 * 1024 * 1024),
});

export type CloudConfig = z.infer<typeof cloudEnvSchema>;
export const CLOUD_CONFIG = Symbol('CLOUD_CONFIG');

export function loadCloudConfig(
  env: Record<string, string | undefined> = process.env,
): CloudConfig {
  return loadConfig(cloudEnvSchema, env);
}
