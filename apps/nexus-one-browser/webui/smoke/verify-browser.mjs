// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/smoke/verify-browser.mjs
// Responsibility:   Implements verify-browser.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Smoke test of a built Nexus One binary (F8 gate, PRD BR-01 and BR-09), driven over the
// DevTools protocol. Checks the version page, the user agent and the hosts contacted during an
// idle start (net log, which also covers browser-process traffic such as GCM or updaters).
//   node smoke/verify-browser.mjs <path to chrome binary>
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

// Google hosts the browser may contact (ADR-0010): Chrome Web Store and security components.
const ALLOWED = [
  /^clients2\.google\.com$/,
  /^clients2\.googleusercontent\.com$/,
  /^chromewebstore\.googleapis\.com$/,
  /^update\.googleapis\.com$/,
  /(^|\.)gvt1\.com$/,
  /^dl\.google\.com$/,
];
const GOOGLE = /(google|gstatic|gvt1|doubleclick|youtube|googleapis)/;

export function unexpectedHosts(netLog) {
  const text = netLog.trimEnd().replace(/,$/, '');
  const data = JSON.parse(text.endsWith('}') ? text : `${text}]}`);
  const hosts = new Set();
  for (const event of data.events ?? []) {
    for (const key of ['url', 'host', 'origin']) {
      const value = event.params?.[key];
      const match = typeof value === 'string' ? /^(?:[a-z-]+:\/\/)?([^/:]+)/.exec(value) : null;
      if (match) hosts.add(match[1]);
    }
  }
  return [...hosts]
    .filter((host) => GOOGLE.test(host) && !ALLOWED.some((re) => re.test(host)))
    .sort();
}

async function main(executablePath) {
  const work = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-smoke-'));
  const netLog = join(work, 'netlog.json');
  let failed = false;
  const report = (ok, message) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
    if (!ok) failed = true;
  };
  const context = await chromium.launchPersistentContext(join(work, 'profile'), {
    executablePath,
    headless: true,
    args: ['--no-first-run', `--log-net-log=${netLog}`, '--net-log-capture-mode=Default'],
  });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto('chrome://version');
    const version = await page.locator('body').innerText();
    report(/Nexus One/.test(version), 'the version page names Nexus One');
    report(
      /Chromium\s+\d+\.\d+/.test(version) || /\d+\.\d+\.\d+\.\d+/.test(version),
      'the version page shows the Chromium version',
    );
    const userAgent = await page.evaluate(() => navigator.userAgent);
    report(
      /Chrome\//.test(userAgent) && !/nexus/i.test(userAgent),
      `user agent is Chromium-compatible: ${userAgent}`,
    );
    // Idle period for background services started after the first window.
    await page.waitForTimeout(20_000);
  } finally {
    await context.close();
  }
  const unexpected = unexpectedHosts(readFileSync(netLog, 'utf8'));
  report(
    unexpected.length === 0,
    `idle start contacts no Google host outside the allow-list${unexpected.length ? `: ${unexpected.join(', ')}` : ''}`,
  );
  rmSync(work, { recursive: true, force: true });
  return failed ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const binary = process.argv[2];
  if (!binary) {
    console.error('usage: node smoke/verify-browser.mjs <chrome binary>');
    process.exit(2);
  }
  process.exit(await main(binary));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
