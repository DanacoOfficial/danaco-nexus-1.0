import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';

/** Image versions match docker compose and Helm values so tests run against production engines. */
export const POSTGRES_IMAGE = 'postgres:18-alpine';
export const VALKEY_IMAGE = 'valkey/valkey:9-alpine';

export interface TestInfrastructure {
  postgresUrl: string;
  valkeyUrl: string;
  stop(): Promise<void>;
}

export async function startTestInfrastructure(): Promise<TestInfrastructure> {
  const [postgres, valkey]: [StartedPostgreSqlContainer, StartedRedisContainer] = await Promise.all(
    [
      new PostgreSqlContainer(POSTGRES_IMAGE)
        .withDatabase('nexus')
        .withUsername('nexus')
        .withPassword('nexus')
        .start(),
      new RedisContainer(VALKEY_IMAGE).start(),
    ],
  );
  return {
    postgresUrl: postgres.getConnectionUri(),
    valkeyUrl: valkey.getConnectionUrl(),
    async stop() {
      await Promise.all([postgres.stop(), valkey.stop()]);
    },
  };
}
