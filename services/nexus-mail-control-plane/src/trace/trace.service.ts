// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/trace.service.ts
// Responsibility:   Implements trace.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../config.js';
import {
  ControlPlaneStore,
  type SecurityEvent,
  type TraceEvent,
  type TraceQuery,
} from '../database/store.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock } from '../tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Event families kept for message trace (ADR-0019); authentication events go to the security log (ADR-0093). */
const TRACED_PREFIXES = [
  'delivery.',
  'queue.',
  'smtp.',
  'message-ingest.',
  'incoming-report.',
  'spam.',
  'antivirus.',
  'milter.',
];

const WebhookPayloadSchema = z.object({
  events: z
    .array(
      z.object({
        id: z.union([z.string(), z.number()]).optional(),
        createdAt: z.string().optional(),
        type: z.string().min(1).max(100),
        data: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    // A burst of mail (10 000 messages, several events each) gives batches above 10 000 events; the body limit of
    // the webhook route (64 MB) bounds the batch, the count only stops absurd input.
    .max(250_000),
});

/** Stalwart signs the raw body: `X-Signature: base64(HMAC-SHA256(secret, body))`. */
export function verifyWebhookSignature(body: Buffer, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(body).digest();
  const presented = Buffer.from(signature.trim(), 'base64');
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}

function firstString(data: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' && value.length > 0) return value.slice(0, 500);
    if (typeof value === 'number') return String(value);
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0].slice(0, 500);
  }
  return null;
}

/** Envelope addresses are stored lower-cased so a trace query matches regardless of the sender's casing. */
function address(value: string | null): string | null {
  return value === null ? null : value.toLowerCase();
}

/** Only routing metadata is kept: identifiers, envelope, remote host and outcome — never content or headers. */
export function toTraceEvent(
  event: z.infer<typeof WebhookPayloadSchema>['events'][number],
  now: Date,
): TraceEvent {
  const data = event.data;
  const at = event.createdAt ? new Date(event.createdAt) : now;
  return {
    at: Number.isNaN(at.getTime()) ? now : at,
    event: event.type,
    queueId: firstString(data, ['queueId', 'queue_id', 'id']),
    messageId: firstString(data, ['messageId', 'message_id']),
    sender: address(firstString(data, ['from', 'returnPath', 'return_path', 'sender'])),
    recipient: address(firstString(data, ['to', 'rcpt', 'recipient', 'recipients'])),
    remoteHost: firstString(data, ['hostname', 'remoteHost', 'mx', 'remoteIp', 'remote_ip']),
    status: firstString(data, ['code', 'status', 'result', 'reason']),
    details: Object.fromEntries(
      Object.entries(data).filter(
        ([key, value]) =>
          ['size', 'total', 'elapsed', 'attempt', 'nextRetry', 'spamScore'].includes(key) &&
          (typeof value === 'number' || typeof value === 'string'),
      ),
    ),
  };
}

/** Event families of the security log (ADR-0093): sign-in failures and the mail server's bans. */
const SECURITY_PREFIXES = ['auth.failed', 'auth.too-many', 'auth.error', 'security.'];

/** The name tried, the address and the protocol only — never a password or any other content of the event. */
export function toSecurityEvent(
  event: z.infer<typeof WebhookPayloadSchema>['events'][number],
  now: Date,
): SecurityEvent {
  const data = event.data;
  const at = event.createdAt ? new Date(event.createdAt) : now;
  return {
    at: Number.isNaN(at.getTime()) ? now : at,
    event: event.type,
    remoteIp: firstString(data, ['remoteIp', 'remote_ip', 'ip', 'listenerAddress']),
    account: address(firstString(data, ['accountName', 'account', 'username'])),
    protocol: firstString(data, ['protocol', 'listenerId', 'listener']),
    details: Object.fromEntries(
      Object.entries(data).filter(
        ([key, value]) =>
          ['total', 'attempt', 'elapsed', 'code'].includes(key) &&
          (typeof value === 'number' || typeof value === 'string'),
      ),
    ),
  };
}

@Injectable()
export class TraceService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ControlPlaneStore,
  ) {}

  async ingest(rawBody: Buffer, signature: string | undefined): Promise<{ accepted: number }> {
    if (!verifyWebhookSignature(rawBody, signature, this.config.WEBHOOK_SECRET)) {
      throw new DomainProblem(401, 'invalid-signature', 'Webhook signature invalid');
    }
    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new DomainProblem(400, 'invalid-payload', 'Webhook body is not JSON');
    }
    const payload = WebhookPayloadSchema.parse(json);
    const now = this.clock();
    const events = payload.events
      .filter((event) => TRACED_PREFIXES.some((prefix) => event.type.startsWith(prefix)))
      .map((event) => toTraceEvent(event, now));
    await this.store.insertTrace(events);
    const security = payload.events
      .filter((event) => SECURITY_PREFIXES.some((prefix) => event.type.startsWith(prefix)))
      .map((event) => toSecurityEvent(event, now));
    await this.store.insertSecurityEvents(security);
    return { accepted: events.length + security.length };
  }

  /** Security log for the portal and operators (ADR-0093); the reading is recorded in the audit log. */
  async securityEvents(
    query: { from: Date; to: Date; limit: number; remoteIp?: string },
    actor: string,
  ): Promise<SecurityEvent[]> {
    if (query.to.getTime() - query.from.getTime() > this.config.TRACE_RETENTION_DAYS * DAY_MS)
      throw new DomainProblem(400, 'range-too-wide', 'The time range exceeds the retention period');
    await this.store.audit({ actor, action: 'security-events.search', target: query.remoteIp ?? 'all' });
    return this.store.securityEvents(query);
  }

  async search(query: TraceQuery, actor: string): Promise<TraceEvent[]> {
    if (query.to.getTime() - query.from.getTime() > this.config.TRACE_RETENTION_DAYS * DAY_MS) {
      throw new DomainProblem(400, 'range-too-wide', 'The time range exceeds the trace retention period');
    }
    await this.store.audit({
      actor,
      action: 'trace.search',
      target: query.messageId ?? String(query.address),
    });
    return this.store.trace(query);
  }

  async purge(): Promise<number> {
    return this.store.purgeTrace(
      new Date(this.clock().getTime() - this.config.TRACE_RETENTION_DAYS * DAY_MS),
    );
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
