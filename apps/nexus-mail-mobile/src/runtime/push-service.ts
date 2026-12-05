// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/push-service.ts
// Responsibility:   Implements push-service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type MailAccount, PushRegistrar, type PushRegistration } from '@nexus-mail/client-core';
import * as Crypto from 'expo-crypto';
import { devicePushToken, type PushPermission } from '../push/notifications';
import { httpPushGateway } from '../push/push-gateway';
import { auth, endpoints } from './auth';
import { kv } from './kv';

const DEVICE_KEY = 'push.deviceClientId';
const REGISTRATION_KEY = 'push.registration';

function deviceClientId(): string {
  let id = kv.getItem(DEVICE_KEY);
  if (!id) {
    id = Crypto.randomUUID();
    kv.setItem(DEVICE_KEY, id);
  }
  return id;
}

function savedRegistration(): PushRegistration | null {
  const raw = kv.getItem(REGISTRATION_KEY);
  return raw ? (JSON.parse(raw) as PushRegistration) : null;
}

/** Gateway address: the control plane next to the mail token endpoint. */
const gatewayBase = () => new URL(endpoints.mailTokenUrl).origin;

function registrar(account: MailAccount): PushRegistrar {
  return new PushRegistrar(
    account.client,
    httpPushGateway(gatewayBase(), () => auth.accessToken()),
  );
}

/**
 * Turns push on: permission, the token of the platform, a subscription at the mail server through the push
 * gateway. The notification that results carries no sender, subject or text. Already registered devices keep
 * their registration.
 */
export async function enablePush(account: MailAccount): Promise<PushPermission | 'registered'> {
  if (savedRegistration()) return 'registered';
  const { permission, token } = await devicePushToken();
  if (!token) return permission;
  const registration = await registrar(account).register(token, deviceClientId());
  kv.setItem(REGISTRATION_KEY, JSON.stringify(registration));
  return 'registered';
}

/** Sign-out: removes the registration at the server when it can, and always forgets it on this device. */
export async function releasePush(account: MailAccount | null): Promise<void> {
  try {
    if (account) await disablePush(account);
  } finally {
    kv.removeItem(REGISTRATION_KEY);
  }
}

export async function disablePush(account: MailAccount): Promise<void> {
  const registration = savedRegistration();
  if (!registration) return;
  await registrar(account).remove(registration);
  kv.removeItem(REGISTRATION_KEY);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
