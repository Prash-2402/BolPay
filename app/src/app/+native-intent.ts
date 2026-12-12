// An invite QR scanned with the phone's own camera opens the app at the tab that can accept it.
import { readInvite } from '../../../shared/invites.js';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  const invite = readInvite(path);
  return invite ? '/' + invite.kind + '?token=' + invite.token : path;
}
