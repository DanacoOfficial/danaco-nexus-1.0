import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';
// Relative imports: global setup runs outside the per-project resolve conditions.
import { startTestInfrastructure } from '../../../../../nexus-account/packages/service-kit/src/testing/index';
import { runMigrations } from '../../src/database/migrate';

/** Image versions match docker compose and Helm values. */
/** MinIO no longer publishes images; this is the last archived Bitnami build (ADR-0024). */
export const MINIO_IMAGE = 'bitnamilegacy/minio:2025.7.23';
export const CLAMAV_IMAGE = 'clamav/clamav:1.4';

declare module 'vitest' {
  export interface ProvidedContext {
    postgresUrl: string;
    valkeyUrl: string;
    s3Endpoint: string;
    clamavHost: string;
    clamavPort: number;
  }
}

export const BUCKET = 'nexus-cloud-test';
export const S3_KEY = 'nexus-test';
export const S3_SECRET = 'nexus-test-secret';

/** One set of containers for the integration run: PostgreSQL, Valkey, MinIO and ClamAV. */
export default async function setup(project: TestProject) {
  const [infra, minio, clamav] = await Promise.all([
    startTestInfrastructure(),
    new GenericContainer(MINIO_IMAGE)
      .withEnvironment({ MINIO_ROOT_USER: S3_KEY, MINIO_ROOT_PASSWORD: S3_SECRET })
      .withExposedPorts(9000)
      .withWaitStrategy(Wait.forHttp('/minio/health/ready', 9000))
      .start(),
    // The image ships signature databases; clamd listens once they are loaded.
    new GenericContainer(CLAMAV_IMAGE)
      .withEnvironment({ CLAMAV_NO_FRESHCLAMD: 'true', CLAMAV_NO_MILTERD: 'true' })
      .withExposedPorts(3310)
      .withWaitStrategy(Wait.forListeningPorts())
      .withStartupTimeout(300_000)
      .start(),
  ]);
  const s3Endpoint = `http://${minio.getHost()}:${minio.getMappedPort(9000)}`;
  await new S3Client({
    endpoint: s3Endpoint,
    region: 'eu-central-1',
    forcePathStyle: true,
    credentials: { accessKeyId: S3_KEY, secretAccessKey: S3_SECRET },
  }).send(new CreateBucketCommand({ Bucket: BUCKET }));
  await runMigrations(infra.postgresUrl);
  project.provide('postgresUrl', infra.postgresUrl);
  project.provide('valkeyUrl', infra.valkeyUrl);
  project.provide('s3Endpoint', s3Endpoint);
  project.provide('clamavHost', clamav.getHost());
  project.provide('clamavPort', clamav.getMappedPort(3310));
  return async () => {
    await Promise.all([infra.stop(), minio.stop(), clamav.stop()]);
  };
}
