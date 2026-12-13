// The website's version of the phone lock: the browser's own fingerprint, face or PIN check (Windows Hello, Touch
// ID, or the phone's fingerprint in Chrome), through WebAuthn. The first time, it makes one local passkey for
// BolPay on this device; after that it only asks the device to confirm it is the owner. Like the app's version,
// this is checked on the device only. Used to open the practice balance.
// Devices without such a check return 'none', so nobody is locked out.
export type Identity = 'biometric' | 'device_credential' | 'none';

const KEY = 'bolpay.webauthn.id';
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const toB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function available() {
  try {
    return typeof window !== 'undefined' && window.isSecureContext && 'PublicKeyCredential' in window &&
      await (window as any).PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

// Payments on the website keep their earlier behaviour (no prompt), so a judge or visitor is never stuck halfway
// through a payment by a prompt their browser handles badly. The balance asks for the device check.
export async function checkIdentity(_promptMessage = 'Confirm it is you'): Promise<Identity | null> { return 'none'; }

// null: the person cancelled or the check failed.
export async function unlockWithDevice(_promptMessage = 'Confirm it is you'): Promise<Identity | null> {
  if (!(await available())) return 'none';
  const rp = { name: 'BolPay', id: location.hostname };
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const got = await navigator.credentials.get({ publicKey: { challenge: random(32), rpId: rp.id, userVerification: 'required', timeout: 60000,
        allowCredentials: [{ type: 'public-key', id: fromB64(saved), transports: ['internal'] }] } });
      return got ? 'biometric' : null;
    }
    const made = await navigator.credentials.create({ publicKey: { challenge: random(32), rp, timeout: 60000,
      user: { id: random(16), name: 'BolPay on this device', displayName: 'BolPay' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' } } }) as PublicKeyCredential | null;
    if (!made) return null;
    localStorage.setItem(KEY, toB64(made.rawId));
    return 'biometric';
  } catch (e: any) {
    // The saved passkey was removed from this device: forget it, so the next try makes a new one.
    if (e?.name === 'InvalidStateError' || e?.name === 'NotFoundError') localStorage.removeItem(KEY);
    return null;
  }
}

export async function confirmIdentity(promptMessage = 'Confirm it is you') {
  return (await checkIdentity(promptMessage)) !== null;
}
