// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-stack/stalwart-trials.mjs
// Responsibility:   Implements stalwart-trials.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Próby na API zarządzania Stalwarta etapu (decyzja D20). Skrypt działa w kontenerze płaszczyzny sterowania
// z UID konta pliku klucza API, sam czyta klucz i nie wypisuje go; pola z sekretami w wynikach są pomijane.
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';

const USAGE = `użycie: stalwart-trials.sh <etap> <polecenie>
  schema                        schemat /api/schema serwera poczty etapu (JSON)
  get <typ> [id...]             obiekty typu, np. MtaMilter, WebHook (pola z sekretami pominięte)
  set <typ> <argumenty JSON>    wywołanie <typ>/set: {"create":...}, {"update":...}, {"destroy":[...]}
  smtp <adresat> clean|eicar    wiadomość na port 25 serwera poczty; wypisuje odpowiedzi SMTP
`;
const HIDDEN = /secret|password|private|token|key$/i;
const KEY_PATH = process.env.STALWART_API_KEY_PATH ?? '/credentials/stalwart_api_key';
const BASE = (process.env.STALWART_URL ?? 'http://stalwart:8080').replace(/\/+$/, '');

function hide(value) {
  if (Array.isArray(value)) return value.map(hide);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, inner]) => [name, HIDDEN.test(name) ? '<pominięte>' : hide(inner)]),
  );
}

const token = () => readFileSync(KEY_PATH, 'utf8').trim();
const client = () => new StalwartAdminClient({ baseUrl: BASE, auth: { type: 'bearer', token: token() } });

async function schema() {
  const response = await fetch(`${BASE}/api/schema`, { headers: { authorization: `Bearer ${token()}` } });
  if (!response.ok) throw new Error(`/api/schema: HTTP ${response.status}`);
  process.stdout.write(await response.text());
}

// Testowy ciąg EICAR składany w czasie działania, żeby plik skryptu nie był wykrywany jako zarażony.
const EICAR = ['X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR', '-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join('');

function message(recipient, kind) {
  const head = [
    'From: Proba <proba@proby.invalid>',
    `To: ${recipient}`,
    `Subject: proba antywirusa (${kind})`,
    `Message-ID: <proba-${Date.now()}@proby.invalid>`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
  ];
  if (kind === 'clean') return [...head, 'Content-Type: text/plain', '', 'Wiadomosc proby.', ''].join('\r\n');
  return [
    ...head,
    'Content-Type: multipart/mixed; boundary="b"',
    '',
    '--b',
    'Content-Type: text/plain',
    '',
    'Zalacznik proby.',
    '--b',
    'Content-Type: application/octet-stream; name="eicar.com"',
    'Content-Disposition: attachment; filename="eicar.com"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(EICAR).toString('base64'),
    '--b--',
    '',
  ].join('\r\n');
}

/** Minimal SMTP dialogue on port 25; every reply is printed and the reply to the message decides the status. */
async function smtp(recipient, kind) {
  if (!recipient || !['clean', 'eicar'].includes(kind)) throw new Error(USAGE);
  const socket = net.connect({ host: new URL(BASE).hostname, port: 25 });
  let buffer = '';
  let waiting = null;
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    for (let match = /^(\d{3}) [^\r\n]*\r\n/m.exec(buffer); match; match = /^(\d{3}) [^\r\n]*\r\n/m.exec(buffer)) {
      buffer = buffer.slice(match.index + match[0].length);
      waiting?.(match[0].trimEnd());
    }
  });
  const reply = () =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('SMTP: brak odpowiedzi w 120 s')), 120_000);
      waiting = (line) => {
        clearTimeout(timer);
        waiting = null;
        resolve(line);
      };
    });
  const send = async (line, label = line) => {
    socket.write(`${line}\r\n`);
    const answer = await reply();
    process.stdout.write(`${label} -> ${answer}\n`);
    return answer;
  };
  process.stdout.write(`powitanie -> ${await reply()}\n`);
  await send('EHLO proby.invalid');
  await send('MAIL FROM:<proba@proby.invalid>');
  let final = await send(`RCPT TO:<${recipient}>`);
  if (final.startsWith('250')) {
    await send('DATA');
    final = await send(`${message(recipient, kind).replace(/^\./gm, '..')}\r\n.`, '<treść wiadomości>');
  }
  socket.end('QUIT\r\n');
  return final.startsWith('250') ? 0 : 1;
}

async function main([command, ...args]) {
  if (command === 'schema') {
    await schema();
    return 0;
  }
  if (command === 'get' && args[0]) {
    const [type, ...ids] = args;
    process.stdout.write(`${JSON.stringify(hide(await client().get(type, ids.length ? ids : null)), null, 2)}\n`);
    return 0;
  }
  if (command === 'set' && args[0] && args[1]) {
    const result = await client().invoke(`${args[0]}/set`, JSON.parse(args[1]));
    process.stdout.write(`${JSON.stringify(hide(result), null, 2)}\n`);
    return 0;
  }
  if (command === 'smtp') return smtp(args[0], args[1]);
  process.stderr.write(USAGE);
  return 2;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
