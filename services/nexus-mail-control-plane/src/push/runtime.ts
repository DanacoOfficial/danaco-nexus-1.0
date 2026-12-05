// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/runtime.ts
// Responsibility:   Implements runtime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { type ClientHttp2Session, connect } from 'node:http2';
import type { AppConfig } from '../config.js';
import type { HttpPost, PushPlatform, PushRuntime } from './adapter.js';
import { ApnsAdapter } from './apns.adapter.js';
import { FcmAdapter, parseServiceAccount } from './fcm.adapter.js';

const TIMEOUT_MS = 5000;

const sessions = new Map<string, ClientHttp2Session>();

/** One HTTP/2 session per origin, kept open between calls (Apple asks providers not to reconnect per notification). */
function sessionOf(origin: string): ClientHttp2Session {
  const open = sessions.get(origin);
  if (open && !open.closed && !open.destroyed) return open;
  const session = connect(origin);
  const forget = (): void => {
    if (sessions.get(origin) === session) sessions.delete(origin);
  };
  session.on('close', forget);
  session.on('error', forget);
  // Idle sessions do not keep the process alive and are closed by the server on its own schedule.
  session.unref();
  sessions.set(origin, session);
  return session;
}

/** POST over HTTP/2 (APNs requires it) on the shared session of the origin. */
export const http2Post: HttpPost = (url, headers, body) =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const session = sessionOf(target.origin);
    const request = session.request({
      ':method': 'POST',
      ':path': `${target.pathname}${target.search}`,
      ...headers,
    });
    const fail = (error: Error): void => {
      request.close();
      reject(error);
    };
    request.setTimeout(TIMEOUT_MS, () => {
      fail(new Error('timeout'));
    });
    let status = 0;
    const chunks: Buffer[] = [];
    request.on('response', (responseHeaders) => {
      status = Number(responseHeaders[':status']);
    });
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      resolve({ status, body: Buffer.concat(chunks).toString('utf8') });
    });
    request.on('error', fail);
    request.end(body);
  });

/** POST over HTTP/1.1 or HTTP/2 chosen by `fetch`, for FCM and Google's token endpoint. */
export const fetchPost: HttpPost = async (url, headers, body) => {
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: response.status, body: await response.text() };
};

type PushConfig = Pick<
  AppConfig,
  | 'PUSH_FCM_SERVICE_ACCOUNT_PATH'
  | 'PUSH_APNS_KEY_PATH'
  | 'PUSH_APNS_KEY_ID'
  | 'PUSH_APNS_TEAM_ID'
  | 'PUSH_APNS_TOPIC'
  | 'PUSH_APNS_ENVIRONMENT'
>;

export interface PushRuntimeParts {
  read?: (path: string) => string;
  fetchPost?: HttpPost;
  http2Post?: HttpPost;
  now?: () => Date;
}

/**
 * The adapters of the platforms whose credentials are present and readable. A platform without them is
 * listed in `disabled` with the reason, and the service logs it; the process still starts.
 */
export function pushRuntime(config: PushConfig, parts: PushRuntimeParts = {}): PushRuntime {
  const read = parts.read ?? ((path: string) => readFileSync(path, 'utf8'));
  const now = parts.now ?? (() => new Date());
  const runtime: PushRuntime = { adapters: {}, disabled: [] };
  const off = (platform: PushPlatform, reason: string): void => {
    runtime.disabled.push({ platform, reason });
  };

  if (!config.PUSH_FCM_SERVICE_ACCOUNT_PATH) {
    off('android', 'no PUSH_FCM_SERVICE_ACCOUNT_PATH');
  } else {
    try {
      runtime.adapters.android = new FcmAdapter(
        parseServiceAccount(read(config.PUSH_FCM_SERVICE_ACCOUNT_PATH)),
        parts.fetchPost ?? fetchPost,
        now,
      );
    } catch {
      off('android', 'the service account file is unreadable or malformed');
    }
  }

  if (!config.PUSH_APNS_KEY_PATH || !config.PUSH_APNS_KEY_ID || !config.PUSH_APNS_TEAM_ID) {
    off('ios', 'no PUSH_APNS_KEY_PATH, PUSH_APNS_KEY_ID or PUSH_APNS_TEAM_ID');
  } else {
    try {
      const pem = read(config.PUSH_APNS_KEY_PATH);
      if (pem.trim() === '') throw new Error('empty key file');
      runtime.adapters.ios = new ApnsAdapter(
        {
          pem,
          keyId: config.PUSH_APNS_KEY_ID,
          teamId: config.PUSH_APNS_TEAM_ID,
          topic: config.PUSH_APNS_TOPIC,
          environment: config.PUSH_APNS_ENVIRONMENT,
        },
        parts.http2Post ?? http2Post,
        now,
      );
    } catch {
      off('ios', 'the key file is unreadable');
    }
  }
  return runtime;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
