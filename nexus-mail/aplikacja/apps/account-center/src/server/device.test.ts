import { describe, expect, it } from 'vitest';
import {
  DEVICE_COOKIE,
  DEVICE_MAX_AGE_SECONDS,
  deviceCookieHeader,
  deviceId,
  deviceKey,
  newDeviceCookieValue,
} from './device';

const KEY = deviceKey(Buffer.alloc(32, 1));

describe('device cookie', () => {
  it('gives a different identifier every time and recognizes its own cookies', () => {
    const first = newDeviceCookieValue(KEY);
    const second = newDeviceCookieValue(KEY);
    expect(first).not.toBe(second);
    expect(deviceId(KEY, first)).toBe(first.split('.')[0]);
  });

  it('refuses missing, malformed and forged values', () => {
    const genuine = newDeviceCookieValue(KEY);
    const [id] = genuine.split('.');
    expect(deviceId(KEY, undefined)).toBeNull();
    expect(deviceId(KEY, '')).toBeNull();
    expect(deviceId(KEY, id)).toBeNull();
    expect(deviceId(KEY, `${id}.forged`)).toBeNull();
    expect(deviceId(KEY, `${genuine}.extra`)).toBeNull();
    expect(deviceId(KEY, `${'0'.repeat(32)}.${genuine.split('.')[1]}`)).toBeNull();
    expect(deviceId(deviceKey(Buffer.alloc(32, 2)), genuine)).toBeNull();
  });

  it('is a host-only, script-proof cookie that outlives the sign-in session', () => {
    const header = deviceCookieHeader(KEY);
    expect(header.startsWith(`${DEVICE_COOKIE}=`)).toBe(true);
    expect(DEVICE_COOKIE.startsWith('__Host-')).toBe(true);
    for (const attribute of [
      'Path=/',
      'HttpOnly',
      'Secure',
      'SameSite=Lax',
      `Max-Age=${DEVICE_MAX_AGE_SECONDS}`,
    ])
      expect(header).toContain(attribute);
  });

  it('derives a key that differs from the session key', () => {
    const session = Buffer.alloc(32, 1);
    expect(deviceKey(session).equals(session)).toBe(false);
  });
});
