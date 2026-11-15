// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import { resolve } from 'node:path';

/** The binary under test: `NEXUS_E2E_APPLICATION`, else the `pnpm build:e2e` output of `src-tauri/target`. */
export const application =
  process.env['NEXUS_E2E_APPLICATION'] ??
  resolve(import.meta.dirname, '../src-tauri/target/release/nexus-mail-desktop');
