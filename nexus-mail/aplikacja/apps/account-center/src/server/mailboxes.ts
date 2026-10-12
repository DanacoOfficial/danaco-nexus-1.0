import { type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

export interface MailboxView {
  id: string;
  address: string;
  domain: string;
  usedBytes: number;
  quotaBytes: number;
  aliases: string[];
}

export interface Availability {
  address: string;
  available: boolean;
  reason: string | null;
}

export interface MailboxContext {
  sessions: SessionStore;
  oidc: OidcClient;
  controlPlaneUrl: string;
  fetch: typeof fetch;
}

export class CenterError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'CenterError';
  }
}

async function userToken(context: MailboxContext, sessionId: string | undefined): Promise<string> {
  if (!sessionId) throw new CenterError(401, 'sign-in-required', 'Sign-in required');
  try {
    return await context.sessions.accessToken(sessionId, context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError)
      throw new CenterError(401, 'sign-in-required', 'Sign-in required');
    throw error;
  }
}

/** Standard members of RFC 9457 problem details; anything else is passed on as extensions. */
const PROBLEM_MEMBERS = new Set(['type', 'title', 'detail', 'status', 'instance']);

async function call<T>(
  context: MailboxContext,
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await context.fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  });
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const { type, title, detail } = body;
    const details = Object.fromEntries(Object.entries(body).filter(([name]) => !PROBLEM_MEMBERS.has(name)));
    const code = typeof type === 'string' ? type.slice(type.lastIndexOf('/') + 1) : 'error';
    const message =
      typeof detail === 'string' ? detail : typeof title === 'string' ? title : 'Request failed';
    throw new CenterError(response.status, code, message, details);
  }
  return body as T;
}

const base = (url: string) => url.replace(/\/+$/, '');

export async function listMailboxes(
  context: MailboxContext,
  sessionId: string | undefined,
): Promise<MailboxView[]> {
  const token = await userToken(context, sessionId);
  return call(context, `${base(context.controlPlaneUrl)}/v1/me/mailboxes`, token);
}

export async function checkAvailability(
  context: MailboxContext,
  sessionId: string | undefined,
  localPart: string,
  domain: string,
): Promise<Availability> {
  const token = await userToken(context, sessionId);
  const query = new URLSearchParams({ localPart, domain });
  return call(
    context,
    `${base(context.controlPlaneUrl)}/v1/me/mailboxes/availability?${query.toString()}`,
    token,
  );
}

/**
 * Site key of the captcha widget when the platform asks for a captcha at mailbox creation (ADR-0094), otherwise
 * null. A platform that does not know the endpoint (404) or refuses it is treated as having no captcha.
 */
export async function captchaSiteKey(context: MailboxContext, sessionId: string | undefined): Promise<string | null> {
  const token = await userToken(context, sessionId);
  try {
    const settings = await call<{ required?: unknown; provider?: unknown; siteKey?: unknown }>(
      context,
      `${base(context.controlPlaneUrl)}/v1/me/captcha`,
      token,
    );
    return settings.required === true && settings.provider === 'turnstile' && typeof settings.siteKey === 'string'
      ? settings.siteKey || null
      : null;
  } catch (error) {
    // The settings are a convenience of the overview: a platform that does not know them (404) or fails on them
    // must not hide the person's mailboxes. Without a widget the creation is refused with `captcha-required`.
    if (error instanceof CenterError && error.status !== 401) return null;
    throw error;
  }
}

export interface GroupView {
  id: string;
  address: string;
  recipients: string[];
  description: string | null;
}

/**
 * Groups (distribution lists) of the signed-in person: `list` reads them, `create` adds one,
 * `members` replaces the recipients and `remove` deletes the group.
 */
export async function groups(
  context: MailboxContext,
  sessionId: string | undefined,
  action:
    | { kind: 'list' }
    | { kind: 'create'; localPart: string; domain: string; recipients: string[] }
    | { kind: 'members'; id: string; recipients: string[] }
    | { kind: 'remove'; id: string },
): Promise<GroupView[] | GroupView | undefined> {
  const token = await userToken(context, sessionId);
  const root = `${base(context.controlPlaneUrl)}/v1/me/lists`;
  switch (action.kind) {
    case 'list':
      return call<GroupView[]>(context, root, token);
    case 'create':
      return call<GroupView>(context, root, token, {
        method: 'POST',
        body: JSON.stringify({
          localPart: action.localPart,
          domain: action.domain,
          recipients: action.recipients,
        }),
      });
    case 'members':
      return call<GroupView>(context, `${root}/${encodeURIComponent(action.id)}/recipients`, token, {
        method: 'PUT',
        body: JSON.stringify({ recipients: action.recipients }),
      });
    case 'remove':
      return call<undefined>(context, `${root}/${encodeURIComponent(action.id)}`, token, {
        method: 'DELETE',
      });
  }
}

/**
 * Custom domains of the signed-in person: list, add, DNS wizard, verification and removal.
 */
export async function domains(
  context: MailboxContext,
  sessionId: string | undefined,
  action:
    | { kind: 'list' }
    | { kind: 'create'; name: string }
    | { kind: 'dns'; name: string }
    | { kind: 'verify'; name: string }
    | { kind: 'remove'; name: string },
): Promise<unknown> {
  const token = await userToken(context, sessionId);
  const root = `${base(context.controlPlaneUrl)}/v1/me/domains`;
  const one = action.kind === 'list' ? root : `${root}/${encodeURIComponent(action.name)}`;
  switch (action.kind) {
    case 'list':
      return call(context, root, token);
    case 'create':
      return call(context, root, token, { method: 'POST', body: JSON.stringify({ name: action.name }) });
    case 'dns':
      return call(context, `${one}/dns`, token);
    case 'verify':
      return call(context, `${one}/verify`, token, { method: 'POST' });
    case 'remove':
      return call(context, one, token, { method: 'DELETE' });
  }
}

/** Replaces the aliases of one of the person's mailboxes. */
export async function setAliases(
  context: MailboxContext,
  sessionId: string | undefined,
  mailboxId: string,
  aliases: readonly string[],
): Promise<MailboxView> {
  const token = await userToken(context, sessionId);
  return call(
    context,
    `${base(context.controlPlaneUrl)}/v1/me/mailboxes/${encodeURIComponent(mailboxId)}/aliases`,
    token,
    { method: 'PUT', body: JSON.stringify({ aliases }) },
  );
}

/**
 * Creates a mailbox for the signed-in person; the control plane makes the first one the address
 * they sign in to mail with (ADR-0022).
 */
export async function createMailbox(
  context: MailboxContext,
  sessionId: string | undefined,
  input: {
    localPart: string;
    domain: string;
    displayName?: string | undefined;
    captchaToken?: string | undefined;
  },
): Promise<MailboxView> {
  const token = await userToken(context, sessionId);
  return call(context, `${base(context.controlPlaneUrl)}/v1/me/mailboxes`, token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
