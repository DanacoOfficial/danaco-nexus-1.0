// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/smoke/measure-performance.mjs
// Responsibility:   Implements measure-performance.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Performance measurements of a built browser (F11): cold start, new tab page and memory.
//   node smoke/measure-performance.mjs <path to chrome binary> [runs=10]
// Cold start: process launch until the first page is loaded, on a fresh profile each run.
// New tab: opening a tab on chrome://newtab until the Nexus page has rendered its content.
// Prints median and p95 per metric as JSON; the same script measures other browsers (Edge,
// Chrome) by passing their binary.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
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

/** Proportional set size (MB) of every process started with `--user-data-dir=<profile>`. */
export function profilePssMb(profile) {
  let kb = 0;
  for (const pid of readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
    try {
      const cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!cmdline.includes(`--user-data-dir=${profile}`)) continue;
      const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
      kb += Number(/^Pss:\s+(\d+) kB/m.exec(rollup)?.[1] ?? 0);
    } catch {
      // The process exited while it was being read.
    }
  }
  return Math.round(kb / 1024);
}

// Memory: the same five static pages in both browsers (no network, no browser-specific NTP),
// measured after they settle. PSS splits shared pages between processes, so the sum is not
// inflated by shared libraries.
async function memoryMb(executablePath) {
  const work = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-perf-'));
  const profile = join(work, 'profile');
  const context = await chromium.launchPersistentContext(profile, {
    executablePath,
    headless: true,
    args: ['--no-first-run'],
  });
  try {
    for (let i = 0; i < 5; i += 1) {
      const page = await context.newPage();
      await page.goto(
        `data:text/html,<title>Page ${i}</title><h1>Page ${i}</h1>${'<p>lorem ipsum</p>'.repeat(200)}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
    return profilePssMb(profile);
  } finally {
    await context.close();
    rmSync(work, { recursive: true, force: true });
  }
}

async function main(executablePath, runs) {
  const cold = [];
  for (let i = 0; i < runs; i += 1) cold.push(await coldStart(executablePath));
  const memory = [];
  for (let i = 0; i < Math.min(runs, 5); i += 1) memory.push(await memoryMb(executablePath));
  const result = {
    browser: executablePath,
    coldStart: summarize(cold),
    newTab: summarize(await newTabTimes(executablePath, runs)),
    memoryFivePagesMb: {
      runs: memory.length,
      median: [...memory].sort((a, b) => a - b)[Math.floor(memory.length / 2)],
    },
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
