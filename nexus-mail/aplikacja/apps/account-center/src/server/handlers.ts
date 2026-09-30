import { authRoutes, crossSiteRejected, readCookie, SESSION_COOKIE } from '@nexus-mail/bff';
import { z } from 'zod';
import { CenterError, checkAvailability, createMailbox, listMailboxes, setAliases } from './mailboxes';
import { consume, CREATE_LIMITS } from './rate-limit';
import { runtime } from './runtime';

const routes = authRoutes(runtime);

export const login = routes.login;
export const callback = routes.callback;
export const signOut = routes.signOut;
export const me = routes.me;

const CreateSchema = z.object({
  localPart: z.string().trim().min(1).max(64),
  domain: z.string().trim().min(3).max(253),
  displayName: z.string().trim().min(1).max(200).optional(),
});

function problem(
  status: number,
  code: string,
  title: string,
  details: Record<string, unknown> = {},
): Response {
  return Response.json(
    { type: `https://docs.danaco-nexus.pl/problems/${code}`, title, status, ...details },
    { status, headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' } },
  );
}

async function guarded(action: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await action(), { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof CenterError) return problem(error.status, error.code, error.message, error.details);
    throw error;
  }
}

/**
 * Client address as seen by the reverse proxy (Caddy sets `x-forwarded-for`; the last entry is the
 * one it appended, which a client cannot forge).
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',').pop()?.trim() || 'unknown';
}

const session = (request: Request) => readCookie(request.headers.get('cookie'), SESSION_COOKIE);

/** `GET /api/mailboxes` — the signed-in person's mailboxes and the domains offered to them. */
export function mailboxes(request: Request): Promise<Response> {
  const { mailboxes: context, domains, webmailUrl } = runtime();
  return guarded(async () => ({
    mailboxes: await listMailboxes(context, session(request)),
    domains,
    webmailUrl,
  }));
}

/** `GET /api/availability?localPart=…&domain=…` — live check while the person types. */
export function availability(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  return guarded(() =>
    checkAvailability(
      runtime().mailboxes,
      session(request),
      query.get('localPart') ?? '',
      query.get('domain') ?? '',
    ),
  );
}

const AliasesSchema = z.object({ aliases: z.array(z.string().trim().min(1).max(320)).max(50) });

/** `PUT /api/mailboxes/{id}/aliases` — replaces the aliases of one of the person's mailboxes. */
export async function aliases(request: Request, mailboxId: string): Promise<Response> {
  const { mailboxes: context, publicOrigin } = runtime();
  if (crossSiteRejected(request, publicOrigin))
    return problem(403, 'cross-site', 'Cross-site request refused');
  const parsed = AliasesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem(400, 'invalid-request', 'Enter the aliases');
  return guarded(() => setAliases(context, session(request), mailboxId, parsed.data.aliases));
}

/** `POST /api/mailboxes` — creates a mailbox for the signed-in person. */
export async function create(request: Request): Promise<Response> {
  const { mailboxes: context, publicOrigin, counters } = runtime();
  if (crossSiteRejected(request, publicOrigin))
    return problem(403, 'cross-site', 'Cross-site request refused');
  const parsed = CreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem(400, 'invalid-request', 'Enter a name and a domain');
  // Limits count attempts, successful or not, so guessing addresses cannot be used to probe.
  const ip = clientAddress(request);
  const sessionId = session(request) ?? 'anonymous';
  const allowed =
    (await consume(counters, CREATE_LIMITS.ip, ip)) &&
    (await consume(counters, CREATE_LIMITS.session, sessionId));
  if (!allowed) return problem(429, 'rate-limited', 'Too many new mailboxes. Try again tomorrow.');
  return guarded(() => createMailbox(context, session(request), parsed.data));
}
