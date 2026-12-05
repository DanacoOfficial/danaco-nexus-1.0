// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/security/biometric.ts
// Responsibility:   Implements biometric.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as LocalAuthentication from 'expo-local-authentication';

/** True when the device has a fingerprint or face sensor with at least one enrolled person (or a device code). */
export async function biometricAvailable(): Promise<boolean> {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

/**
 * True when the device can ask the person for anything at all: a biometric or the device code. A phone
 * without any screen lock cannot prove who holds it, so the lock must not open without asking.
 */
export async function deviceCanAuthenticate(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

/** Fingerprint or face first; the device code is the fallback the system offers when biometrics fail or are gone. */
export async function authenticate(reason: string, cancelLabel: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel,
    disableDeviceFallback: false,
  });
  return result.success;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
