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
  accountsUrl: string;
  /** Client-credentials token of Account Center for the `accounts:admin` API. */
  serviceToken: () => Promise<string>;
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
    return await context.sessions.accessToken(sessionId, 'urn:nexus:control-plane', context.oidc);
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
 * Creates a mailbox for the signed-in person and, when it is their first, makes it the address
 * they sign in to mail with (ADR-0022).
 */
export async function createMailbox(
  context: MailboxContext,
  sessionId: string | undefined,
  input: { localPart: string; domain: string; displayName?: string | undefined },
): Promise<MailboxView> {
  const session = await context.sessions.get(sessionId);
  if (!session) throw new CenterError(401, 'sign-in-required', 'Sign-in required');
  const token = await userToken(context, sessionId);
  const existing = await call<MailboxView[]>(
    context,
    `${base(context.controlPlaneUrl)}/v1/me/mailboxes`,
    token,
  );
  const created = await call<MailboxView>(
    context,
    `${base(context.controlPlaneUrl)}/v1/me/mailboxes`,
    token,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  if (existing.length === 0) {
    await call(
      context,
      `${base(context.accountsUrl)}/v1/admin/users/${encodeURIComponent(session.subject)}/mail-address`,
      await context.serviceToken(),
      { method: 'PUT', body: JSON.stringify({ address: created.address }) },
    );
  }
  return created;
}
