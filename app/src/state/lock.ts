// Fingerprint / face unlock via expo-local-authentication. Returns true when there is no biometric set up,
// so people without it are not locked out (the server still asks for a code where it matters).
import * as LocalAuthentication from 'expo-local-authentication';

export async function confirmIdentity(promptMessage = 'Confirm it is you') {
  if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel' });
  return r.success;
}
