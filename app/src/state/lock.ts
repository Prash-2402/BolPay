// The phone's own lock before a payment or a safety change (IMPROVEMENT_PLAN.md E3).
// Policy, in order: fingerprint or face if set up; otherwise the phone's own PIN, pattern or password; otherwise
// nothing, because an older person without any screen lock must not be locked out of their own money.
// The result is sent to the server with the payment and kept with it. It comes from the phone, so it is a record,
// not proof: the money itself moves only after the UPI PIN in the person's own UPI app.
import * as LocalAuthentication from 'expo-local-authentication';

export type Identity = 'biometric' | 'device_credential' | 'none';

// null: the person cancelled or failed the check.
export async function checkIdentity(promptMessage = 'Confirm it is you'): Promise<Identity | null> {
  let level = LocalAuthentication.SecurityLevel.NONE;
  try {
    level = await LocalAuthentication.getEnrolledLevelAsync();
  } catch {
    try { if ((await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())) level = LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK; } catch {}
  }
  if (level === LocalAuthentication.SecurityLevel.NONE) return 'none';
  const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel', disableDeviceFallback: false }).catch(() => ({ success: false }));
  if (!r.success) return null;
  return level === LocalAuthentication.SecurityLevel.SECRET ? 'device_credential' : 'biometric';
}

export async function confirmIdentity(promptMessage = 'Confirm it is you') {
  return (await checkIdentity(promptMessage)) !== null;
}

// Opening the balance: the same check as before a payment.
export const unlockWithDevice = checkIdentity;
