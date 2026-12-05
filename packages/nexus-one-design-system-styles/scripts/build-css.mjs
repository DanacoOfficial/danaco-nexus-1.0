// Writes dist/nexus.css: tokens, document base and all component rules in one stylesheet for
// portals (React) and documentation. Lit components adopt componentCss in their shadow roots.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baseCss, componentCss } from '../dist/lib/index.js';

const tokens = readFileSync(fileURLToPath(import.meta.resolve('@nexus/tokens/css')), 'utf8');
const target = fileURLToPath(new URL('../dist/nexus.css', import.meta.url));
mkdirSync(target.slice(0, target.lastIndexOf('/')), { recursive: true });
writeFileSync(target, `${tokens}\n${baseCss}\n${componentCss}\n`);
