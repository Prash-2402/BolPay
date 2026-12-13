import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUpiQr, maskVpa, upiPayLink } from '../shared/shop-qr.js';

test('a normal shop QR is read', () => {
  assert.deepEqual(parseUpiQr('upi://pay?pa=RamStores@okaxis&pn=Ram%20General%20Stores&mc=5411&cu=INR'), { ok: true, vpa: 'ramstores@okaxis', name: 'Ram General Stores' });
  assert.deepEqual(parseUpiQr('upi://pay?pa=shop.12@ybl&am=150.50'), { ok: true, vpa: 'shop.12@ybl', name: '', amountPaise: 15050 });
});
test('anything that is not a plain UPI payment is refused', () => {
  const reason = t => parseUpiQr(t).reason;
  assert.equal(reason('https://example.com/pay?pa=a@b'), 'not_upi');
  assert.equal(reason('upi://collect?pa=shop@ybl'), 'not_pay');
  assert.equal(reason('upi://pay?pn=NoPayee'), 'no_payee');
  assert.equal(reason('upi://pay?pa=a@ybl&pa=b@ybl'), 'no_payee');
  assert.equal(reason('upi://pay?pa=not-an-id'), 'bad_payee');
  assert.equal(reason('upi://pay?pa=x1@ybl&am=-5'), 'bad_amount');
  assert.equal(reason('upi://pay?pa=x1@ybl&am=1e9'), 'bad_amount');
  assert.equal(reason('upi://pay?pa=x1@ybl&cu=USD'), 'not_inr');
  assert.equal(reason(''), 'not_upi');
  assert.equal(reason('upi://pay?pa=x1@ybl&pn=' + 'a'.repeat(1200)), 'too_long');
});
test('names are cleaned and the UPI ID is masked for display', () => {
  assert.equal(parseUpiQr('upi://pay?pa=ab12@ybl&pn=%3Cb%3EShop%3C%2Fb%3E').name, 'bShop/b');
  assert.equal(maskVpa('ramstores@okaxis'), 'ra••••••@okaxis');
  assert.equal(maskVpa('ab@ybl'), 'ab@ybl');
});
test('the pay link goes straight to the shop with the amount', () => {
  const link = upiPayLink({ vpa: 'ramstores@okaxis', name: 'Ram Stores', amountPaise: 15050 });
  assert.equal(parseUpiQr(link).vpa, 'ramstores@okaxis');
  assert.equal(parseUpiQr(link).amountPaise, 15050);
});
