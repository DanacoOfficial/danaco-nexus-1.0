// Performance measurements of a built browser (F11): cold start and new tab page.
//   node smoke/measure-performance.mjs <path to chrome binary> [runs=10]
// Cold start: process launch until the first page is loaded, on a fresh profile each run.
// New tab: opening a tab on chrome://newtab until the Nexus page has rendered its content.
// Prints median and p95 per metric as JSON; the same script measures other browsers (Edge,
// Chrome) by passing their binary.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

export function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)];
  return {
    runs: sorted.length,
    medianMs: Math.round(at(0.5)),
    p95Ms: Math.round(at(0.95)),
    minMs: Math.round(sorted[0]),
    maxMs: Math.round(sorted.at(-1)),
  };
}

async function coldStart(executablePath) {
  const work = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-perf-'));
  try {
    const started = performance.now();
    const context = await chromium.launchPersistentContext(join(work, 'profile'), {
      executablePath,
      headless: true,
      args: ['--no-first-run', '--no-default-browser-check'],
    });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto('about:blank');
    const elapsed = performance.now() - started;
    await context.close();
    return elapsed;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function newTabTimes(executablePath, runs) {
  const work = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-perf-'));
  const context = await chromium.launchPersistentContext(join(work, 'profile'), {
    executablePath,
    headless: true,
    args: ['--no-first-run'],
  });
  const samples = [];
  try {
    for (let i = 0; i < runs + 1; i += 1) {
      const page = await context.newPage();
      const started = performance.now();
      await page.goto('chrome://newtab/');
      // Nexus page: rendered content (a page that never renders fails the run instead of
      // reporting the timeout as a measurement); other browsers: their NTP has loaded.
      if (new URL(page.url()).host === 'nexus-newtab') {
        await page.waitForSelector('nexus-newtab-app main', { timeout: 10000 });
      } else {
        await page.waitForLoadState('load');
      }
      const elapsed = performance.now() - started;
      if (i > 0) samples.push(elapsed); // the first open also warms the renderer
      await page.close();
    }
  } finally {
    await context.close();
    rmSync(work, { recursive: true, force: true });
  }
  return samples;
}

async function main(executablePath, runs) {
  const cold = [];
  for (let i = 0; i < runs; i += 1) cold.push(await coldStart(executablePath));
  const result = {
    browser: executablePath,
    coldStart: summarize(cold),
    newTab: summarize(await newTabTimes(executablePath, runs)),
  };
  console.log(JSON.stringify(result, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [executablePath, runs = '10'] = process.argv.slice(2);
  if (!executablePath) {
    console.error('usage: measure-performance.mjs <chrome binary> [runs]');
    process.exit(2);
  }
  await main(executablePath, Number(runs));
}
