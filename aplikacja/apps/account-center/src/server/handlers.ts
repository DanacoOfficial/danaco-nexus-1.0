import { authRoutes, crossSiteRejected, readCookie, SESSION_COOKIE } from '@nexus-mail/bff';
import { z } from 'zod';
import {
  CenterError,
  checkAvailability,
  createMailbox,
  domains,
  groups,
  listMailboxes,
  setAliases,
} from './mailboxes';
import { consume, CREATE_LIMITS } from './rate-limit';
import { runtime } from './runtime';
import { security, type SecurityAction } from './security';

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
  const { mailboxes: context, domains: offered, webmailUrl } = runtime();
  return guarded(async () => {
    const sessionId = session(request);
    const owned = (await domains(context, sessionId, { kind: 'list' })) as {
      name: string;
      verified: boolean;
    }[];
    return {
      mailboxes: await listMailboxes(context, sessionId),
      // The platform's domains first, then the person's own verified domains.
      domains: [...offered, ...owned.filter((domain) => domain.verified).map((domain) => domain.name)],
      webmailUrl,
    };
  });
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

const GroupSchema = z.object({
  localPart: z.string().trim().min(1).max(64),
  domain: z.string().trim().min(3).max(253),
  recipients: z.array(z.string().trim().min(3).max(320)).max(5000),
});
const MembersSchema = z.object({ recipients: z.array(z.string().trim().min(3).max(320)).max(5000) });

/**
 * `/api/groups` (GET list, POST create) and `/api/groups/{id}` (PUT members, DELETE) — groups
 * of the signed-in person.
 */
export async function groupRoute(request: Request, id?: string): Promise<Response> {
  const { mailboxes: context, publicOrigin } = runtime();
  if (crossSiteRejected(request, publicOrigin))
    return problem(403, 'cross-site', 'Cross-site request refused');
  const sessionId = session(request);
  if (request.method === 'GET') return guarded(() => groups(context, sessionId, { kind: 'list' }));
  if (request.method === 'DELETE' && id)
    return guarded(async () => {
      await groups(context, sessionId, { kind: 'remove', id });
      return { deleted: id };
    });
  const body: unknown = await request.json().catch(() => null);
  if (request.method === 'PUT' && id) {
    const parsed = MembersSchema.safeParse(body);
    if (!parsed.success) return problem(400, 'invalid-request', 'Enter the members');
    return guarded(() =>
      groups(context, sessionId, { kind: 'members', id, recipients: parsed.data.recipients }),
    );
  }
  const parsed = GroupSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid-request', 'Enter a name, a domain and the members');
  return guarded(() => groups(context, sessionId, { kind: 'create', ...parsed.data }));
}

const DomainSchema = z.object({ name: z.string().trim().min(3).max(253) });

/**
 * `/api/domains` (GET list, POST add), `/api/domains/{name}` (GET DNS wizard, DELETE) and
 * `/api/domains/{name}/verify` (POST) — custom domains of the signed-in person.
 */
export async function domainRoute(request: Request, name?: string, verify = false): Promise<Response> {
  const { mailboxes: context, publicOrigin } = runtime();
  if (crossSiteRejected(request, publicOrigin))
    return problem(403, 'cross-site', 'Cross-site request refused');
  const sessionId = session(request);
  if (name && verify) return guarded(() => domains(context, sessionId, { kind: 'verify', name }));
  if (name && request.method === 'DELETE')
    return guarded(async () => {
      await domains(context, sessionId, { kind: 'remove', name });
      return { deleted: name };
    });
  if (name) return guarded(() => domains(context, sessionId, { kind: 'dns', name }));
  if (request.method === 'GET') return guarded(() => domains(context, sessionId, { kind: 'list' }));
  const parsed = DomainSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem(400, 'invalid-request', 'Enter a domain name');
  return guarded(() => domains(context, sessionId, { kind: 'create', name: parsed.data.name }));
}

const CodeSchema = z.object({ code: z.string().trim().min(6).max(64) });

/**
 * `/api/security` — second factor and devices of the signed-in person: `GET` the state, `POST` with
 * `step` = `begin-totp` | `confirm-totp` | `disable-totp` | `backup-codes`; `/api/security/devices`
 * (`GET`) and `/api/security/devices/{id}` (`DELETE`).
 */
export async function securityRoute(request: Request, device?: string): Promise<Response> {
  const { mailboxes: context, publicOrigin } = runtime();
  if (crossSiteRejected(request, publicOrigin))
    return problem(403, 'cross-site', 'Cross-site request refused');
  const sessionId = session(request);
  const run = (action: SecurityAction) => guarded(() => security(context, sessionId, action));
  const step = new URL(request.url).searchParams.get('step');
  if (device !== undefined)
    return request.method === 'DELETE' && device
      ? run({ kind: 'revoke-device', id: device })
      : run({ kind: 'devices' });
  if (request.method === 'GET') return run({ kind: 'state' });
  if (step === 'begin-totp') return run({ kind: 'begin-totp' });
  if (step === 'backup-codes') return run({ kind: 'backup-codes' });
  if (step === 'confirm-totp' || step === 'disable-totp') {
    const parsed = CodeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return problem(400, 'invalid-request', 'Enter the code');
    return run({ kind: step, code: parsed.data.code });
  }
  return problem(400, 'invalid-request', 'Unknown step');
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
