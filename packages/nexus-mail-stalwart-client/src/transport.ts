// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-client/src/transport.ts
// Responsibility:   Implements transport.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * JMAP transport to the Stalwart 0.16 management API: `x:*` objects behind the `urn:stalwart:jmap`
 * capability. From the session only the path of the API and download URLs is used, because the session
 * advertises the public host name while the control plane talks to the loopback listener.
 */

export type StalwartAuth =
  { type: 'basic'; username: string; password: string } | { type: 'bearer'; token: string };

export interface StalwartTransportOptions {
  baseUrl: string;
  auth: StalwartAuth;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export type MethodCall = [name: string, args: Record<string, unknown>];
export type MethodResponse = [name: string, args: Record<string, unknown>];

export const MANAGEMENT_CAPABILITIES = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'] as const;
/** Capabilities of calls on the messages of a mail account (`Email/*`, RFC 8621). */
export const MAIL_CAPABILITIES = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'] as const;

/**
 * Failure reported by Stalwart or by the transport. `type` is the JMAP error type (`notFound`,
 * `primaryKeyViolation`, `forbidden`...) or `http`/`network`/`protocol`; `connectionLost` means the
 * request may or may not have been applied.
 */
export class StalwartError extends Error {
  constructor(
    message: string,
    readonly type: string,
    readonly status = 502,
    readonly connectionLost = false,
    readonly properties: readonly string[] = [],
  ) {
    super(message);
    this.name = 'StalwartError';
  }

  get isAlreadyExists(): boolean {
    return this.type === 'primaryKeyViolation' || this.type === 'alreadyExists';
  }

  get isNotFound(): boolean {
    return this.type === 'notFound';
  }
}

export function authorizationHeader(auth: StalwartAuth): string {
  if (auth.type === 'bearer') return `Bearer ${auth.token}`;
  return `Basic ${Buffer.from(`${auth.username}:${auth.password}`, 'utf8').toString('base64')}`;
}

/** Path component of the `apiUrl` from the JMAP session (`https://mail.example/jmap/` → `/jmap`). */
export function apiPath(apiUrl: string): string {
  let path = apiUrl;
  if (apiUrl.includes('://')) path = new URL(apiUrl).pathname;
  path = path.replace(/\/+$/, '');
  return path.startsWith('/') ? path : '/jmap';
}

const DEFAULT_DOWNLOAD_TEMPLATE = '/jmap/download/{accountId}/{blobId}/{name}?accept={type}';

/** Path and query of the session's `downloadUrl` template (RFC 8620 §2), without the advertised host. */
export function downloadPathTemplate(downloadUrl: string): string {
  const path = downloadUrl.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '');
  return path.startsWith('/') ? path : DEFAULT_DOWNLOAD_TEMPLATE;
}

export interface DownloadRequest {
  accountId: string;
  blobId: string;
  name: string;
  type: string;
  /** Larger blobs are refused, so a hostile attachment cannot exhaust memory. */
  maxBytes: number;
}

export class StalwartTransport {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private path: string | null = null;
  private downloadTemplate = DEFAULT_DOWNLOAD_TEMPLATE;

  constructor(private readonly options: StalwartTransportOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = options.fetch ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request(path: string, init: RequestInit, auth: StalwartAuth): Promise<Response> {
    try {
      return await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          ...(init.headers as Record<string, string> | undefined),
          authorization: authorizationHeader(auth),
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new StalwartError(`Mail server unreachable: ${reason}`, 'network', 503, true);
    }
  }

  private static ensureAuthorized(response: Response): void {
    if (response.status === 401 || response.status === 403) {
      throw new StalwartError('Mail server rejected the credentials', 'unauthorized', response.status);
    }
  }

  private async resolvePath(auth: StalwartAuth): Promise<string> {
    if (this.path !== null) return this.path;
    const response = await this.request('/jmap/session', { method: 'GET' }, auth);
    StalwartTransport.ensureAuthorized(response);
    let path = '/jmap';
    if (response.ok) {
      const session = (await response.json().catch(() => ({}))) as {
        apiUrl?: unknown;
        downloadUrl?: unknown;
      };
      if (typeof session.apiUrl === 'string' && session.apiUrl.length > 0) path = apiPath(session.apiUrl);
      if (typeof session.downloadUrl === 'string' && session.downloadUrl.length > 0) {
        this.downloadTemplate = downloadPathTemplate(session.downloadUrl);
      }
    }
    this.path = path;
    return path;
  }

  /** Downloads a blob of an account (RFC 8620 §6.2), refusing anything larger than `maxBytes`. */
  async download(request: DownloadRequest, auth: StalwartAuth = this.options.auth): Promise<Buffer> {
    await this.resolvePath(auth);
    const path = this.downloadTemplate
      .replace('{accountId}', encodeURIComponent(request.accountId))
      .replace('{blobId}', encodeURIComponent(request.blobId))
      .replace('{name}', encodeURIComponent(request.name))
      .replace('{type}', encodeURIComponent(request.type));
    const response = await this.request(path, { method: 'GET' }, auth);
    StalwartTransport.ensureAuthorized(response);
    if (!response.ok || response.body === null) {
      throw new StalwartError(`Mail server answered HTTP ${response.status} for a blob`, 'http', 502);
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      total += chunk.byteLength;
      if (total > request.maxBytes) {
        throw new StalwartError(`Blob exceeds ${request.maxBytes} bytes`, 'tooLarge', 413);
      }
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  /**
   * Sends method calls in one request. Any `error` response aborts the whole batch with a
   * StalwartError, so callers never act on a partially failed batch.
   */
  async call(
    calls: readonly MethodCall[],
    auth: StalwartAuth = this.options.auth,
    using: readonly string[] = MANAGEMENT_CAPABILITIES,
  ): Promise<MethodResponse[]> {
    const path = await this.resolvePath(auth);
    const body = {
      using,
      methodCalls: calls.map(([name, args], index) => [name, args, `c${index}`]),
    };
    const response = await this.request(
      path,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
      auth,
    );
    StalwartTransport.ensureAuthorized(response);
    if (!response.ok) {
      throw new StalwartError(
        `Mail server answered HTTP ${response.status}`,
        'http',
        response.status >= 500 ? 502 : response.status,
      );
    }
    let payload: { methodResponses?: unknown };
    try {
      payload = (await response.json()) as { methodResponses?: unknown };
    } catch {
      throw new StalwartError('Mail server returned a response that is not JSON', 'protocol');
    }
    if (!Array.isArray(payload.methodResponses)) {
      throw new StalwartError('Mail server response has no methodResponses', 'protocol');
    }
    return payload.methodResponses.map((entry: unknown) => {
      const [name, args] = entry as [string, Record<string, unknown>];
      if (name === 'error') {
        const type = typeof args['type'] === 'string' ? args['type'] : 'serverFail';
        const description = typeof args['description'] === 'string' ? args['description'] : type;
        throw new StalwartError(
          `Mail server rejected the call: ${description}`,
          type,
          type === 'forbidden' ? 403 : 502,
        );
      }
      return [name, args];
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
