#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-stack/perf/smtp-load.mjs
// Responsibility:   Implements smtp-load.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// SMTP load generator for the MX listener: `count` messages over `connections` parallel sessions
// (plain SMTP, as a sending server would), repeated `runs` times. Prints per-run throughput and the
// median and p95 of single-message latency (MAIL FROM → 250 after DATA) as JSON lines.
// Usage: node perf/smtp-load.mjs --host 127.0.0.1 --port 12525 --to postmaster@example.com \
//          [--count 500] [--connections 10] [--runs 10] [--size 4096]
import net from 'node:net';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: '127.0.0.1' },
    port: { type: 'string', default: '12525' },
    to: { type: 'string' },
    from: { type: 'string', default: 'load@perf.invalid' },
    count: { type: 'string', default: '500' },
    connections: { type: 'string', default: '10' },
    runs: { type: 'string', default: '10' },
    size: { type: 'string', default: '4096' },
    'per-session': { type: 'string', default: '10' },
  },
});
if (!values.to) throw new Error('--to is required');

const body = 'x'.repeat(76) + '\r\n';
const payload = (id) =>
  [
    `From: <${values.from}>`,
    `To: <${values.to}>`,
    `Subject: perf ${id}`,
    `Message-ID: <${id}@perf.invalid>`,
    `Date: ${new Date().toUTCString()}`,
    '',
    body.repeat(Math.max(1, Math.round(Number(values.size) / body.length))),
  ].join('\r\n');

/** One SMTP session: a line-based request/response exchange with multi-line replies. */
function session() {
  const socket = net.connect(Number(values.port), values.host);
  socket.setEncoding('utf8');
  let buffer = '';
  const waiting = [];
  socket.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.search(/^\d{3} .*\r\n/m)) !== -1) {
      const lineEnd = buffer.indexOf('\r\n', end);
      const reply = buffer.slice(0, lineEnd);
      buffer = buffer.slice(lineEnd + 2);
      waiting.shift()?.(reply);
    }
  });
  const read = () => new Promise((resolve) => waiting.push(resolve));
  const send = async (line, expect) => {
    const reply = read();
    socket.write(line);
    const text = await reply;
    if (!text.split('\n').pop().startsWith(expect)) throw new Error(`${line.trim()} → ${text}`);
  };
  return { socket, read, send };
}

/** Sessions carry at most `per-session` messages (Stalwart limits messages per session, as MTAs do). */
async function worker(ids, latencies) {
  const limit = Number(values['per-session']);
  for (let start = 0; start < ids.length; start += limit) {
    await deliver(ids.slice(start, start + limit), latencies);
  }
}

async function deliver(ids, latencies) {
  const smtp = session();
  const greeting = await smtp.read();
  if (!greeting.startsWith('220')) throw new Error(`greeting ${greeting}`);
  await smtp.send('EHLO perf.invalid\r\n', '250');
  for (const id of ids) {
    const started = performance.now();
    await smtp.send(`MAIL FROM:<${values.from}>\r\n`, '250');
    await smtp.send(`RCPT TO:<${values.to}>\r\n`, '250');
    await smtp.send('DATA\r\n', '354');
    await smtp.send(`${payload(id)}\r\n.\r\n`, '250');
    latencies.push(performance.now() - started);
  }
  await smtp.send('QUIT\r\n', '221').catch(() => undefined);
  smtp.socket.end();
}

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

for (let run = 1; run <= Number(values.runs); run += 1) {
  const count = Number(values.count);
  const connections = Number(values.connections);
  const latencies = [];
  const started = performance.now();
  await Promise.all(
    Array.from({ length: connections }, (_, worker_) =>
      worker(
        Array.from({ length: count }, (_, index) => index).filter((index) => index % connections === worker_)
          .map((index) => `r${run}-${index}-${Date.now()}`),
        latencies,
      ),
    ),
  );
  const seconds = (performance.now() - started) / 1000;
  latencies.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      run,
      messages: count,
      connections,
      seconds: Number(seconds.toFixed(3)),
      perSecond: Number((count / seconds).toFixed(1)),
      latencyMedianMs: Number(quantile(latencies, 0.5).toFixed(1)),
      latencyP95Ms: Number(quantile(latencies, 0.95).toFixed(1)),
    }),
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
