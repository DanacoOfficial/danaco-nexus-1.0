import * as LocalAuthentication from 'expo-local-authentication';

/** True when the device has a fingerprint or face sensor with at least one enrolled person (or a device code). */
export async function biometricAvailable(): Promise<boolean> {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

export async function authenticate(reason: string, cancelLabel: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel,
    fallbackLabel: '',
  });
  return result.success;
}
