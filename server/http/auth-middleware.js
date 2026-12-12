import { verifyAccess } from '../auth/tokens.js';
import { HttpError } from './errors.js';

export function requireAuth(req) {
  const h = req.headers.authorization || '';
  const who = h.startsWith('Bearer ') ? verifyAccess(h.slice(7)) : null;
  if (!who) throw new HttpError(401, 'signed_out', 'Please sign in again.');
  return who;
}
