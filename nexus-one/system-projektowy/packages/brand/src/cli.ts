import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateAssets, installChromiumOverrides, loadSources } from './generate.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const assets = `${root}assets`;
const { files } = generateAssets(loadSources(`${root}src/logo`), assets);
console.log(`brand: ${files.length} assets written to ${assets}`);

// When the browser overlay repository sits next to this one (workspace layout), refresh its overrides.
const overrides =
  process.env.NEXUS_BROWSER_OVERRIDES ??
  fileURLToPath(new URL('../../../../nexus-one-browser/overrides', import.meta.url));
if (existsSync(overrides)) {
  console.log(
    `brand: ${installChromiumOverrides(assets, overrides, files)} Chromium overrides installed in ${overrides}`,
  );
}
