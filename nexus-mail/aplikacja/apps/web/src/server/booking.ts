import {
  type BookingPage,
  bookingEvent,
  bookingSlots,
  busyFromServer,
  parseBookingPage,
  type Period,
  validGuest,
  zonedToInstant,
  addDaysLocal,
} from '@nexus-mail/domain';
import { bearer, CalendarApi, JmapClient, PrincipalsApi } from '@nexus-mail/jmap-client';
import {
  crossSiteRejected,
  type MailTokenExchange,
  NoMailboxError,
  type OidcClient,
  SessionExpiredError,
  type SessionStore,
} from '@nexus-mail/bff';
import type { BookingStore } from './booking-store';

export interface BookingContext {
  store: BookingStore;
  sessions: SessionStore;
  oidc: OidcClient;
  mailTokens: MailTokenExchange;
  jmapUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  /** Address of the visitor, for the limit of requests. */
  visitor: string;
  fetch?: typeof fetch;
  now?: () => Date;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BOOKINGS_PER_HOUR = 5;
const LOOKUPS_PER_MINUTE = 60;

function problem(status: number, title: string): Response {
  return Response.json(
    { type: 'about:blank', title, status },
    { status, headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' } },
  );
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

/** What a visitor may know of a page: never the owner's session, address or calendar. */
function publicView(page: BookingPage, owner: string) {
  return {
    slug: page.slug,
    title: page.title,
    description: page.description,
    owner,
    durationMinutes: page.durationMinutes,
    timeZone: page.timeZone,
    location: page.location,
    maxDaysAhead: page.maxDaysAhead,
    days: page.days,
  };
}

/**
 * `GET`, `PUT` and `DELETE /api/booking`: the signed-in person's own page. Saving ties the page to
 * the current session, so the page answers for as long as that session lives.
 */
export async function ownerBooking(request: Request, context: BookingContext): Promise<Response> {
  if (!context.sessionId) return problem(401, 'Sign-in required');
  const session = await context.sessions.get(context.sessionId);
  if (!session) return problem(401, 'Sign-in required');
  if (request.method !== 'GET' && crossSiteRejected(request, context.publicOrigin))
    return problem(403, 'Cross-site request refused');
  const { subject } = session;
  if (request.method === 'GET') {
    const stored = await context.store.forOwner(subject);
    if (!stored) return json({ page: null });
    const alive = (await context.sessions.get(stored.sessionId)) !== null;
    return json({ page: stored.page, active: alive });
  }
  if (request.method === 'DELETE') {
    await context.store.remove(subject);
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'PUT') return problem(405, 'Method not allowed');
  const page = parseBookingPage(await request.json().catch(() => null));
  if (!page) return problem(400, 'Invalid booking page');
  let address: string;
  try {
    ({ mailbox: address } = await context.sessions.mailToken(
      context.sessionId,
      context.oidc,
      context.mailTokens,
    ));
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'Sign-in required');
    if (error instanceof NoMailboxError) return problem(409, 'The account has no mailbox yet');
    throw error;
  }
  const result = await context.store.publish({
    subject,
    sessionId: context.sessionId,
    address,
    name: session.name,
    page,
  });
  if (result === 'taken') return problem(409, 'This address is taken');
  return json({ page, active: true });
}

async function ownerApis(context: BookingContext, record: { sessionId: string }) {
  const grant = await context.sessions.mailToken(record.sessionId, context.oidc, context.mailTokens);
  const client = new JmapClient({
    sessionUrl: `${context.jmapUrl.replace(/\/+$/, '')}/.well-known/jmap`,
    authorization: bearer(() => Promise.resolve(grant.token)),
    sameOrigin: true,
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  return {
    client,
    calendar: await CalendarApi.open(client),
    principals: await PrincipalsApi.open(client).catch(() => null),
  };
}

async function busyOf(
  apis: Awaited<ReturnType<typeof ownerApis>>,
  address: string,
  page: BookingPage,
  date: string,
): Promise<Period[]> {
  const from = new Date(zonedToInstant(`${date}T00:00:00`, page.timeZone).getTime() - 86_400_000);
  const to = new Date(
    zonedToInstant(addDaysLocal(`${date}T00:00:00`, 1), page.timeZone).getTime() + 86_400_000,
  );
  const person = await apis.principals?.byEmail(address);
  if (!person || !apis.principals) throw new Error('availability unavailable');
  return busyFromServer(await apis.principals.availability(person.id, from.toISOString(), to.toISOString()));
}

async function freeSlotsFor(context: BookingContext, slug: string, date: string) {
  const stored = await context.store.bySlug(slug);
  if (!stored || !stored.page.enabled) return { status: 404 as const };
  if ((await context.sessions.get(stored.sessionId)) === null) return { status: 503 as const };
  const apis = await ownerApis(context, stored);
  const busy = await busyOf(apis, stored.address, stored.page, date);
  const now = (context.now ?? (() => new Date()))();
  return { status: 200 as const, stored, apis, slots: bookingSlots(stored.page, busy, now, date) };
}

/** `GET /api/booking/{slug}?date=…`: the page and the times a visitor can pick on a day. */
export async function publicSlots(
  slug: string,
  date: string | null,
  context: BookingContext,
): Promise<Response> {
  if (!(await context.store.allow(slug, context.visitor, LOOKUPS_PER_MINUTE, 60)))
    return problem(429, 'Too many requests');
  const stored = await context.store.bySlug(slug);
  if (!stored || !stored.page.enabled) return problem(404, 'Not Found');
  if (!date) return json({ page: publicView(stored.page, stored.name), slots: [] });
  if (!DATE.test(date)) return problem(400, 'Invalid date');
  try {
    const found = await freeSlotsFor(context, slug, date);
    if (found.status !== 200)
      return problem(found.status, found.status === 404 ? 'Not Found' : 'The page is not available now');
    return json({
      page: publicView(found.stored.page, found.stored.name),
      slots: found.slots.map((slot) => new Date(slot).toISOString()),
    });
  } catch (error) {
    if (error instanceof SessionExpiredError || error instanceof NoMailboxError)
      return problem(503, 'The page is not available now');
    return problem(502, 'The calendar could not be read');
  }
}

interface BookingRequest {
  slot?: unknown;
  name?: unknown;
  email?: unknown;
  note?: unknown;
  website?: unknown;
}

/** `POST /api/booking/{slug}`: books a time; the owner's calendar invites the guest. */
export async function publicBook(request: Request, slug: string, context: BookingContext): Promise<Response> {
  if (crossSiteRejected(request, context.publicOrigin)) return problem(403, 'Cross-site request refused');
  if (!(await context.store.allow(slug, context.visitor, BOOKINGS_PER_HOUR, 3_600)))
    return problem(429, 'Too many requests');
  const body = (await request.json().catch(() => ({}))) as BookingRequest;
  // A field no person sees: a program that fills it in is not one.
  if (typeof body.website === 'string' && body.website !== '') return json({ ok: true });
  const guest = {
    name: typeof body.name === 'string' ? body.name : '',
    email: typeof body.email === 'string' ? body.email.trim() : '',
    note: typeof body.note === 'string' ? body.note : '',
  };
  const slot = typeof body.slot === 'string' ? Date.parse(body.slot) : Number.NaN;
  if (!validGuest(guest) || Number.isNaN(slot)) return problem(400, 'Invalid booking');
  try {
    const stored = await context.store.bySlug(slug);
    if (!stored) return problem(404, 'Not Found');
    const date = new Date(slot).toISOString().slice(0, 10);
    const found = await freeSlotsFor(context, slug, date);
    if (found.status !== 200)
      return problem(found.status, found.status === 404 ? 'Not Found' : 'The page is not available now');
    // The day of a slot in the page's zone can differ from its UTC day, so both neighbours are checked.
    const neighbours = [
      addDaysLocal(`${date}T00:00:00`, -1).slice(0, 10),
      addDaysLocal(`${date}T00:00:00`, 1).slice(0, 10),
    ];
    let free = found.slots.includes(slot);
    for (const other of neighbours) {
      if (free) break;
      const more = await freeSlotsFor(context, slug, other);
      free = more.status === 200 && more.slots.includes(slot);
    }
    if (!free) return problem(409, 'This time is no longer free');
    const calendars = await found.apis.calendar.calendars();
    const calendar =
      calendars.find((entry) => entry.id === found.stored.page.calendarId) ??
      calendars.find((entry) => entry.isDefault) ??
      calendars[0];
    if (!calendar) return problem(502, 'The calendar could not be read');
    await found.apis.calendar.save(
      bookingEvent(
        found.stored.page,
        slot,
        guest,
        { address: found.stored.address, name: found.stored.name },
        calendar.id,
      ),
      undefined,
      true,
    );
    return json({ ok: true, start: new Date(slot).toISOString() }, 201);
  } catch (error) {
    if (error instanceof SessionExpiredError || error instanceof NoMailboxError)
      return problem(503, 'The page is not available now');
    return problem(502, 'The booking could not be saved');
  }
}
