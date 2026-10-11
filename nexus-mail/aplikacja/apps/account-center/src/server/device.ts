import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookieHeader } from '@nexus-mail/bff';

/** Persistent browser identifier; it survives sign-outs, so it counts mailboxes across accounts. */
export const DEVICE_COOKIE = '__Host-nm_ustawienia_device';
export const DEVICE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Key of the device cookie, derived so the session key is not reused for another purpose. */
export function deviceKey(sessionKey: Buffer): Buffer {
  return createHmac('sha256', sessionKey).update('account-center-device-cookie').digest();
}

function signature(key: Buffer, id: string): string {
  return createHmac('sha256', key).update(`device:${id}`).digest('base64url');
}

/** A fresh signed identifier; a client cannot pick its own value. */
export function newDeviceCookieValue(key: Buffer): string {
  const id = randomBytes(16).toString('hex');
  return `${id}.${signature(key, id)}`;
}

export function deviceCookieHeader(key: Buffer, value = newDeviceCookieValue(key)): string {
  return cookieHeader({ name: DEVICE_COOKIE, value, maxAgeSeconds: DEVICE_MAX_AGE_SECONDS });
}

export function deviceId(key: Buffer, value: string | undefined): string | null {
  const [id, mac, ...rest] = (value ?? '').split('.');
  if (!id || !mac || rest.length > 0 || !/^[0-9a-f]{32}$/.test(id)) return null;
  const expected = Buffer.from(signature(key, id));
  const given = Buffer.from(mac);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
