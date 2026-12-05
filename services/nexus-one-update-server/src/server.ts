// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/server.ts
// Responsibility:   Implements server.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { CupSigner, parseCup2Key } from './cup.js';
import { IntakeFullError } from './intake.js';
import { buildResponse, type Release, SAFE_JSON_PREFIX, updateRequestSchema } from './omaha.js';
import { isOnList, parseEntry, parseHostList, type ThreatListFile } from './threats.js';

/**
 * HTTP front of the update server: POST /service/update2/json (Omaha 4, CUP-signed),
 * POST /cr/report and /log/ (intake), GET /protection/hosts.txt, POST /protection/report
 * {"host"} (a listed host is wrongly blocked), GET and HEAD /repo/ (release files, byte ranges),
 * GET /healthz.
 * Errors are RFC 9457 problem documents.
 */

const REPO_TYPES: Record<string, string> = {
  '.deb': 'application/vnd.debian.binary-package',
  '.gpg': 'application/pgp-signature',
  '.asc': 'application/pgp-keys',
  '.gz': 'application/gzip',
  '.xz': 'application/x-xz',
  '.apk': 'application/vnd.android.package-archive',
  '': 'text/plain; charset=utf-8',
};

/**
 * The byte range a `Range` header asks of a file of `size` bytes (RFC 9110, one range only):
 * `undefined` when the whole file is to be sent (no header, a unit other than bytes, several ranges
 * or a malformed one), `'unsatisfiable'` when the range lies beyond the end. A phone resumes an
 * interrupted download of the APK this way instead of starting over.
 */
export function parseByteRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!match || (match[1] === '' && match[2] === '')) return undefined;
  if (match[1] === '') {
    // A suffix: the last N bytes.
    const length = Number(match[2]);
    if (length === 0 || size === 0) return 'unsatisfiable';
    return { start: Math.max(size - length, 0), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (match[2] !== '' && Number(match[2]) < start) return undefined;
  if (start >= size) return 'unsatisfiable';
  return { start, end };
}

export const MAX_BODY_BYTES = 256 * 1024;
export const MAX_REPORT_BYTES = 8 * 1024 * 1024;
export const MAX_THREAT_REPORT_BYTES = 1024;

export interface IntakeSink {
  crashReport(body: Buffer, contentType: string): Promise<void>;
  eventLog(body: Buffer, contentType: string): Promise<void>;
  threatReport(host: string): Promise<void>;
}

export interface ServerOptions {
  releases: () => readonly Release[];
  signer: CupSigner;
  sink: IntakeSink;
  serverName: string;
  /** Current threat list; undefined until the first build. */
  threatList?: () => ThreatListFile | undefined;
  /** Release files and package repositories published by `deploy/publish-*.sh`, served under /repo/. */
  repoDir?: string;
  now?: () => Date;
  log?: (entry: Record<string, unknown>) => void;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly title: string,
    readonly detail?: string,
  ) {
    super(title);
  }
}

function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > limit) {
      reject(new HttpError(413, 'Payload Too Large'));
      req.resume();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, 'Payload Too Large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function problem(res: ServerResponse, error: HttpError) {
  res.writeHead(error.status, { 'content-type': 'application/problem+json' });
  res.end(
    JSON.stringify({
      type: 'about:blank',
      title: error.title,
      status: error.status,
      ...(error.detail ? { detail: error.detail } : {}),
    }),
  );
}

