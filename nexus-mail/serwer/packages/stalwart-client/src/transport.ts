/**
 * JMAP transport to the Stalwart 0.16 management API. Management objects are `x:*` types behind the
 * `urn:stalwart:jmap` capability; calls carry no `accountId`. The API path is read from the JMAP session,
 * but only its path component is used, because the session advertises the public host name while the
 * control plane talks to the loopback listener.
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

export class StalwartTransport {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private path: string | null = null;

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
      const session = (await response.json().catch(() => ({}))) as { apiUrl?: unknown };
      if (typeof session.apiUrl === 'string' && session.apiUrl.length > 0) path = apiPath(session.apiUrl);
    }
    this.path = path;
    return path;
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
