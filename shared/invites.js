// BolPay's own QR codes. Anything else in a QR (a UPI payment code, a website) is refused, so scanning can never pay.
export const inviteLink = (kind, token) => 'bolpay://' + kind + '/' + token;
export function readInvite(text) {
  const m = /^bolpay:\/\/(family|circle)\/([A-Za-z0-9_-]{24})$/.exec(String(text ?? '').trim());
  return m && { kind: m[1], token: m[2] };
}