export function createHandler(options: ServerOptions) {
  const now = options.now ?? (() => new Date());
  const log = options.log ?? (() => undefined);

  async function updateCheck(req: IncomingMessage, res: ServerResponse, url: URL) {
    const cup = parseCup2Key(url.searchParams.get('cup2key') ?? undefined);
    if (!cup) throw new HttpError(400, 'Bad Request', 'cup2key is required');
    if (!options.signer.has(cup.keyId)) {
      throw new HttpError(400, 'Bad Request', `Unknown CUP key ${cup.keyId}`);
    }
    const body = await readBody(req, MAX_BODY_BYTES);
    let json: unknown;
    try {
      json = JSON.parse(body.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Bad Request', 'Body is not JSON');
    }
    const parsed = updateRequestSchema.safeParse(json);
    if (!parsed.success) throw new HttpError(400, 'Bad Request', 'Not an Omaha 4.0 request');
    const request = parsed.data.request;
    const response =
      SAFE_JSON_PREFIX +
      JSON.stringify(buildResponse(request, options.releases(), now(), options.serverName));
    const proof = options.signer.proof(cup, body, response);
    log({
      msg: 'updatecheck',
      apps: request.apps.map((app) => app.appid),
      test: request.testsource !== '',
    });
    res.writeHead(200, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-cup-server-proof': proof,
      etag: `W/"${proof}"`,
    });
    res.end(response);
  }

  let listed: { etag: string; hosts: Set<string> } | undefined;
  function listedHosts(): Set<string> {
    const list = options.threatList?.();
    if (!list) throw new HttpError(503, 'Service Unavailable', 'No threat list yet');
    if (listed?.etag !== list.etag) {
      listed = { etag: list.etag, hosts: parseHostList(list.body.toString('utf8')) };
    }
    return listed.hosts;
  }

  /** A report that a listed host is wrongly blocked; only the host is kept, counted per day. */
  async function threatReport(req: IncomingMessage, res: ServerResponse) {
    const body = await readBody(req, MAX_THREAT_REPORT_BYTES);
    let host: string | undefined;
    try {
      const parsed = JSON.parse(body.toString('utf8')) as { host?: unknown };
      host = typeof parsed.host === 'string' ? parseEntry(parsed.host) : undefined;
    } catch {
      host = undefined;
    }
    if (!host) throw new HttpError(400, 'Bad Request', 'host is required');
    if (!isOnList(listedHosts(), host)) {
      throw new HttpError(422, 'Unprocessable Content', 'host is not on the threat list');
    }
    try {
      await options.sink.threatReport(host);
    } catch (error) {
      if (error instanceof IntakeFullError)
        throw new HttpError(503, 'Service Unavailable', error.message);
      throw error;
    }
    res.writeHead(204);
    res.end();
  }

  async function intake(
    req: IncomingMessage,
    res: ServerResponse,
    store: (body: Buffer, type: string) => Promise<void>,
  ) {
    const body = await readBody(req, MAX_REPORT_BYTES);
    if (body.length === 0) throw new HttpError(400, 'Bad Request', 'Empty body');
    try {
      await store(body, req.headers['content-type'] ?? 'application/octet-stream');
    } catch (error) {
      if (error instanceof IntakeFullError)
        throw new HttpError(503, 'Service Unavailable', error.message);
      throw error;
    }
    res.writeHead(204);
    res.end();
  }

  /** A file of the release directory; paths never leave `repoDir`. */
  async function repoFile(req: IncomingMessage, res: ServerResponse, relative: string) {
    if (!options.repoDir) throw new HttpError(404, 'Not Found');
    const root = resolve(options.repoDir);
    let decoded;
    try {
      decoded = decodeURIComponent(relative);
    } catch {
      // A malformed percent-encoding names no file of the repository.
      throw new HttpError(404, 'Not Found');
    }
    const file = resolve(root, decoded);
    if (!file.startsWith(`${root}${sep}`)) throw new HttpError(404, 'Not Found');
    let info;
    try {
      info = await stat(file);
    } catch {
      throw new HttpError(404, 'Not Found');
    }
    if (!info.isFile()) throw new HttpError(404, 'Not Found');
    const headers = {
      'content-type': REPO_TYPES[extname(file)] ?? 'application/octet-stream',
      'accept-ranges': 'bytes',
      // Package files never change; indexes change with each release.
      'cache-control':
        extname(file) === '.deb' ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    // A file has no validator here, so a conditional range (If-Range) is answered with the whole file.
    const range = req.headers['if-range']
      ? undefined
      : parseByteRange(req.headers.range, info.size);
    if (range === 'unsatisfiable') {
      res.writeHead(416, { 'content-range': `bytes */${info.size}`, 'content-length': '0' });
      res.end();
      return;
    }
    if (range) {
      res.writeHead(206, {
        ...headers,
        'content-range': `bytes ${range.start}-${range.end}/${info.size}`,
        'content-length': String(range.end - range.start + 1),
      });
    } else {
      res.writeHead(200, { ...headers, 'content-length': String(info.size) });
    }
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    await pipeline(createReadStream(file, range ?? {}), res);
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/healthz') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('ok');
        return;
      }
      if (req.method === 'GET' && url.pathname === '/protection/hosts.txt') {
        const list = options.threatList?.();
        if (!list) throw new HttpError(503, 'Service Unavailable', 'No threat list yet');
        if (req.headers['if-none-match'] === list.etag) {
          res.writeHead(304, { etag: list.etag });
          res.end();
          return;
        }
        res.writeHead(200, {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=3600',
          etag: list.etag,
        });
        res.end(list.body);
        return;
      }
      if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname.startsWith('/repo/')) {
        return await repoFile(req, res, url.pathname.slice('/repo/'.length));
      }
      if (req.method !== 'POST') throw new HttpError(405, 'Method Not Allowed');
      if (url.pathname === '/service/update2/json') return await updateCheck(req, res, url);
      if (url.pathname === '/protection/report') return await threatReport(req, res);
      if (url.pathname === '/cr/report') {
        return await intake(req, res, (b, t) => options.sink.crashReport(b, t));
      }
      if (url.pathname === '/log/' || url.pathname === '/log') {
        return await intake(req, res, (b, t) => options.sink.eventLog(b, t));
      }
      throw new HttpError(404, 'Not Found');
    } catch (error) {
      if (error instanceof HttpError) {
        problem(res, error);
        return;
      }
      log({ msg: 'request failed', path: url.pathname, err: String(error) });
      problem(res, new HttpError(500, 'Internal Server Error'));
    }
  };
}

export function createUpdateServer(options: ServerOptions): Server {
  const handler = createHandler(options);
  return createServer((req, res) => void handler(req, res));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
