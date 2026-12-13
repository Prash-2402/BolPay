// Details passed from one screen to the next in memory only, never in the page address, where the website would
// keep them in its history and could send them to other sites (HANDOVER 7.11). Read once, then forgotten.
export type ScanDetails = { scanId: string; name: string; vpa: string; amount: string; typeInApp: string };
const held: { phone?: string; scan?: ScanDetails; send?: { words?: string; amount?: string } } = {};

export const handoff = {
  setPhone(phone: string) { held.phone = phone; },
  // The sign-in code screen can ask for a new code, so the number stays until sign-in finishes.
  phone: () => held.phone ?? '',
  clearPhone() { delete held.phone; },
  setScan(scan: ScanDetails) { held.scan = scan; },
  takeScan() { const s = held.scan; delete held.scan; return s; },
  setSend(send: { words?: string; amount?: string }) { held.send = send; },
  takeSend() { const s = held.send; delete held.send; return s ?? {}; }
};
