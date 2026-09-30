import { GenericContainer, Wait } from 'testcontainers';
import type { TestProject } from 'vitest/node';
// Relative imports: global setup runs outside the per-project resolve conditions.
import { startTestInfrastructure } from '../../../../../nexus-account/packages/service-kit/src/testing/index';
import { runMigrations } from '../../src/database/migrate';

/** Image and model versions match docker compose and Helm values. */
export const OLLAMA_IMAGE = 'ollama/ollama:0.12.3';
export const OLLAMA_MODEL = 'qwen2.5:0.5b';
/** Named Docker volume, so the model is downloaded once per host instead of once per run. */
export const OLLAMA_VOLUME = 'nexus-ollama-models';

declare module 'vitest' {
  export interface ProvidedContext {
    postgresUrl: string;
    valkeyUrl: string;
    ollamaUrl: string;
  }
}

/** One set of containers for the integration run: PostgreSQL, Valkey and Ollama with a small model. */
export default async function setup(project: TestProject) {
  const [infra, ollama] = await Promise.all([
    startTestInfrastructure(),
    new GenericContainer(OLLAMA_IMAGE)
      .withBindMounts([{ source: OLLAMA_VOLUME, target: '/root/.ollama' }])
      .withExposedPorts(11434)
      .withWaitStrategy(Wait.forHttp('/api/version', 11434))
      .start(),
  ]);
  const pull = await ollama.exec(['ollama', 'pull', OLLAMA_MODEL]);
  if (pull.exitCode !== 0) throw new Error(`ollama pull failed: ${pull.output}`);
  await runMigrations(infra.postgresUrl);
  project.provide('postgresUrl', infra.postgresUrl);
  project.provide('valkeyUrl', infra.valkeyUrl);
  project.provide('ollamaUrl', `http://${ollama.getHost()}:${ollama.getMappedPort(11434)}`);
  return async () => {
    await Promise.all([infra.stop(), ollama.stop()]);
  };
}
