// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/push.ts
// Responsibility:   Implements push.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CAPABILITIES, type JmapClient, type SetResponse } from '@nexus-mail/jmap-client';

export type DevicePlatform = 'android' | 'ios';

/** A push token of the device as the platform gave it: an FCM registration token or an APNs device token. */
export interface DeviceToken {
  platform: DevicePlatform;
  token: string;
}

/**
 * The push gateway of the control plane: it receives the JMAP push of the mail server at an address of its
 * own and forwards a notification without any message content to FCM or APNs.
 */
export interface PushGateway {
  /** Registers the device token; the endpoint is the address the mail server pushes to. */
  register: (device: DeviceToken, deviceClientId: string) => Promise<{ id: string; endpoint: string }>;
  /** The verification code the mail server sent to the endpoint, or null while it has not arrived. */
  verification: (id: string) => Promise<string | null>;
  unregister: (id: string) => Promise<void>;
}

export class PushRegistrationError extends Error {
  constructor(readonly reason: 'rejected' | 'unverified') {
    super(`push registration: ${reason}`);
    this.name = 'PushRegistrationError';
  }
}

export interface PushRegistration {
  gatewayId: string;
  subscriptionId: string;
}

export interface PushRegistrarOptions {
  attempts?: number;
  delayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  types?: readonly string[];
}

/**
 * Subscribes the device to mail changes (JMAP PushSubscription, RFC 8620 §7.2) through the gateway. The
 * server proves the endpoint with a verification code (§7.2.2); the gateway hands it back to the device
 * that registered, which confirms the subscription. The notification carries no sender, subject or text.
 */
export class PushRegistrar {
  private readonly attempts: number;
  private readonly delayMs: number;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private readonly types: readonly string[];

  constructor(
    private readonly client: Pick<JmapClient, 'call'>,
    private readonly gateway: PushGateway,
    options: PushRegistrarOptions = {},
  ) {
    this.attempts = options.attempts ?? 10;
    this.delayMs = options.delayMs ?? 1000;
    this.sleep =
      options.sleep ?? ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    this.types = options.types ?? ['EmailDelivery', 'CalendarEvent'];
  }

  async register(device: DeviceToken, deviceClientId: string): Promise<PushRegistration> {
    const { id, endpoint } = await this.gateway.register(device, deviceClientId);
    const created = await this.client.call<SetResponse<{ id: string }>>(
      'PushSubscription/set',
      { create: { push: { deviceClientId, url: endpoint, types: this.types } } },
      [CAPABILITIES.core],
    );
    const subscription = created.created?.['push'];
    if (!subscription) {
      await this.gateway.unregister(id);
      throw new PushRegistrationError('rejected');
    }
    for (let attempt = 0; attempt < this.attempts; attempt += 1) {
      const code = await this.gateway.verification(id);
      if (code) {
        const confirmed = await this.client.call<SetResponse<unknown>>(
          'PushSubscription/set',
          { update: { [subscription.id]: { verificationCode: code } } },
          [CAPABILITIES.core],
        );
        if (confirmed.notUpdated?.[subscription.id]) break;
        return { gatewayId: id, subscriptionId: subscription.id };
      }
      await this.sleep(this.delayMs);
    }
    await this.remove({ gatewayId: id, subscriptionId: subscription.id });
    throw new PushRegistrationError('unverified');
  }

  /** Ends the subscription on the server and in the gateway (sign-out, notifications turned off). */
  async remove(registration: PushRegistration): Promise<void> {
    await this.client.call('PushSubscription/set', { destroy: [registration.subscriptionId] }, [
      CAPABILITIES.core,
    ]);
    await this.gateway.unregister(registration.gatewayId);
  }
}

/** The notification the device shows for a content-less push: a count and no content. */
export function genericNotification(unread: number | null): { count: number } {
  return { count: Math.max(1, unread ?? 1) };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
