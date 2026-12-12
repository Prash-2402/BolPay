// Dev OTP provider: prints the code in the server log (never in production).
import { maskPhone } from '../tokens.js';
export async function sendOtp(phone, code) { console.log('[dev otp]', maskPhone(phone), code); }
