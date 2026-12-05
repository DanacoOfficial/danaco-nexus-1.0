// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/security/biometric.test.ts
// Responsibility:   Implements biometric.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  hasHardwareAsync: vi.fn(),
  isEnrolledAsync: vi.fn(),
  getEnrolledLevelAsync: vi.fn(),
  authenticateAsync: vi.fn(),
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2 },
}));
vi.mock('expo-local-authentication', () => auth);

const { authenticate, biometricAvailable, deviceCanAuthenticate } = await import('./biometric');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('biometrics', () => {
  it('are available only with a sensor and an enrolled person', async () => {
    auth.hasHardwareAsync.mockResolvedValue(true);
    auth.isEnrolledAsync.mockResolvedValue(true);
    expect(await biometricAvailable()).toBe(true);
    auth.isEnrolledAsync.mockResolvedValue(false);
    expect(await biometricAvailable()).toBe(false);
    auth.hasHardwareAsync.mockResolvedValue(false);
    auth.isEnrolledAsync.mockClear();
    expect(await biometricAvailable()).toBe(false);
    expect(auth.isEnrolledAsync).not.toHaveBeenCalled();
  });

  it('are not needed for the device to be able to ask the person: a code is enough, a phone without a lock is not', async () => {
    auth.getEnrolledLevelAsync.mockResolvedValue(auth.SecurityLevel.SECRET);
    expect(await deviceCanAuthenticate()).toBe(true);
    auth.getEnrolledLevelAsync.mockResolvedValue(auth.SecurityLevel.NONE);
    expect(await deviceCanAuthenticate()).toBe(false);
  });

  it('are asked for first, with the device code as the fallback, and tell whether the person passed', async () => {
    auth.authenticateAsync.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    expect(await authenticate('Odblokuj pocztę', 'Anuluj')).toBe(true);
    expect(auth.authenticateAsync).toHaveBeenCalledWith({ promptMessage: 'Odblokuj pocztę', cancelLabel: 'Anuluj', disableDeviceFallback: false });
    expect(await authenticate('Odblokuj pocztę', 'Anuluj')).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
