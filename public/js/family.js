import { subscribe } from './bus.js';
import { ENGLISH } from '../../shared/strings.js';
import { lineIcon } from './intro.js';
const money = n => '₹' + Number(n).toLocaleString('en-IN');
subscribe(event => {
  if (!event || !Object.hasOwn(ENGLISH, event.item)) return;
  const item = ENGLISH[event.item];
  const card = document.createElement('article');
  let title, detail;
  switch (event.type) {
    case 'receipt':
      title = 'Maa paid ' + money(event.amount) + ' · ' + item;
      detail = event.biller + ' · ' + new Date(event.time).toLocaleTimeString('en-IN', {hour:'numeric',minute:'2-digit'}) + ' · Txn ' + event.txnId;
      break;
    case 'alert':
      title = 'Unusual bill: ' + item + ' ' + money(event.amount);
      detail = (event.lastMonthAmount ? 'Last month ' + money(event.lastMonthAmount) + '. ' : '') + 'Please call to check.';
      break;
    case 'reminder': title = 'Reminder played'; detail = 'Water bill due in 3 days.'; break;
    case 'payment_failed': title = 'Payment failed, no money deducted'; detail = item + ' · ' + money(event.amount); break;
    default: return;
  }
  const heading = document.createElement('h2'), info = document.createElement('p');
  heading.textContent = title; info.textContent = detail;
  card.className = 'event ' + event.type;
  const icon = { receipt:'receipt', alert:'alert', reminder:'bell', payment_failed:'alert' }[event.type];
  const content = document.createElement('div');
  content.append(heading,info);
  card.append(lineIcon(icon),content);
  document.getElementById('empty')?.remove();
  document.getElementById('feed').prepend(card);
});
