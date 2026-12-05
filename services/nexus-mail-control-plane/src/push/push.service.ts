// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push.service.ts
// Responsibility:   Implements push.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock } from '../tokens.js';
import {
  type PushNotice,
  type PushOutcome,
  type PushPlatform,
  PUSH_RUNTIME,
  type PushRuntime,
} from './adapter.js';
import { type PushDeviceRow, PushStore } from './push.store.js';
import { type PushMessage, PushMessageSchema, RegisterDeviceSchema } from './schemas.js';

export interface RegisteredDevice {
  id: string;
  /** Address the mail server pushes to; it holds a secret and is shown only to the device that registered. */
  endpoint: string;
}

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

function sameSecret(secret: string, hash: string): boolean {
  const given = Buffer.from(sha256(secret), 'hex');
  const stored = Buffer.from(hash, 'hex');
  return given.length === stored.length && timingSafeEqual(given, stored);
}

type NoticeKind = PushNotice['kind'];

const KIND_RANK: Record<NoticeKind, number> = { change: 0, calendar: 1, mail: 2 };

/** The more specific of two kinds: a waiting notification about mail is not downgraded by a later calendar change. */
function strongerKind(first: NoticeKind, second: NoticeKind | null): NoticeKind {
  return second !== null && KIND_RANK[second] > KIND_RANK[first] ? second : first;
}

/**
 * What the push of the mail server says changed, reduced to the kind of notification and a count. Only
 * `EmailDelivery` (RFC 8621 §1.5) counts as new mail: `Email` also changes when a message is read, flagged or moved.
 */
function noticeOf(message: Extract<PushMessage, { '@type': 'StateChange' }>): {
  kind: NoticeKind;
  mailChanges: number;
} {
  const types = Object.values(message.changed).flatMap((account) => Object.keys(account));
  const mailChanges = types.filter((type) => type === 'EmailDelivery').length;
  if (mailChanges > 0) return { kind: 'mail', mailChanges };
  if (types.includes('CalendarEvent')) return { kind: 'calendar', mailChanges: 0 };
  return { kind: 'change', mailChanges: 0 };
}

