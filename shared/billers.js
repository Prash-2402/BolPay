export const BILLERS = {
  electricity: { name: 'Rajya Vidyut Board (Demo)', consumer:'EB-4471 2093', amount:840, lastMonthAmount:790, days:6 },
  water: { name:'Nagar Jal Nigam (Demo)', consumer:'WTR-88 1290', amount:320, lastMonthAmount:300, days:3 },
  gas: { name:'Bharat Gas Seva (Demo)', consumer:'LPG-55 0912', amount:2950, lastMonthAmount:980, days:9 },
  mobile: { name:'Demo Telecom Prepaid', consumer:'98XXX XX210', amount:null, lastMonthAmount:null, days:2 }
};
export function getBill(intent, today = new Date()) {
  const bill = BILLERS[intent];
  const due = new Date(today);
  due.setDate(due.getDate() + bill.days);
  return { ...bill, due };
}
export function unusual(intent, amount, last) {
  return intent === 'mobile' ? amount > 2000 : amount > last && (amount > 2 * last || amount > 2000);
}
function digits(count) {
  return Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');
}
export async function mockPay({ intent, amount, amountConfirmed, confirmedAmount, forceFail }) {
  if (!BILLERS[intent] || !Number.isSafeInteger(amount) || amount <= 0 || amountConfirmed !== true || amount !== confirmedAmount) {
    throw new Error('Payment requires the exact amount read back and confirmed by voice.');
  }
  if (forceFail || Math.random() < 0.1) return { ok:false, reason:'bank_declined' };
  return { ok:true, txnId:'BP' + digits(10), upiRef:digits(12), time:new Date().toISOString() };
}
