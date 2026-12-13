import test from 'node:test';
import assert from 'node:assert/strict';
import { matchShops, shopAmountPaise } from '../shared/shop-voice.js';

const shops = [{ id: '1', nickname: 'Grocery shop' }, { id: '2', nickname: 'Sharma medical' }, { id: '3', nickname: 'Sharma dairy' }, { id: '4', nickname: 'Doodh wala' }];
const ids = t => matchShops(t, shops).map(s => s.id);

test('a spoken shop name with a pay word finds that shop', () => {
  assert.deepEqual(ids('pay my grocery shop 200'), ['1']);
  assert.deepEqual(ids('sharma medical ko 150 de do'), ['2']);
  assert.deepEqual(ids('doodh wale ko paise bhejo'), ['4']);
});
test('two shops that match equally are both returned, so BolPay asks which one', () => {
  assert.deepEqual(ids('sharma ko paise do').sort(), ['2', '3']);
  assert.deepEqual(ids('pay sharma dairy'), ['3']); // the full name wins
});
test('no pay word, a bill, or only "shop" finds nothing', () => {
  assert.deepEqual(ids('grocery shop'), []);
  assert.deepEqual(ids('pay my electricity bill'), []);
  assert.deepEqual(ids('pay the shop'), []);
});
test('the amount said is read', () => {
  assert.equal(shopAmountPaise('pay my grocery shop 200'), 20000);
  assert.equal(shopAmountPaise('pay my grocery shop'), null);
});