/**
 * Push gateway (ADR-0074). The app registers its FCM or APNs token here and gets an address; it gives that
 * address to the mail server as the URL of a JMAP PushSubscription (RFC 8620 §7.2). The mail server proves the
 * address with a verification code and then posts a StateChange whenever data changes. For each StateChange the
 * gateway sends the device a notification that says only that something arrived and how many times, never
 * who wrote, the subject or any text.
 */
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private readonly skippedLogged = new Set<PushPlatform>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PUSH_RUNTIME) private readonly runtime: PushRuntime,
    private readonly store: PushStore,
  ) {}

  /** Without credentials sending to that platform is off, and the log says so once at start-up. */
  onModuleInit(): void {
    for (const { platform, reason } of this.runtime.disabled) {
      this.logger.warn(`push-disabled platform=${platform} reason="${reason}"`);
    }
  }

  private endpoint(id: string, secret: string): string {
    const base = (this.config.PUSH_PUBLIC_URL ?? `https://${this.config.WEB_HOST}`).replace(/\/+$/, '');
    return `${base}/v1/push/receive/${id}.${secret}`;
  }

  async register(owner: string, sessionId: string | null, input: unknown): Promise<RegisteredDevice> {
    const body = RegisterDeviceSchema.parse(input);
    if (!this.runtime.adapters[body.platform]) {
      this.logger.warn(`push-registration-refused platform=${body.platform} reason=sending-disabled`);
      throw new DomainProblem(
        503,
        'push-not-configured',
        'Notifications are not available',
        'Sending notifications to this platform is not set up on the server',
      );
    }
    const known = await this.store.findByClient(owner, body.deviceClientId);
    if (!known && (await this.store.countOf(owner)) >= this.config.PUSH_MAX_DEVICES) {
      throw new DomainProblem(
        409,
        'push-device-limit',
        'Device limit reached',
        'Remove a device before adding another',
      );
    }
    const secret = randomBytes(32).toString('base64url');
    const id = await this.store.save({
      id: randomUUID(),
      ownerSubject: owner,
      platform: body.platform,
      token: body.token,
      deviceClientId: body.deviceClientId,
      locale: body.locale,
      sessionId,
      secretHash: sha256(secret),
      at: this.clock(),
    });
    return { id, endpoint: this.endpoint(id, secret) };
  }

  /** The code the mail server sent to the address of this device; null until it arrives. */
  async verificationCode(owner: string, id: string): Promise<string | null> {
    const device = await this.store.findOwned(owner, id);
    if (!device) throw new DomainProblem(404, 'not-found', 'Device not found');
    return device.verificationCode;
  }

  async unregister(owner: string, id: string): Promise<void> {
    if (!(await this.store.removeOwned(owner, id)))
      throw new DomainProblem(404, 'not-found', 'Device not found');
  }

  /** The device behind a push address, or null when the address is not one this service issued. */
  private async deviceOf(key: string): Promise<PushDeviceRow | null> {
    const dot = key.indexOf('.');
    if (dot < 1) return null;
    const id = key.slice(0, dot);
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const device = await this.store.find(id);
    return device && sameSecret(key.slice(dot + 1), device.secretHash) ? device : null;
  }

  /** A push of the mail server to the address of a device: the verification code or a state change. */
  async receive(key: string, payload: unknown): Promise<void> {
    const device = await this.deviceOf(key);
    // The address is the credential; a wrong one learns nothing about which part was wrong.
    if (!device) throw new DomainProblem(404, 'not-found', 'Unknown push address');
    const parsed = PushMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    const message = parsed.data;
    if (message['@type'] === 'PushVerification') {
      await this.store.setVerificationCode(device.id, message.verificationCode);
      return;
    }
    await this.notify(device, noticeOf(message));
  }

  private async notify(
    device: PushDeviceRow,
    change: { kind: NoticeKind; mailChanges: number },
  ): Promise<void> {
    const now = this.clock();
    const quiet = this.config.PUSH_MIN_INTERVAL_SECONDS * 1000;
    if (device.lastSentAt && now.getTime() - device.lastSentAt.getTime() < quiet) {
      await this.store.addPending(device.id, Math.max(1, change.mailChanges), change.kind);
      return;
    }
    await this.deliver(device, change.kind, change.mailChanges, now, false);
  }

  /**
   * Sends what was held back by the interval between notifications. The scheduled job calls it every minute, so a
   * change that arrived inside the interval is announced once the interval has passed, not at the next change.
   */
  async flushPending(): Promise<{ due: number }> {
    const now = this.clock();
    const due = await this.store.listDue(
      new Date(now.getTime() - this.config.PUSH_MIN_INTERVAL_SECONDS * 1000),
    );
    for (const device of due) await this.deliver(device, device.pendingKind ?? 'change', 0, now, true);
    return { due: due.length };
  }

  /**
   * `added` is the number of mail changes this delivery brings on top of the ones held back; `held` marks a
   * delivery of held-back changes only, which on failure must not count one more change.
   */
  private async deliver(
    device: PushDeviceRow,
    kind: NoticeKind,
    added: number,
    now: Date,
    held: boolean,
  ): Promise<void> {
    const adapter = this.runtime.adapters[device.platform];
    if (!adapter) {
      if (!this.skippedLogged.has(device.platform)) {
        this.skippedLogged.add(device.platform);
        this.logger.warn(`push-skipped platform=${device.platform} reason=sending-disabled`);
      }
      return;
    }
    let outcome: PushOutcome;
    try {
      outcome = await adapter.send(device.token, {
        kind: strongerKind(kind, device.pendingKind),
        count: Math.max(1, device.pendingChanges + added),
        locale: device.locale,
      });
    } catch {
      outcome = 'failed';
    }
    if (outcome === 'invalid-token') {
      await this.store.remove(device.id);
      this.logger.log(`push-device-removed platform=${device.platform} reason=token-rejected`);
    } else if (outcome === 'failed') {
      await this.store.addPending(device.id, held ? 0 : Math.max(1, added), kind);
      this.logger.warn(`push-send-failed platform=${device.platform}`);
    } else {
      await this.store.markSent(device.id, now);
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
