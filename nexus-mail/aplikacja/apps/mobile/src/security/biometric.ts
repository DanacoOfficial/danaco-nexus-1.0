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
